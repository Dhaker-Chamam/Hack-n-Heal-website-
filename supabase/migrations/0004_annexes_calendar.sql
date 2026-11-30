-- Hack'n'Heal 2026: Annexes A and B of the cahier des charges filled in on the site, and the calendar of 30 November.
-- The schema part can run again. The calendar part is meant to run once, since a later run would undo a date an
-- organiser changed in /admin/calendrier meanwhile.

-- ---------------------------------------------------------------- annexes
-- One row per medical team and annex ('A' idea submission, 'B' project sheet), answers keyed as in lib/cahier.ts.
create table if not exists hnh.team_annex (
  team_id uuid not null references hnh.team(id) on delete cascade,
  annex text not null check (annex in ('A','B')),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references hnh.person(id) on delete set null,
  primary key (team_id, annex)
);
alter table hnh.team_annex enable row level security;
drop policy if exists app_all on hnh.team_annex;
create policy app_all on hnh.team_annex for all to hnh_app using (true) with check (true);
grant select, insert, update, delete on hnh.team_annex to hnh_app;

insert into hnh.time_window (key, label, opens_at, closes_at, manual_state) values
  ('submit_idea', 'Annexe A — soumission des idées (médical)', '2026-11-25 10:00+01', '2026-12-02 12:00+01', 'auto')
on conflict (key) do nothing;

-- ---------------------------------------------------------------- calendar (run once)
-- Annexe B (technical submission) until Friday 4 December 22:00, as in the cahier des charges.
update hnh.time_window set label = 'Annexe B — soumission technique (médical)', closes_at = '2026-12-04 22:00+01', updated_at = now()
  where key = 'submit_medical';
-- Medical registration until Wednesday 2 December 12:00. It is closed on Tuesday 1 December: two pg_cron jobs
-- on production close it by hand on Monday 30 November at 22:00 and set it back to automatic on Wednesday at 00:00.
update hnh.time_window set closes_at = '2026-12-02 12:00+01', updated_at = now()
  where key = 'reg_medical';
-- Bioinformatics registration and teams from Tuesday 1 December 08:00. No hard close: the official deadline,
-- Friday 4 December 23:59, is a soft one (SOFT_CLOSE in lib/windows.ts); organisers close it by hand.
update hnh.time_window set opens_at = '2026-12-01 08:00+01', closes_at = null, manual_state = 'auto', updated_at = now()
  where key = 'reg_bioinfo';
