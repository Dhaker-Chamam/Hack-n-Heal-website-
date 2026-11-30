"use server";

import { revalidatePath } from "next/cache";
import type postgres from "postgres";
import { z } from "zod";
import type { FormState } from "@/app/(public)/moi/actions";
import { audit } from "@/lib/audit";
import { requireStaff } from "@/lib/admin";
import { COMPETITIONS, type Competition } from "@/lib/constants";
import { db, UserError } from "@/lib/db";
import { sendQueuedTeamEmails } from "@/lib/participant";
import { rateLimit } from "@/lib/ratelimit";
import { insertTeam, leaveTeam, seatInTeam, teamMembers } from "@/lib/registration";

/*
 * Team building by the organisers. These actions skip the time windows on purpose
 * (teams are finalised after teams_medical closes) but refuse to touch a locked team:
 * unlock it first with setTeamLock.
 *
 * None of them sends an email. A change queues the team email of the people it concerns
 * (participation.notify_pending) and sendTeamEmails sends the queue in one go, each email
 * written from the team as it is then: ten changes to a team make one email per member.
 */

type Tx = postgres.TransactionSql;

const fail = (message: string): FormState => ({ ok: false, errors: {}, message });
const done = (message: string): FormState => ({ ok: true, errors: {}, message });

const id = z.uuid("Sélection invalide.");
const competitionId = z.enum(["medical", "bioinfo"], { error: "Compétition invalide." });
const memberIds = z.array(id).min(1, "Sélectionne au moins une personne.").max(20, "Sélection invalide.");
const NAME_LENGTH = "Le nom doit faire entre 2 et 40 caractères.";
const teamName = z.string("Donne un nom à l'équipe.").trim().min(2, NAME_LENGTH).max(40, NAME_LENGTH);

// generous: finalising the teams takes many actions in a row
const allowed = (staffId: string) => rateLimit(`admin-teams:${staffId}`, 300, 600);
const TOO_MANY = "Trop d'actions en peu de temps. Attends quelques minutes.";
const QUEUED = "Les emails d'équipe attendent dans la file.";

function toState(e: unknown): FormState {
  if (e instanceof UserError) return fail(e.message);
  console.error("[admin teams]", e);
  return fail("Une erreur technique est survenue. Réessaie dans un instant.");
}

/** Queues the "you have a team" email of people the organisers just seated. */
const queuePlaced = (tx: Tx, participationIds: string[]) =>
  tx`update hnh.participation set notify_pending = 'placed' where id in ${tx(participationIds)}`;

/** Queues the "your team changed" email of every member; someone still waiting for "you have a team" keeps that one. */
const queueUpdated = (tx: Tx, teamId: string) => tx`
  update hnh.participation set notify_pending = coalesce(notify_pending, 'updated')
  where team_id = ${teamId} and status = 'active'`;

/** Locks the participations to seat and checks each one is free and can hold a seat in this competition. */
async function lockFree(tx: Tx, competition: Competition, ids: string[]) {
  const rows = await tx<{ id: string }[]>`
    select pa.id
    from hnh.participation pa join hnh.person p on p.id = pa.person_id
    where pa.id in ${tx(ids)} and pa.competition = ${competition} and pa.status = 'active' and pa.team_id is null
      and (p.status = 'confirmed' or (p.status = 'pending' and p.created_at > now() - interval '72 hours'))
    for update of pa`;
  if (rows.length !== ids.length) {
    throw new UserError("Une des personnes choisies a déjà une équipe ou ne participe plus à cette compétition. Recharge la page.");
  }
}

/** Locks the team row for the rest of the transaction. */
async function lockTeam(tx: Tx, teamId: string, respectLock = true) {
  const [team] = await tx<
    { id: string; competition: Competition; name: string; locked_at: Date | null; lead_participation_id: string | null; friend_id: string | null }[]
  >`
    select id, competition, name, locked_at, lead_participation_id, friend_id from hnh.team where id = ${teamId} for update`;
  if (!team) throw new UserError("Cette équipe n'existe plus. Recharge la page.");
  if (respectLock && team.locked_at) throw new UserError("Cette équipe est verrouillée. Déverrouille-la avant de la modifier.");
  return team;
}

