<p align="center">
  <img src="docs/logo-white.png" alt="Radar Lomba" width="220">
</p>

<p align="center"><b>Find a competition. Build the right team.</b></p>

<p align="center">
  <a href="#run-it-locally"><b>Run it locally →</b></a> ·
  <a href="https://www.figma.com/design/cJ4ZGLeSTDp19JRq9N5zsO/Radar-Lomba">Figma design</a><br>
  <sub>Best on a phone or a phone-width browser window</sub>
</p>

<p align="center">
  <img src="docs/screenshots/overview.png" alt="Radar Lomba screens: welcome, competitions, competition detail, find teammates, invite detail, team page">
</p>

<p align="center"><sub>Screens from the prototype. Competitions are real (from a verified list).</sub></p>

Radar Lomba helps undergraduates at one pilot campus (UIN Sunan Gunung Djati Bandung) form teams for a specific competition. A student opens a competition, creates a team with the roles it still needs, sees matching students with clear reasons, sends invites, and the team forms when people accept. Matching is plain rules (roles, commitment hours, goal). There is no AI in the product.

Designed and built by **Mohammad Fahriza Pratama** ([@fahrizapcode](https://github.com/fahrizapcode)).

> **Status: working app on Supabase.** Real accounts (email and password), a Postgres database with row level security, live inbox updates and poster storage. It starts with 29 real competitions and no fake people: every student and team is a real sign-up. See [Set up Supabase](#set-up-supabase) and [Complete vs not yet](#complete-vs-not-yet).

## At a glance

| | |
| --- | --- |
| **Problem** | Students find teammates through chat groups and Instagram stories. They reach the same friend circle and can't tell whether a stranger has the right skills, enough time or the same goal. |
| **Solution** | Competition first: pick a competition, say which roles you need, and see who has the commitment hours, what they can do and whether their goal matches yours. |
| **Users** | Undergraduates from any faculty at UIN SGD Bandung (pilot campus). |
| **Matching** | Roles 60%, commitment hours 20%, goal 20%. Shown as a checklist of reasons, never as a score. |
| **Research** | 5 student interviews, a chat poll of 12 students, and a prototype test with 16 students from 7 study programmes (28 Nov 2026); 13 of 16 said they would use it. |
| **Stack** | Next.js 15, React 19, Tailwind CSS 4, TypeScript, Supabase (Postgres, Auth, Realtime, Storage). Deploys on Vercel. |
| **Design** | All screens in [Figma](https://www.figma.com/design/cJ4ZGLeSTDp19JRq9N5zsO/Radar-Lomba). |

## Try it in 2 minutes

[Set up Supabase](#set-up-supabase) and [run it locally](#run-it-locally), then open it in a phone-width browser window. Two browsers (or one normal and one private window) let you play both sides of an invite.

1. **Create my profile.** Email and password, an avatar, your roles, campus, major, entry year, commitment hours per week, goal and WhatsApp. If email confirmation is on, confirm from the email, then sign in.
2. **Browse competitions.** Search or filter by category. Each card shows the days left, team size, rewards and how many teams are looking for people.
3. **Create a team** with the centre **+** button, in three short steps: pick the competition; set the name, roles you need, minimum commitment hours and goal; then optional extras (description, up to 3 questions for people who join, and a WhatsApp, Telegram or Discord group link).
4. **Find teammates.** You see matching students, each with the reasons they fit. Tap **Send invite**.
5. **Inbox.** Every invite and join request opens its own page with the team, the person, their answers and a clear status. New invites and answers arrive live, without reloading.
6. **Join instead.** On a competition, open a team that is looking for people, pick your roles and answer the team's questions. The owner accepts or declines from their inbox.
7. **My teams.** The team page shows the registration countdown, members, the team chat link (with the matching WhatsApp, Telegram or Discord icon) and **We're complete** or **Leave team**. Teammates see each other's contacts here.

Admins sign in on the same page and land on `/admin` (see [Make an admin](#make-an-admin)).

## Screens

| Welcome | Competitions | Competition detail |
| :---: | :---: | :---: |
| <img src="docs/screenshots/01-welcome.png" width="220" alt="Welcome"> | <img src="docs/screenshots/02-competitions.png" width="220" alt="Competition list"> | <img src="docs/screenshots/03-competition-detail.png" width="220" alt="Competition detail"> |
| Start here | Search, categories, closing soon | Rules, deadline, teams looking for people |

| Create a team | Find teammates | Invite detail |
| :---: | :---: | :---: |
| <img src="docs/screenshots/04-create-team.png" width="220" alt="Create a team"> | <img src="docs/screenshots/05-candidates.png" width="220" alt="Find teammates"> | <img src="docs/screenshots/09-invite-detail.png" width="220" alt="Invite detail"> |
| Step 2 of 3: roles, hours, goal | Matches with reasons, no score | Team, role, questions, accept |

| Inbox | Team | Profile |
| :---: | :---: | :---: |
| <img src="docs/screenshots/06-inbox.png" width="220" alt="Inbox"> | <img src="docs/screenshots/08-team.png" width="220" alt="Team page"> | <img src="docs/screenshots/07-profile.png" width="220" alt="Profile"> |
| Received and sent | Countdown, team chat, members | Roles, hours, goal, portfolio |

## Features

**Students**
- **Competitions:** 29 real competitions (closed ones hidden) in 9 categories: Tech, Business, Design, Media & film, Writing & research, Debate & speaking, Islamic studies, Law & social, Others. Search, category filter, saved list, rewards as tags and a "Closing soon" highlight.
- **Competition detail:** rules, deadline, team size, poster, official site and the teams looking for people.
- **Add a missing competition.** It shows as "Added by student", only its author can edit or delete it, and an admin can hide it. After adding it you go straight to creating your team.
- **Create a team** from anywhere with the centre **+** button, in 3 steps. Team questions and the group link are optional and can be changed later in Edit team.
- **Roles:** 20 roles in 6 groups (Team, Writing, Creative, Business, Tech & science, Field), so students from any faculty can describe what they do.
- **Invites and join requests** with a Received and Sent inbox. The owner reviewing a join request sees the profile, why the person fits and their answers on one page.
- **Profiles** with roles, commitment hours per week, goal, contacts (WhatsApp required, Instagram and LinkedIn optional) and a portfolio where every item needs a proof link.
- **Account settings** (email, password, contacts, delete account) and confirmation popups for risky actions.

**Admin**
- `/admin` lists competitions with the same cards as Home, in two tabs (**Official** and **Added by students**), with search and flags for hidden and possible duplicate entries.
- Full CRUD: add an official competition (`/admin/new`), open one to see its details and teams, edit any competition, hide or show it to students, and delete it (its teams are deleted too, after a confirmation).
- Admins cannot open student pages and students cannot open `/admin`. The admin role lives in `profiles.role` and can only be set from the Supabase SQL editor.

## What changed after the user test

The prototype was tested with 16 students on 28 Nov 2026, and these changes shipped the next day:

| What testers said | What changed |
| --- | --- |
| No guidance when creating a team | Create a team from the centre **+** button, in 3 labelled steps that start with picking the competition |
| Asked for a WhatsApp link too early | The group link is optional (WhatsApp, Telegram or Discord) and can be added later |
| Want more detail on skills and tools | Team owners can ask up to 3 questions; the answers show on the join request |
| Hard to see the status of an invite | Every invite and join request has its own page with a clear status |
| Need non-tech categories and roles | 9 categories and 20 roles, including Islamic studies, Law & policy and Education |

**Roadmap:** a simple team chat inside the app, a Bahasa Indonesia option and push notifications.

## Rules the app enforces

Every rule below is enforced in the database (constraints, triggers, row level security and the SQL functions in [`supabase/migrations`](supabase/migrations)), not only in the UI. `npm run test:db` checks each one.

- One team per competition, but you can join several competitions.
- Commitment hours are counted across teams. Each team you are in uses its minimum hours per week from your total. Search and join requests only allow people with enough commitment hours left.
- A team turns **full** at the competition's maximum size and stops taking requests.
- Contacts are shown only to people in the same team, never on public lists. They sit in their own table that only you and your teammates can read.
- Only the team owner can remove members. A removed person cannot request that team again, or be invited back.
- No new teams, invites or join requests after a competition's registration deadline. Accepting an old invite after the deadline fails too.
- A competition "Added by student" can only be edited by the student who added it (and admins). Students can delete it only while it has no teams. Only admins hide competitions.
- Empty teams are deleted, and pages that point to a deleted team, competition or account show a "no longer exists" message.
- The match score is only used to sort candidates. The UI shows reasons, never a number.

## How matching works

Everything is in one readable file: [`src/lib/matching.ts`](src/lib/matching.ts).

| Signal | Weight |
| --- | --- |
| Share of the roles the team needs that the student can cover | 60% |
| Commitment hours left per week at least the team's minimum | 20% |
| Same goal as the team (experience, finalist, win) | 20% |

Students without enough commitment hours left, or already in a team for that competition, are filtered out before scoring.

Commitment hours left = commitment hours per week − the minimum hours of the student's other active teams. The score is only used for sorting:

```
score = 0.6 × (needed roles the student has ÷ needed roles)
      + 0.2 × [commitment hours left ≥ team minimum]
      + 0.2 × [same goal]
```

## Run it locally

Needs Node.js 20 or newer and a Supabase project ([Set up Supabase](#set-up-supabase)).

```bash
npm install
cp .env.example .env.local   # then fill in the two Supabase values
npm run dev                  # http://localhost:3000
npm run build                # production build
npm run lint                 # type check (tsc --noEmit)
npm run test:db              # runs the migrations in an in-memory Postgres and checks every rule
```

Without the two environment variables the app builds, but shows a "Connect Supabase" screen instead of the pages.

## Set up Supabase

1. **Create a project** at [supabase.com](https://supabase.com) (the free plan is enough). Pick a region close to your users, such as Singapore.
2. **Create the tables.** Either way works:
   - **SQL editor (no tools needed):** open **SQL Editor → New query**, paste [`supabase/migrations/20261211000000_schema.sql`](supabase/migrations/20261211000000_schema.sql) and run it. Then do the same with [`20261211000100_seed_competitions.sql`](supabase/migrations/20261211000100_seed_competitions.sql), which adds the 29 real competitions.
   - **Supabase CLI:** `npx supabase login`, `npx supabase link --project-ref <your-project-ref>`, then `npx supabase db push`. It applies every file in `supabase/migrations` in order.
3. **Copy the keys.** In **Project Settings → API**, copy the Project URL and the anon (or publishable) key into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The app never needs the service role key. Don't put it in `.env.local`, Vercel or the code.
4. **Set the auth URLs.** In **Authentication → URL Configuration**, set the Site URL to `http://localhost:3000` for now, and add `http://localhost:3000/**` to the Redirect URLs. Confirmation and password reset emails link back here.
5. **Email confirmation** is on by default (**Authentication → Sign In / Providers → Email → Confirm email**). Leave it on for real use. Supabase's built-in mailer only sends a few emails per hour, so add your own SMTP server (**Authentication → Emails → SMTP Settings**) before inviting many students. For a quick local test you can turn confirmation off.

### Make an admin

Admins only manage the competition list. Create the account in **Authentication → Users → Add user** (tick *Auto Confirm User*), then run this in the SQL editor with that email:

```sql
insert into public.profiles (id, full_name, role)
select id, 'Campus Admin', 'admin' from auth.users where email = 'admin@example.com'
on conflict (id) do update set role = 'admin';
```

The role can't be changed from the app, so a student can't make themselves an admin.

### Updating the competition list

`src/lib/competitions.ts` is generated by `scripts/import_lomba.py` from the verified sheet. After changing it, run `npm run db:seed-sql` to rebuild the seed migration, then apply it again (SQL editor or `npx supabase db push`). Rows are upserted by id, so running it twice is safe. Admins can also add, edit and hide competitions in `/admin`.

## Deploy to Vercel

1. In Vercel, **Add New → Project** and import this repository. Keep the default Next.js settings.
2. Under **Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` with the same values as `.env.local`, then deploy.
3. Back in Supabase **Authentication → URL Configuration**, set the Site URL to your Vercel address (for example `https://radar-lomba.vercel.app`) and add `https://radar-lomba.vercel.app/**` to the Redirect URLs. Keep the localhost entries for development.

Vercel then redeploys `main` on every push. Database changes are not deployed by Vercel: apply new files in `supabase/migrations` yourself (SQL editor or `npx supabase db push`).

## Project structure

```
src/
  app/                  pages (Next.js App Router)
    onboarding/         4-step sign-up and profile setup
    competitions/       list, detail, poster, all teams, add or edit, join request, create team (steps 2–3)
    teams/              my teams, pick a competition (step 1), team page, candidates, edit team, team ready
    inbox/              received and sent, invite and join request detail
    profile/            profile, edit, account settings, portfolio
    users/              another student's profile
    saved/              saved competitions
    admin/              admin pages (competition list)
    login/, forgot-password/, reset-password/  sign-in and password reset
  components/           bottom nav, icons, competition card, role picker, team questions, shared UI, forms
  lib/
    types.ts            data shapes, roles and categories
    competitions.ts     29 real competitions (generated, source for the seed migration)
    matching.ts         score, commitment hours left, eligibility rules (UI side)
    contacts.ts         contact validation and links
    supabase.ts         browser Supabase client
    store.tsx           loads what the user may see, calls the SQL functions, listens to Realtime
supabase/
  migrations/           schema, rules, RLS, storage bucket; seed of the 29 competitions
  tests/                rules.test.mjs: every rule checked against the migrations (npm run test:db)
scripts/                import_lomba.py (sheet -> competitions.ts), gen_seed_sql.mjs (competitions.ts -> seed migration)
docs/                   import report, logo, screenshots
public/                 avatars, team images, illustrations, logo, PWA icons and manifest
```

## How the backend works

- **Tables:** `profiles`, `profile_contacts`, `portfolio_items`, `competitions`, `teams`, `team_members`, `team_kicks`, `requests` (invites and join requests), `notices` and `saved`. In the code, a team is a `TeamRequest` and a row in `requests` is an `Invitation`.
- **Reads:** the app loads everything the signed-in user may see in one go. Row level security decides what that is: contacts only for teammates, invites only for the sender and receiver, notices and saved competitions only for their owner.
- **Writes:** profile, portfolio, saved and competition edits are plain table writes checked by RLS. Everything that changes a team (create, invite, join, accept, decline, leave, remove a member) goes through a SQL function (`create_team`, `send_invite`, `send_join`, `respond_request`, `leave_team`, `kick_member`). A trigger on `team_members` checks every join path: deadline, one team per competition, free hours, removed members and the maximum size.
- **Sign-up:** the onboarding form is sent with `supabase.auth.signUp`, and a trigger on `auth.users` turns it into the profile and contacts rows, so it also works when email confirmation is on.
- **Realtime:** the app listens to `requests`, `notices`, `teams`, `team_members` and `competitions`, so the inbox and team pages update by themselves.
- **Posters** go to the public `posters` bucket in Supabase Storage. Each user can only upload into their own folder (max 2 MB, PNG, JPG, WebP or GIF).

## Complete vs not yet

**Complete:** every screen above, real competition data, real sign-in with email and password (sign-up, email confirmation, password reset, email and password change, account deletion), real admin accounts (role in the database), a Supabase database, server-side checks for every rule (RLS, constraints, triggers and SQL functions, covered by `npm run test:db`), live inbox updates (Realtime), poster storage (Supabase Storage), deadline checks, the multi-competition rules, team questions, form validation, empty and error states, and the PWA manifest and icons.

**Not yet:** in-app team chat, Bahasa Indonesia, CSV import of competitions in the admin pages, push notifications, offline caching.

## Known limitations

- Competitions are real: 29 entries from a list verified on 26 Nov 2026, translated to English, with closed ones hidden (see `docs/import-lomba-report.md`). Deadlines are enforced, but the list only changes when an admin or student edits it or the seed is re-applied.
- The app loads all profiles, teams and competitions the user may see at once. That is fine for one campus; a much larger rollout would need paging.
- Hidden competitions are hidden from student lists, but still readable through the API (teams in them must keep working).
- Supabase's built-in email sender is rate limited. Use your own SMTP for a real launch.

## Third-party resources and AI assistance

- Next.js, React and Tailwind CSS (MIT licence). Font: Urbanist (Google Fonts, SIL Open Font Licence).
- Avatars, team images and illustrations were made for this project.
- **AI disclosure:** the product itself uses no AI. Claude (Anthropic) was used as a coding assistant for the prototype code and design, and to help tidy notes and edit English text. The open Whisper model made first-draft interview transcripts. All AI-assisted output was reviewed, tested and corrected by hand.
- Google Forms (user test survey); competition details come from organisers' public announcements, checked by hand on 26 Nov 2026.
