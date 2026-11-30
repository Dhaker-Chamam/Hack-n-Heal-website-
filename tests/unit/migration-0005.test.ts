import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const migration = (file: string) => readFileSync(new URL(`../../supabase/migrations/${file}`, import.meta.url), "utf8");

const TEAM = "10000000-0000-4000-8000-000000000001";
const PART = "20000000-0000-4000-8000-000000000001";
let db: PGlite;

describe("migration 0005", () => {
  beforeAll(async () => {
    db = new PGlite();
    for (const f of ["0001_init.sql", "0002_specialities_facebook.sql", "0003_wall_open_mixed_teams.sql", "0004_annexes_calendar.sql"]) {
      await db.exec(migration(f));
    }
    // a team and a member from before the migration
    await db.exec(`
      insert into hnh.person (id, email, first_name, last_name, institution, study_level, specialities, profile_kind, access_token_hash, participant_code, status)
      values ('00000000-0000-4000-8000-000000000001', 'old@example.org', 'Amira', 'Ben Ali', 'INSAT', 'Master', '{dev}', 'tech', 'hash-old', 'HNH-OLD01', 'confirmed');
      insert into hnh.team (id, competition, name, join_code) values ('${TEAM}', 'medical', 'Alpha', 'MED-AAAA');
      insert into hnh.participation (id, person_id, competition, team_id) values ('${PART}', '00000000-0000-4000-8000-000000000001', 'medical', '${TEAM}');`);
    await db.exec(migration("0005_team_friends_payments_queue.sql"));
    await db.exec(migration("0005_team_friends_payments_queue.sql")); // twice: it must not fail
  }, 60_000);

  it("keeps existing rows: nobody has paid, nothing is queued, teams have no friend", async () => {
    const part = await db.query("select paid_at, notify_pending, team_id from hnh.participation");
    expect(part.rows).toEqual([{ paid_at: null, notify_pending: null, team_id: TEAM }]);
    const team = await db.query("select name, friend_id from hnh.team");
    expect(team.rows).toEqual([{ name: "Alpha", friend_id: null }]);
  });

  it("accepts only the two kinds of queued email", async () => {
    await db.exec(`update hnh.participation set notify_pending = 'updated' where id = '${PART}'`);
    await expect(db.exec(`update hnh.participation set notify_pending = 'autre' where id = '${PART}'`)).rejects.toThrow();
  });

  it("a deleted team friend leaves its teams without one", async () => {
    await db.exec(`
      insert into hnh.team_friend (id, name, contact) values ('30000000-0000-4000-8000-000000000001', 'Yasmine', '20 123 456');
      update hnh.team set friend_id = '30000000-0000-4000-8000-000000000001';
      delete from hnh.team_friend;`);
    const team = await db.query("select name, friend_id from hnh.team");
    expect(team.rows).toEqual([{ name: "Alpha", friend_id: null }]);
  });
});