export async function createTeam(competition: string, _prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin", "moderator");
  const parsed = z
    .object({ competition: competitionId, name: teamName, members: memberIds, lead: id.optional() })
    .safeParse({ competition, name: form.get("name"), members: form.getAll("members"), lead: form.get("lead") || undefined });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { competition: c, name } = parsed.data;
  const members = [...new Set(parsed.data.members)];
  const lead = parsed.data.lead ?? members[0];
  const { max } = COMPETITIONS[c];
  if (members.length > max) return fail(`Une équipe compte ${max} membres au maximum.`);
  if (!members.includes(lead)) return fail("Le chef d'équipe doit faire partie des personnes choisies.");
  if (!(await allowed(staff.id))) return fail(TOO_MANY);

  let team: { id: string; code: string };
  try {
    team = await db().begin(async (tx) => {
      await lockFree(tx, c, members);
      const created = await insertTeam(tx, c, name, lead);
      await seatInTeam(tx, created.id, members);
      await queuePlaced(tx, members);
      return created;
    });
  } catch (e) {
    return toState(e);
  }
  await audit("staff", staff.id, "team.admin_create", "team", team.id, { competition: c, name, members, lead });
  revalidatePath("/admin/equipes");
  return done(`Équipe « ${name} » créée avec le code ${team.code}. ${QUEUED}`);
}

export async function addMembers(competition: string, _prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin", "moderator");
  const parsed = z
    .object({ competition: competitionId, team: z.uuid("Choisis une équipe."), members: memberIds })
    .safeParse({ competition, team: form.get("team"), members: form.getAll("members") });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { competition: c, team: teamId } = parsed.data;
  const members = [...new Set(parsed.data.members)];
  const { max } = COMPETITIONS[c];
  if (!(await allowed(staff.id))) return fail(TOO_MANY);

  let name: string;
  try {
    name = await db().begin(async (tx) => {
      // participations before the team row: the order the participant actions lock them in
      await lockFree(tx, c, members);
      const team = await lockTeam(tx, teamId);
      if (team.competition !== c) throw new UserError("Cette équipe appartient à l'autre compétition.");
      const size = (await teamMembers(tx, team.id)).length + members.length;
      if (size > max) throw new UserError(`${team.name} aurait ${size} membres : le maximum est ${max}.`);
      // the lead hears about the newcomers; the other members see them on the team page
      await tx`
        update hnh.participation set notify_pending = coalesce(notify_pending, 'updated')
        where id = ${team.lead_participation_id} and team_id = ${team.id}`;
      await seatInTeam(tx, team.id, members);
      await queuePlaced(tx, members);
      return team.name;
    });
  } catch (e) {
    return toState(e);
  }
  await audit("staff", staff.id, "team.admin_add_members", "team", teamId, { members });
  revalidatePath("/admin/equipes");
  const n = members.length;
  return done(`${n} membre${n > 1 ? "s ajoutés" : " ajouté"} à ${name}. ${QUEUED}`);
}

/** Same effect as a member leaving: back to "looking for a team", the lead passes on, an emptied team is deleted. */
export async function removeMember(participationId: string, _prev: FormState, _form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin", "moderator");
  const parsed = id.safeParse(participationId);
  if (!parsed.success) return fail("Action invalide.");
  if (!(await allowed(staff.id))) return fail(TOO_MANY);

  let teamId: string;
  try {
    teamId = await db().begin(async (tx) => {
      const [pa] = await tx<{ team_id: string | null }[]>`
        select team_id from hnh.participation where id = ${parsed.data} for update`;
      if (!pa?.team_id) throw new UserError("Cette personne n'est plus dans une équipe. Recharge la page.");
      await lockTeam(tx, pa.team_id);
      await leaveTeam(tx, parsed.data, true);
      return pa.team_id;
    });
  } catch (e) {
    return toState(e);
  }
  await audit("staff", staff.id, "team.admin_remove_member", "team", teamId, { participation: parsed.data });
  revalidatePath("/admin/equipes");
  return done("Membre retiré de l'équipe.");
}

export async function renameTeam(teamId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin", "moderator");
  const parsed = z.object({ teamId: id, name: teamName }).safeParse({ teamId, name: form.get("name") });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { name } = parsed.data;
  if (!(await allowed(staff.id))) return fail(TOO_MANY);

  let before: string;
  try {
    before = await db().begin(async (tx) => {
      const team = await lockTeam(tx, parsed.data.teamId);
      if (team.name === name) return team.name;
      const [clash] = await tx`
        select 1 from hnh.team where competition = ${team.competition} and lower(name) = lower(${name}) and id <> ${team.id}`;
      if (clash) throw new UserError("Ce nom d'équipe est déjà pris. Choisis-en un autre.");
      await tx`update hnh.team set name = ${name} where id = ${team.id}`;
      await queueUpdated(tx, team.id);
      return team.name;
    });
  } catch (e) {
    return toState(e);
  }
  if (before === name) return done("L'équipe porte déjà ce nom.");
  await audit("staff", staff.id, "team.admin_rename", "team", parsed.data.teamId, { before, after: name });
  revalidatePath("/admin/equipes");
  return done(`Équipe renommée « ${name} ». ${QUEUED}`);
}

