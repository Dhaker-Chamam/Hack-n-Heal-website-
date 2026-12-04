"use server";

import { audit } from "@/lib/audit";
import { ANNEXES, parseAnnex, type AnnexKey } from "@/lib/cahier";
import { db, UserError } from "@/lib/db";
import { assertWindow, teamMembers } from "@/lib/registration";
import { currentPerson } from "@/lib/session";
import { incompleteTeamMessage, teamBalance } from "@/lib/teams";
import { formatMoment } from "@/lib/time";

export type AnnexState = { ok: boolean; message?: string; conflict?: boolean; version: string };

/**
 * Saves a team's annex. `version` is the updated_at the page was loaded with: if a teammate saved since,
 * nothing is overwritten unless the form says force=1. Never redirects, so the typed answers stay on screen.
 */
export async function saveAnnex(annex: AnnexKey, form: FormData): Promise<AnnexState> {
  const version = String(form.get("version") ?? "");
  if (annex !== "A" && annex !== "B") return { ok: false, message: "Annexe inconnue.", version };
  const person = await currentPerson();
  if (!person || person.status !== "confirmed") {
    return {
      ok: false,
      message: "Ta session a expiré. Ouvre ton lien personnel dans un nouvel onglet, puis enregistre de nouveau ici.",
      version,
    };
  }
  const data = parseAnnex(annex, form);
  const force = form.get("force") === "1";
  const def = ANNEXES[annex];

  try {
    const { state, teamId } = await db().begin(async (tx) => {
      await assertWindow(tx, def.window, `Le dépôt de l'annexe ${annex} est clos.`);
      const [part] = await tx<{ team_id: string | null }[]>`
        select team_id from hnh.participation
        where person_id = ${person.id} and competition = 'medical' and status = 'active'`;
      if (!part?.team_id) throw new UserError("Tu n'as pas d'équipe au hackathon médical.");
      if (annex === "A") {
        const balance = teamBalance("medical", (await teamMembers(tx, part.team_id)).map((m) => m.profile_kind));
        if (!balance.complete) throw new UserError(incompleteTeamMessage(balance));
      }

      const json = tx.json(data as never);
      const saved = force
        ? await tx<{ updated_at: Date }[]>`
            insert into hnh.team_annex (team_id, annex, data, updated_at, updated_by)
            values (${part.team_id}, ${annex}, ${json}, date_trunc('milliseconds', now()), ${person.id})
            on conflict (team_id, annex) do update
              set data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by
            returning updated_at`
        : version
          ? await tx<{ updated_at: Date }[]>`
              update hnh.team_annex
              set data = ${json}, updated_at = date_trunc('milliseconds', now()), updated_by = ${person.id}
              where team_id = ${part.team_id} and annex = ${annex} and updated_at = ${version}::timestamptz
              returning updated_at`
          : await tx<{ updated_at: Date }[]>`
              insert into hnh.team_annex (team_id, annex, data, updated_at, updated_by)
              values (${part.team_id}, ${annex}, ${json}, date_trunc('milliseconds', now()), ${person.id})
              on conflict (team_id, annex) do nothing
              returning updated_at`;

      if (!saved.length) {
        const [other] = await tx<{ updated_at: Date; name: string | null }[]>`
          select a.updated_at, p.first_name as name
          from hnh.team_annex a left join hnh.person p on p.id = a.updated_by
          where a.team_id = ${part.team_id} and a.annex = ${annex}`;
        const conflict: AnnexState = {
          ok: false,
          conflict: true,
          version,
          message: `${other?.name ?? "Un membre de ton équipe"} a enregistré cette annexe le ${
            other ? formatMoment(other.updated_at) : "entre-temps"
          }, après l'ouverture de cette page. Tes réponses ne sont pas encore enregistrées.`,
        };
        return { state: conflict, teamId: part.team_id };
      }
      const ok: AnnexState = { ok: true, version: saved[0].updated_at.toISOString(), message: `Enregistré le ${formatMoment(saved[0].updated_at)}.` };
      return { state: ok, teamId: part.team_id };
    });
    // after the transaction: audit() takes its own connection
    if (state.ok) await audit("participant", person.id, "annex.save", "team", teamId, { annex, force });
    return state;
  } catch (e) {
    if (e instanceof UserError) return { ok: false, message: e.message, version };
    console.error("[annex]", e);
    return { ok: false, message: "L'enregistrement a échoué. Réessaie dans un instant ; tes réponses sont toujours à l'écran.", version };
  }
}
