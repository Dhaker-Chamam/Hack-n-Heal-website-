import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { annexProgress, parseAnnex } from "../../lib/cahier";
import { regStatus, type TimeWindow } from "../../lib/windows";

const form = (entries: [string, string][]) => {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
};

describe("parseAnnex", () => {
  it("keeps only the annex's fields, trimmed and capped", () => {
    const data = parseAnnex("A", form([["qui", "  Une patiente  "], ["quoi", "x".repeat(5000)], ["intrus", "non"]]));
    expect(data.qui).toBe("Une patiente");
    expect((data.quoi as string).length).toBe(3000);
    expect(data).not.toHaveProperty("intrus");
    expect(data.enonce).toBe("");
  });

  it("reads a table cell by cell, with its row and column", () => {
    const data = parseAnnex("A", form([["parcours.0.0", "Prend rendez-vous"], ["parcours.3.4", "Attente"], ["parcours.9.9", "hors table"]]));
    const grid = data.parcours as string[][];
    expect(grid).toHaveLength(4);
    expect(grid[0]).toHaveLength(5);
    expect(grid[0][0]).toBe("Prend rendez-vous");
    expect(grid[3][4]).toBe("Attente");
  });

  it("refuses an unknown track, unknown axes and states outside the list", () => {
    const bad = parseAnnex("B", form([["track", "autre"], ["axes", "A"], ["fonctions.0.2", "Parfaite"]]));
    expect(bad.track).toBe("");
    expect(bad.axes).toEqual([]);
    expect((bad.fonctions as string[][])[0][2]).toBe("");

    // track 03 has two axes: C does not exist there
    const ok = parseAnnex("B", form([["track", "acces"], ["axes", "B"], ["axes", "C"], ["axes", "B"], ["fonctions.0.2", "Simulée"]]));
    expect(ok.track).toBe("acces");
    expect(ok.axes).toEqual(["B"]);
    expect((ok.fonctions as string[][])[0][2]).toBe("Simulée");
  });

  it("measures how much of an annex holds something", () => {
    expect(annexProgress("A", null)).toBe(0);
    const some = annexProgress("A", parseAnnex("A", form([["qui", "a"], ["parcours.1.1", "b"]])));
    expect(some).toBeGreaterThan(0);
    expect(some).toBeLessThan(0.2);
  });
});

describe("regStatus", () => {
  const HOUR = 3_600_000;
  const now = Date.now();
  const win = (over: Partial<TimeWindow>): TimeWindow => ({
    key: "reg_medical",
    label: "",
    opens_at: null,
    closes_at: null,
    manual_state: "auto",
    is_open: true,
    ...over,
  });

  it("says until when, closed for now, from when, or closed", () => {
    expect(regStatus(win({ closes_at: new Date(now + 24 * HOUR) }))).toMatch(/^jusqu'au .+ à \d{2}:\d{2}$/);
    expect(regStatus(win({ closes_at: new Date(now + 24 * HOUR), manual_state: "closed", is_open: false }))).toBe("fermées pour le moment");
    expect(regStatus(win({ opens_at: new Date(now + 2 * HOUR), is_open: false }))).toMatch(/^dès le /);
    expect(regStatus(win({ closes_at: new Date(now - HOUR), is_open: false }))).toBe("closes");
  });

  it("bioinformatics: the official deadline, then late registration while the window stays open", () => {
    const bio = win({ key: "reg_bioinfo" });
    expect(regStatus(bio, new Date("2026-12-01T09:00:00+01:00").getTime())).toBe("jusqu'au vendredi 4 décembre à 23:59");
    expect(regStatus(bio, new Date("2026-12-05T09:00:00+01:00").getTime())).toBe("tardives encore acceptées");
  });
});

describe("migration 0004", () => {
  const migration = (file: string) => readFileSync(new URL(`../../supabase/migrations/${file}`, import.meta.url), "utf8");

  it("runs twice and sets the calendar of 30 November", async () => {
    const db = new PGlite();
    for (const f of ["0001_init.sql", "0002_specialities_facebook.sql", "0003_wall_open_mixed_teams.sql"]) await db.exec(migration(f));
    await db.exec(migration("0004_annexes_calendar.sql"));
    await db.exec(migration("0004_annexes_calendar.sql"));
    const rows = await db.query<{ key: string; opens: string | null; closes: string | null }>(`
      select key, to_char(opens_at at time zone 'Africa/Tunis', 'YYYY-MM-DD HH24:MI') as opens,
             to_char(closes_at at time zone 'Africa/Tunis', 'YYYY-MM-DD HH24:MI') as closes
      from hnh.time_window where key in ('reg_medical','reg_bioinfo','submit_idea','submit_medical') order by key`);
    expect(rows.rows).toEqual([
      { key: "reg_bioinfo", opens: "2026-12-01 08:00", closes: null },
      { key: "reg_medical", opens: null, closes: "2026-12-02 12:00" },
      { key: "submit_idea", opens: "2026-11-25 10:00", closes: "2026-12-02 12:00" },
      { key: "submit_medical", opens: "2026-11-28 10:00", closes: "2026-12-04 22:00" },
    ]);
    const table = await db.query("select count(*)::int as n from hnh.team_annex");
    expect(table.rows).toEqual([{ n: 0 }]);
  }, 60_000);
});
