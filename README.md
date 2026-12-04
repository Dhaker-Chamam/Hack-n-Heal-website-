# Hack'n'Heal 2026: participant site and back-office

Official website for Hack'n'Heal — the health-tech hackathon bringing developers, designers, and innovators together to build solutions for a healthier future.

The landing page (`/`, with five warm-up games, also playable on `/jeux`), registration (solo or team, both competitions), personal space with QR code, team management, rules and privacy notice, and the organisers' back-office. French UI. Next.js 16 (App Router), Tailwind CSS 4, framer-motion on the landing page, Postgres (Supabase in production), Nodemailer over the club mailbox.

The landing page was designed in `hnh/` (English, standalone) and ported to `app/page.tsx` and `components/landing/` in French. `hnh/` is kept as the design reference and is not part of the build.

## Run it locally

```bash
npm install
cp .env.example .env.local      # then edit, see below
npm run db:local                # terminal 1: local Postgres on 127.0.0.1:54329, applies the migrations not yet run
npm run dev                     # terminal 2: http://localhost:3000
```

Minimal `.env.local` for local work:

```
DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54329/postgres
DATABASE_POOL_MAX=1
APP_SECRET=<32+ random characters>
HASH_SALT=<random characters>
APP_URL=http://localhost:3000
ADMIN_EMAILS=you@example.org
```

Without `SMTP_HOST`, emails are not sent: they are stored in the outbox and printed in the dev server console, and an admin can read them at `/admin/emails`. That is how you get the confirmation link and the staff login link in development.

- Organiser login: `/admin/connexion` with an address listed in `ADMIN_EMAILS` (it becomes an admin on first request).
- `npm run db:local -- reset` wipes the local database.
- `npm test` runs the unit tests (team rules, deadlines, CSV, Facebook links, radar data, the rules and emails of The Wall, the annex forms, migrations 0002 to 0005 on a database with old rows).
- If styles look stale in `next dev` after editing `app/globals.css`, stop the server and delete `.next/`.

## Production setup

1. **Supabase**: project `ytrxmjssqdcxuorsmxyu` in organization "insat", region eu-west-1 (Ireland). Already set up on 16 Nov 2026: schema applied, `hnh_app` password set, private `cvs` bucket created; the values are in the git-ignored `.env.supabase.local`. For a new project, apply the files in `supabase/migrations/` in order. `0002` is safe to run again: on a live database, run it, deploy, then run it once more (it gives specialities to people registered by the old code in between). `0003` and `0004` also set calendar dates, so run them once only: a later run would undo a date changed since in `/admin/calendrier`. On production, two `pg_cron` jobs (`hnh-medical-pause-tuesday`, `hnh-medical-reopen-wednesday`, see `cron.job`) close medical registration by hand on Mon 30 Nov at 22:00 and set it back to automatic on Wed 2 Dec at 00:00; they are dated and do nothing in later years. `0005` (team friends, payments, the queue of team emails) only adds columns and a table, and can run again. The first file creates schema `hnh` (not exposed to the REST API) and role `hnh_app` without login. Give that role a password out of band, never in git:
   `alter role hnh_app login password '<random>';`
   Then `DATABASE_URL=postgres://hnh_app.<project-ref>:<password>@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?sslmode=require`.