export async function setLead(teamId: string, participationId: string, _prev: FormState, _form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin", "moderator");
  const parsed = z.object({ teamId: id, lead: id }).safeParse({ teamId, lead: participationId });
  if (!parsed.success) return fail("Action invalide.");
  if (!(await allowed(staff.id))) return fail(TOO_MANY);

  try {
    await db().begin(async (tx) => {
      const team = await lockTeam(tx, parsed.data.teamId);
      if (team.lead_participation_id === parsed.data.lead) return;
      const members = await teamMembers(tx, team.id);
      if (!members.some((m) => m.participation_id === parsed.data.lead)) {
        throw new UserError("Cette personne n'est plus dans l'équipe. Recharge la page.");
      }
      await tx`update hnh.team set lead_participation_id = ${parsed.data.lead} where id = ${team.id}`;
      await queueUpdated(tx, team.id);
    });
  } catch (e) {
    return toState(e);
  }
  await audit("staff", staff.id, "team.admin_set_lead", "team", parsed.data.teamId, { lead: parsed.data.lead });
  revalidatePath("/admin/equipes");
  return done(`Chef d'équipe changé. ${QUEUED}`);
}

/** Gives the team its friend, or none. Allowed on a locked team: it does not change who is in it. */
export async function setFriend(teamId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin", "moderator");
  const parsed = z.object({ teamId: id, friend: id.nullable() }).safeParse({ teamId, friend: form.get("friend") || null });
  if (!parsed.success) return fail("Action invalide.");
  const { friend } = parsed.data;
  if (!(await allowed(staff.id))) return fail(TOO_MANY);

  try {
    await db().begin(async (tx) => {
      const team = await lockTeam(tx, parsed.data.teamId, false);
      if (team.friend_id === friend) return;
      if (friend) {
        const [known] = await tx`select 1 from hnh.team_friend where id = ${friend}`;
        if (!known) throw new UserError("Cet ami d'équipe n'existe plus. Recharge la page.");
      }
      await tx`update hnh.team set friend_id = ${friend} where id = ${team.id}`;
      // losing a friend is not news worth an email
      if (friend) await queueUpdated(tx, team.id);
    });
  } catch (e) {
    return toState(e);
  }
  await audit("staff", staff.id, "team.admin_set_friend", "team", parsed.data.teamId, { friend });
  revalidatePath("/admin/equipes");
  return done(friend ? `Ami d'équipe enregistré. ${QUEUED}` : "Cette équipe n'a plus d'ami d'équipe.");
}

/** Adds a team friend, or edits one (name, contact). Editing does not queue emails: the team page shows the new contact. */
export async function saveFriend(friendId: string | null, _prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin", "moderator");
  const parsed = z
    .object({
      friendId: id.nullable(),
      name: z.string("Donne un nom.").trim().min(2, "Le nom doit faire entre 2 et 80 caractères.").max(80, "Le nom doit faire entre 2 et 80 caractères."),
      contact: z.string().trim().max(120, "Le contact fait 120 caractères au maximum."),
    })
    .safeParse({ friendId, name: form.get("name"), contact: form.get("contact") ?? "" });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { name } = parsed.data;
  const contact = parsed.data.contact || null;
  if (!(await allowed(staff.id))) return fail(TOO_MANY);

  const [row] = parsed.data.friendId
    ? await db()<{ id: string }[]>`
        update hnh.team_friend set name = ${name}, contact = ${contact} where id = ${parsed.data.friendId} returning id`
    : await db()<{ id: string }[]>`insert into hnh.team_friend (name, contact) values (${name}, ${contact}) returning id`;
  if (!row) return fail("Cet ami d'équipe n'existe plus. Recharge la page.");
  await audit("staff", staff.id, parsed.data.friendId ? "team_friend.update" : "team_friend.create", "team_friend", row.id, { name });
  revalidatePath("/admin/equipes");
  return done(parsed.data.friendId ? "Ami d'équipe enregistré." : `${name} ajouté·e aux amis d'équipe.`);
}

