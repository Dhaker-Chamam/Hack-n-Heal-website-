-- Hack'n'Heal 2026: team friends ("amis d'équipe"), payments, and the queue of team emails.
-- Additive, and safe to run again: no existing row loses data.

-- ---------------------------------------------------------------- team friends
-- An organiser who is the contact of one or several teams. `contact` is free text: phone, email, Messenger.
create table if not exists hnh.team_friend (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text,
  created_at timestamptz not null default now()
);
alter table hnh.team_friend enable row level security;
drop policy if exists app_all on hnh.team_friend;
create policy app_all on hnh.team_friend for all to hnh_app using (true) with check (true);
grant select, insert, update, delete on hnh.team_friend to hnh_app;

alter table hnh.team add column if not exists friend_id uuid references hnh.team_friend(id) on delete set null;

-- ---------------------------------------------------------------- queue of team emails
-- Set by the organisers' changes in /admin/equipes, cleared when they send the queue: one email per person,
-- written from the team as it is at that moment. 'placed' = seated by the organisers, 'updated' = their team changed.
alter table hnh.participation add column if not exists notify_pending text check (notify_pending in ('placed','updated'));

-- ---------------------------------------------------------------- payments
-- When an organiser recorded the registration fee of this competition; null = not paid.
alter table hnh.participation add column if not exists paid_at timestamptz;
