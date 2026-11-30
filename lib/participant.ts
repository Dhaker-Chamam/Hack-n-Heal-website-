import "server-only";
import type { Competition, ProfileKind } from "./constants";
import { db } from "./db";
import { queueMail, retryMail, sendMail } from "./email";
import { teamPlacedEmail, teammateJoinedEmail } from "./emails";
import { teamMembers, type Member } from "./registration";
import { formatMissing, teamBalance, type TeamBalance } from "./teams";

export type MyTeam = {
  id: string;
  name: string;
  join_code: string;
  locked_at: Date | null;
  lead_participation_id: string | null;
  /** the organiser who is this team's contact ("ami d'équipe"), when one is assigned */
  friend: { name: string; contact: string | null } | null;
  members: Member[];
  balance: TeamBalance;
};

export type MyParticipation = {
  id: string;
  competition: Competition;
  seeking_team: boolean;
  seeking_note: string | null;
  kaggle_username: string | null;
  has_laptop: boolean | null;
  /** when an organiser recorded the registration fee of this competition */
  paid_at: Date | null;
  team: MyTeam | null;
  isLead: boolean;
};

export async function loadTeam(teamId: string, competition: Competition): Promise<MyTeam | null> {
  const [row] = await db()<
    (Omit<MyTeam, "members" | "balance" | "friend"> & { friend_name: string | null; friend_contact: string | null })[]
  >`
    select t.id, t.name, t.join_code, t.locked_at, t.lead_participation_id, f.name as friend_name, f.contact as friend_contact
    from hnh.team t left join hnh.team_friend f on f.id = t.friend_id where t.id = ${teamId}`;
  if (!row) return null;
  const { friend_name, friend_contact, ...t } = row;
  const members = await teamMembers(db(), t.id);
  return {
    ...t,
    friend: friend_name ? { name: friend_name, contact: friend_contact } : null,
    members,
    balance: teamBalance(competition, members.map((m) => m.profile_kind)),
  };
}

/** Tells the team lead, when confirmed and not the newcomer, that someone joined the team. */
export async function notifyLead(
  teamId: string,
  competition: Competition,
  newcomer: { id: string; first_name: string; last_name: string },
) {
  const team = await loadTeam(teamId, competition);
  if (!team?.lead_participation_id) return;
  const [lead] = await db()<{ id: string; email: string; first_name: string }[]>`
    select p.id, p.email, p.first_name from hnh.participation pa join hnh.person p on p.id = pa.person_id
    where pa.id = ${team.lead_participation_id} and p.status = 'confirmed' and p.id <> ${newcomer.id}`;
  if (!lead) return;
  await sendMail({
    personId: lead.id,
    to: lead.email,
    template: "teammate_joined",
    ...teammateJoinedEmail(
      lead.first_name,
      team.name,
      `${newcomer.first_name} ${newcomer.last_name}`,
      formatMissing(team.balance.missing),
    ),
  });
}

/** The team emails waiting to be sent, as listed above the team builder: one per confirmed person in a team. */
export async function queuedTeamEmails() {
  return db()<{ participation_id: string; name: string; team: string; kind: "placed" | "updated" }[]>`
    select pa.id as participation_id, p.first_name || ' ' || p.last_name as name, t.name as team, pa.notify_pending as kind
    from hnh.participation pa
    join hnh.person p on p.id = pa.person_id
    join hnh.team t on t.id = pa.team_id
    where pa.notify_pending is not null and pa.status = 'active' and p.status = 'confirmed'
    order by lower(t.name), lower(p.last_name)`;
}

/**
 * Sends the queue of team emails (participation.notify_pending, set by the organisers' changes in
 * /admin/equipes): one email per confirmed person still in a team, describing the team as it is now.
 * The queue is emptied and the emails are stored in one transaction, then sent: if sending stops halfway,
 * the rest stays "en file" in /admin/emails and can be sent from there.
 */
