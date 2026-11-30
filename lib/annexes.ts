import "server-only";
import type { AnnexData, AnnexKey } from "./cahier";
import { db } from "./db";

export type SavedAnnex = { data: AnnexData; updated_at: Date; updated_by_name: string | null };

export async function loadAnnexes(teamId: string): Promise<Partial<Record<AnnexKey, SavedAnnex>>> {
  const rows = await db()<(SavedAnnex & { annex: AnnexKey })[]>`
    select a.annex, a.data, a.updated_at, p.first_name || ' ' || p.last_name as updated_by_name
    from hnh.team_annex a left join hnh.person p on p.id = a.updated_by
    where a.team_id = ${teamId}`;
  return Object.fromEntries(rows.map(({ annex, ...rest }) => [annex, rest]));
}

/** Every medical team with what it filled in, for the organisers. */
export async function medicalTeamsWithAnnexes() {
  return db()<{ id: string; name: string; join_code: string; members: string[]; annexes: { annex: AnnexKey; data: AnnexData; updated_at: string }[] }[]>`
    select t.id, t.name, t.join_code,
      coalesce((select array_agg(p.first_name || ' ' || p.last_name order by p.last_name)
                from hnh.participation pa join hnh.person p on p.id = pa.person_id
                where pa.team_id = t.id and pa.status = 'active'), '{}') as members,
      coalesce((select json_agg(json_build_object('annex', a.annex, 'data', a.data, 'updated_at', a.updated_at) order by a.annex)
                from hnh.team_annex a where a.team_id = t.id), '[]') as annexes
    from hnh.team t where t.competition = 'medical'
    order by lower(t.name)`;
}