2. **CV storage** (optional): create a private bucket `cvs` and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Without them, the CV field is hidden.
3. **Email**: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` for the club mailbox (for Gmail: an app password, which needs 2-step verification).
4. **Vercel**: set every variable from `.env.example`, plus `CRON_SECRET` for the daily maintenance job (`vercel.json`, region `dub1`, next to the database). The project is connected to this GitHub repository: every push to `main` deploys to production. Run a new file from `supabase/migrations/` on Supabase before pushing the code that needs it. The variables exist for production only, so preview deployments of other branches build but have no database.

## Rules enforced by the server

- Every write checks its time window (`hnh.time_window`, editable in `/admin/calendrier`) in the same transaction, using the database clock. A close at midnight is displayed as 23:59 the day before.
- Medical teams: 4 to 7 members; bioinformatics teams: 2 to 4; each needs a health and a tech profile. A person's side comes from their speciality tags (1 to 4, listed with their sides in `lib/constants.ts`); someone on both sides counts for whichever is missing, but not for both alone. Codes `MED-XXXX` / `BIO-XXXX`, never valid in the other competition.
- Unconfirmed registrations hold their team seat for 72 h, get a reminder after 24 h, and are deleted after 72 h.
- An address already registered can fill `/inscription` again to add the competition it is not in yet: same person and QR code, profile and CV left unchanged (they change from `/moi`), a new personal link by email (the welcome email again, or the confirmation email if the address is still unconfirmed). Nothing proves the form was filled by the address's owner: the email tells them, and they can withdraw from `/moi/equipe/…`. An author of The Wall with no hackathon profile is still sent to `/moi`.
- Admins add a participant by hand at `/admin/inscriptions/nouvelle` (name, email, institution, specialities, competitions): confirmed at once whatever the calendar, no consents recorded, no team (placed from `/admin/equipes`), and the welcome email with the personal link and QR code goes out. An address already registered is refused.
- Organisers build and fix teams at `/admin/equipes` (admins and moderators): create, add or remove members, rename, change the lead, lock, delete. Those actions ignore the time windows but refuse a locked team until it is unlocked. A team's lead can also rename it and hand over the lead from `/moi/equipe/…` while teams are editable.
- None of the organisers' team actions sends an email. Each one queues the team email of the people it concerns (`participation.notify_pending`: `placed` or `updated`), and "Envoyer les emails" at the top of `/admin/equipes` sends the queue in one go: one email per confirmed person, written from the team as it is then (name, role, members, team friend). The queue can also be emptied without sending. A queue interrupted halfway leaves its unsent emails "en file" in `/admin/emails`.
- Team friends ("amis d'équipe", `hnh.team_friend`: a name and a contact) are managed in the "Amis d'équipe" tab of `/admin/equipes` and given to any team, locked or not. A team sees its friend's name and contact on its team page.
- Personal links and staff sessions are 256-bit tokens stored only as hashes. IPs and devices are stored only as salted hashes.

## Medical challenge and annexes

`/defi` presents the cahier des charges (`public/cahier-des-charges-2026.pdf`): three tracks, the calendar, the jury grid. Its two annexes are forms on the site, defined field by field in `lib/cahier.ts` and stored per team in `hnh.team_annex`: Annexe A (ideas, window `submit_idea`, until Fri 4 Dec 22:00: it closed Wed 2 Dec 12:00 and was reopened the same day) and Annexe B (project sheet with the deliverables' links, window `submit_medical`, until Fri 4 Dec 22:00), at `/moi/annexes/a` and `/moi/annexes/b`. The forms post to a fixed URL (`/moi/annexes/a|b/enregistrer`), not a Server Action, because Server Action ids change with every build: a page opened before a deploy could no longer save. Any member of a complete medical team (4 to 7 members with a health and a tech profile, the rule of `teamBalance`) can edit them; an incomplete team sees its last saved copy read-only and is told what it misses. A save made on a stale page is refused (a teammate saved since) unless the member chooses to overwrite. After the deadline the team sees a read-only copy. Organisers read every team's annexes at `/admin/annexes` (admins and moderators).

## Fees and registration dates

Fees (shown on `/inscription`, `/bioinfo`, the rules and the FAQ, from `FEES` in `lib/constants.ts`): medical 15 DT, bioinformatics 20 DT, both 30 DT; 5 DT less for members of INSAT Android Club or Symbio INSAT. The site does not collect payments or ask about membership: an admin records each payment by hand, per person and per competition (`participation.paid_at`), from `/admin/inscriptions` (list, filter "Frais", person page, CSV columns `paye_medical` and `paye_bioinfo`); the team builder shows it per member. The payment reminder (top of `/admin/inscriptions`, or `POST /api/cron/payment-reminder` with `Authorization: Bearer $CRON_SECRET`) emails every confirmed person with an unrecorded fee what is left to pay, the D17 number (`PAYMENT_D17`, an environment variable so the number stays out of this public repository) and the cash desk (INSAT Android Club's room, 2nd floor of INSAT). Medical registration, team changes and both annexes have a soft deadline since 2 Dec, Fri 4 Dec 22:00 (`SOFT_CLOSE` in `lib/windows.ts`; their windows have no closing time in the database): later entries are accepted until an organiser closes each window by hand in `/admin/calendrier`. Bioinformatics registration has no hard close: its official deadline (Sat 5 Dec 02:00, `SOFT_CLOSE` in `lib/windows.ts`) only changes the wording to late registration; close it by hand in `/admin/calendrier`.

## Not built yet

Kaggle page, games leaderboard, check-in scanner, badges and jury. Their public pages already exist as "opens on…" pages so the navigation never leads to a 404.

## The Wall

Built on 25 Nov, opened on 26 Nov to people who take part in no hackathon: they give a name, an email and an institution at `/the-wall/publier`, confirm with the emailed link, and exist as a person with no participation (no QR code, no team). Every confirmed person writes up to 3 posts at `/the-wall/publier`, each with up to 4 co-author names shown as typed; nothing is public until a moderator approves it at `/admin/the-wall` (admins and moderators; the dashboard shows how many are waiting). Anyone can like without an account: one like per post per browser, a signed cookie. Likes beyond 5 an hour from one network on one post, or 3 a day from one device, are held and not counted until a moderator counts or cancels them in the "Votes" tab. Three reports hide a post until it is reviewed. When the vote window closes the page turns into the ranking, and an admin confirms the winner from the "Votes" tab. The limits are in `lib/wall.ts`. Cloudflare Turnstile is not wired in.

See `DESIGN.md` for the design system and `PRODUCT.md` for the product brief.