export async function deleteFriend(friendId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin", "moderator");
  const parsed = id.safeParse(friendId);
  if (!parsed.success) return fail("Action invalide.");
  if (form.get("confirm") !== "on") return { ok: false, errors: { confirm: "Coche la case pour confirmer." } };
  if (!(await allowed(staff.id))) return fail(TOO_MANY);

  // team.friend_id is "on delete set null": the friend's teams simply have none afterwards
  const [gone] = await db()<{ name: string }[]>`delete from hnh.team_friend where id = ${parsed.data} returning name`;
  if (!gone) return fail("Cet ami d'équipe n'existe plus. Recharge la page.");
  await audit("staff", staff.id, "team_friend.delete", "team_friend", parsed.data, gone);
  revalidatePath("/admin/equipes");
  return done(`${gone.name} retiré·e des amis d'équipe.`);
}

export async function deleteTeam(teamId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin", "moderator");
  const parsed = id.safeParse(teamId);
  if (!parsed.success) return fail("Action invalide.");
  if (form.get("confirm") !== "on") return { ok: false, errors: { confirm: "Coche la case pour confirmer." } };
  if (!(await allowed(staff.id))) return fail(TOO_MANY);

  let deleted: { name: string; members: string[] };
  try {
    deleted = await db().begin(async (tx) => {
      const team = await lockTeam(tx, parsed.data);
      const [submission] = await tx`select 1 from hnh.submission where team_id = ${team.id}`;
      if (submission) throw new UserError("Cette équipe a déposé un projet : elle ne peut pas être supprimée.");
      const freed = await tx<{ id: string }[]>`
        update hnh.participation set team_id = null, seeking_team = true, joined_team_at = null, notify_pending = null
        where team_id = ${team.id} returning id`;
      await tx`delete from hnh.team where id = ${team.id}`;
      return { name: team.name, members: freed.map((r) => r.id) };
    });
  } catch (e) {
    return toState(e);
  }
  await audit("staff", staff.id, "team.admin_delete", "team", parsed.data, deleted);
  revalidatePath("/admin/equipes");
  return done(`Équipe « ${deleted.name} » supprimée.`);
}

export async function setTeamLock(teamId: string, locked: boolean, _prev: FormState, _form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin", "moderator");
  const parsed = z.object({ teamId: id, locked: z.boolean() }).safeParse({ teamId, locked });
  if (!parsed.success) return fail("Action invalide.");
  if (!(await allowed(staff.id))) return fail(TOO_MANY);

  try {
    await db().begin(async (tx) => {
      await lockTeam(tx, parsed.data.teamId, false);
      await tx`
        update hnh.team set locked_at = case when ${parsed.data.locked} then coalesce(locked_at, now()) end
        where id = ${parsed.data.teamId}`;
    });
  } catch (e) {
    return toState(e);
  }
  await audit("staff", staff.id, parsed.data.locked ? "team.lock" : "team.unlock", "team", parsed.data.teamId);
  revalidatePath("/admin/equipes");
  return done(parsed.data.locked ? "Équipe verrouillée." : "Équipe déverrouillée.");
}

// ------------------------------------------------------------------ the queue of team emails

/** Sends every queued team email, in both competitions. */
export async function sendTeamEmails(_prev: FormState, _form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin", "moderator");
  if (!(await allowed(staff.id))) return fail(TOO_MANY);
  let result: { sent: number; failed: number };
  try {
    result = await sendQueuedTeamEmails();
  } catch (e) {
    return toState(e);
  }
  await audit("staff", staff.id, "team.emails_sent", undefined, undefined, result);
  revalidatePath("/admin/equipes");
  const { sent, failed } = result;
  if (sent + failed === 0) return done("Aucun email n'attendait dans la file.");
  const sentText = `${sent} email${sent > 1 ? "s envoyés" : " envoyé"}`;
  return failed
    ? fail(`${sentText}, ${failed} en échec : renvoie-les depuis la page Emails.`)
    : done(`${sentText}.`);
}

/** Empties the queue without sending anything. */
export async function discardTeamEmails(_prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin", "moderator");
  if (form.get("confirm") !== "on") return { ok: false, errors: { confirm: "Coche la case pour confirmer." } };
  const cleared = await db()`update hnh.participation set notify_pending = null where notify_pending is not null returning id`;
  await audit("staff", staff.id, "team.emails_discarded", undefined, undefined, { count: cleared.length });
  revalidatePath("/admin/equipes");
  return done("File vidée : aucun email n'a été envoyé.");
}