export async function sendQueuedTeamEmails(): Promise<{ sent: number; failed: number }> {
  const ids = await db().begin(async (tx) => {
    const claimed = await tx<{ id: string; kind: "placed" | "updated" }[]>`
      with c as (select id, notify_pending as kind from hnh.participation where notify_pending is not null for update)
      update hnh.participation pa set notify_pending = null from c where pa.id = c.id
      returning pa.id, c.kind`;
    if (!claimed.length) return [];
    const kindOf = new Map(claimed.map((c) => [c.id, c.kind]));
    const people = await tx<
      {
        id: string;
        person_id: string;
        email: string;
        first_name: string;
        team_id: string;
        competition: Competition;
        team_name: string;
        join_code: string;
        is_lead: boolean;
        friend_name: string | null;
        friend_contact: string | null;
      }[]
    >`
      select pa.id, p.id as person_id, p.email, p.first_name, t.id as team_id, t.competition, t.name as team_name,
             t.join_code, (t.lead_participation_id = pa.id) is true as is_lead, f.name as friend_name, f.contact as friend_contact
      from hnh.participation pa
      join hnh.person p on p.id = pa.person_id
      join hnh.team t on t.id = pa.team_id
      left join hnh.team_friend f on f.id = t.friend_id
      where pa.id in ${tx(claimed.map((c) => c.id))} and pa.status = 'active' and p.status = 'confirmed'`;
    const teams = new Map<string, { names: string[]; missing: string }>();
    const out: number[] = [];
    for (const person of people) {
      let team = teams.get(person.team_id);
      if (!team) {
        const members = await teamMembers(tx, person.team_id);
        team = {
          names: members.map((m) => `${m.first_name} ${m.last_name}`),
          missing: formatMissing(teamBalance(person.competition, members.map((m) => m.profile_kind)).missing),
        };
        teams.set(person.team_id, team);
      }
      const updated = kindOf.get(person.id) === "updated";
      out.push(
        await queueMail(tx, {
          personId: person.person_id,
          to: person.email,
          template: updated ? "team_updated" : "team_placed",
          ...teamPlacedEmail(person.first_name, person.team_name, person.competition, person.join_code, person.is_lead, team.missing, {
            updated,
            members: team.names,
            friend: person.friend_name ? { name: person.friend_name, contact: person.friend_contact } : null,
          }),
        }),
      );
    }
    return out;
  });

  // a few at a time: one SMTP connection per message, and the whole queue has to fit in one request
  let sent = 0;
  for (let i = 0; i < ids.length; i += 4) {
    const results = await Promise.all(ids.slice(i, i + 4).map((id) => retryMail(id)));
    sent += results.filter(Boolean).length;
  }
  return { sent, failed: ids.length - sent };
}

export async function myParticipations(personId: string): Promise<Partial<Record<Competition, MyParticipation>>> {
  const rows = await db()<(Omit<MyParticipation, "team" | "isLead"> & { team_id: string | null })[]>`
    select id, competition, seeking_team, seeking_note, kaggle_username, has_laptop, paid_at, team_id
    from hnh.participation where person_id = ${personId} and status = 'active'`;
  const out: Partial<Record<Competition, MyParticipation>> = {};
  for (const r of rows) {
    const team = r.team_id ? await loadTeam(r.team_id, r.competition) : null;
    out[r.competition] = {
      id: r.id,
      competition: r.competition,
      seeking_team: r.seeking_team,
      seeking_note: r.seeking_note,
      kaggle_username: r.kaggle_username,
      has_laptop: r.has_laptop,
      paid_at: r.paid_at,
      team,
      isLead: !!team && team.lead_participation_id === r.id,
    };
  }
  return out;
}

/** Every team with the profile kinds of members holding a seat (one query, for admin views). */
export async function teamsWithKinds() {
  return db()<{ id: string; competition: Competition; name: string; join_code: string; locked_at: Date | null; kinds: ProfileKind[] }[]>`
    select t.id, t.competition, t.name, t.join_code, t.locked_at,
           coalesce(array_agg(p.profile_kind) filter (where p.id is not null), '{}') as kinds
    from hnh.team t
    left join hnh.participation pa on pa.team_id = t.id and pa.status = 'active'
    left join hnh.person p on p.id = pa.person_id
      and (p.status = 'confirmed' or (p.status = 'pending' and p.created_at > now() - interval '72 hours'))
    group by t.id
    order by t.competition, lower(t.name)`;
}
