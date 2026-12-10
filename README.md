<p align="center">
  <img src="docs/logo-white.png" alt="Radar Lomba" width="220">
</p>

<p align="center"><b>Find a competition. Build the right team.</b></p>

<p align="center">
  <a href="https://radar-lomba.vercel.app"><b>Open the live demo →</b></a><br>
  <sub>Best on a phone or a phone-width browser window</sub><br>
  <a href="https://www.figma.com/design/cJ4ZGLeSTDp19JRq9N5zsO/Radar-Lomba">Figma design</a> ·
  <a href="https://drive.google.com/drive/folders/1olNnSuS73aCRc0L9yqq_LYDPKjcMsUJD">Evidence folder</a>
</p>

<p align="center">
  <img src="docs/screenshots/overview.png" alt="Radar Lomba screens: welcome, competitions, competition detail, find teammates, invite detail, team page">
</p>

<p align="center"><sub>Screens from the live prototype. Competitions are real (from a verified list); people and teams are demo data.</sub></p>

Radar Lomba helps undergraduates at one pilot campus (UIN Sunan Gunung Djati Bandung) form teams for a specific competition. A student opens a competition, creates a team with the roles it still needs, sees matching students with clear reasons, sends invites, and the team forms when people accept. Matching is plain rules (roles, commitment hours, goal). There is no AI in the product.

Built by team **Xplover** for **STACK 2026**, Case 1: Smarter Campus and Learning.

| Member | Role |
| --- | --- |
| Mohammad Fahriza Pratama | Team Lead, Frontend & UI/UX Designer |
| Muhammad Irsyad Mustaqim | Backend & DevOps Engineer |
| Syahrul Adriansyah | Field Research & Community Relations |

> **Status: semifinal prototype.** This repository is the **frontend only**. It lists 29 real competitions and runs on demo people and teams stored in the browser (`localStorage`), so the whole flow can be clicked through without a backend. Real sign-in and a database (Supabase) are planned for the Final Round. See [Complete vs not yet](#complete-vs-not-yet).

## At a glance

| | |
| --- | --- |
| **Problem** | Students find teammates through chat groups and Instagram stories. They reach the same friend circle and can't tell whether a stranger has the right skills, enough time or the same goal. |
| **Solution** | Competition first: pick a competition, say which roles you need, and see who has the commitment hours, what they can do and whether their goal matches yours. |
| **Users** | Undergraduates from any faculty at UIN SGD Bandung (pilot campus). |
| **Matching** | Roles 60%, commitment hours 20%, goal 20%. Shown as a checklist of reasons, never as a score. |
| **Research** | 5 student interviews, a chat poll of 12 students, and a prototype test with 16 students from 7 study programmes (28 Nov 2026); 13 of 16 said they would use it. |
| **Stack** | Next.js 15, React 19, Tailwind CSS 4, TypeScript. Deployed on Vercel. |
| **Design** | All screens in [Figma](https://www.figma.com/design/cJ4ZGLeSTDp19JRq9N5zsO/Radar-Lomba). |
| **Evidence** | Interview recordings and transcripts, poll, form export, test feedback and competition data (names and phone numbers removed): [evidence folder](https://drive.google.com/drive/folders/1olNnSuS73aCRc0L9yqq_LYDPKjcMsUJD). |

## Try it in 2 minutes

Open **https://radar-lomba.vercel.app** on your phone.

1. **Create my profile.** Email and password (demo: nothing is verified), an avatar, your roles, campus, major, entry year, commitment hours per week, goal and WhatsApp. Or tap **I already have an account** to use the ready-made demo account (Asep A.).
2. **Browse competitions.** Search or filter by category. Each card shows the days left, team size, rewards and how many teams are looking for people.
3. **Create a team** with the centre **+** button, in three short steps: pick the competition; set the name, roles you need, minimum commitment hours and goal; then optional extras (description, up to 3 questions for people who join, and a WhatsApp, Telegram or Discord group link).
4. **Find teammates.** You see matching students, each with the reasons they fit. Tap **Send invite**. Demo students accept after a few seconds.
5. **Inbox.** Every invite and join request opens its own page with the team, the person, their answers and a clear status. A demo team invites you shortly after sign-up if your roles fit.
6. **Join instead.** On a competition, open a team that is looking for people, pick your roles and answer the team's questions. A demo owner replies after about 5 seconds.
7. **My teams.** The team page shows the registration countdown, members, the team chat link (with the matching WhatsApp, Telegram or Discord icon) and **We're complete** or **Leave team**.

**Profile → Reset demo** starts over. On the sign-in page, **Demo: open admin view** opens the admin pages.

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

**Admin (demo)**
- `/admin` lists competitions with the same cards as Home, in two tabs (**Official** and **Added by students**), with search and flags for hidden and possible duplicate entries.
- Full CRUD: add an official competition (`/admin/new`), open one to see its details and teams, edit any competition, hide or show it to students, and delete it (its teams are deleted too, after a confirmation).
- Admins cannot open student pages and students cannot open `/admin`.

## What we changed after the user test

We tested the live prototype with 16 students on 28 Nov 2026 and shipped these changes the next day:

| What testers told us | What we changed |
| --- | --- |
| No guidance when creating a team | Create a team from the centre **+** button, in 3 labelled steps that start with picking the competition |
| Asked for a WhatsApp link too early | The group link is optional (WhatsApp, Telegram or Discord) and can be added later |
| Want more detail on skills and tools | Team owners can ask up to 3 questions; the answers show on the join request |
| Hard to see the status of an invite | Every invite and join request has its own page with a clear status |
| Need non-tech categories and roles | 9 categories and 20 roles, including Islamic studies, Law & policy and Education |

**Planned for the Final Round:** real sign-in and database (Supabase), a simple team chat inside the app, and a Bahasa Indonesia option.

## Rules the app enforces

- One team per competition, but you can join several competitions.
- Commitment hours are counted across teams. Each team you are in uses its minimum hours per week from your total. Search and join requests only allow people with enough commitment hours left.
- A team turns **full** at the competition's maximum size and stops taking requests.
- Contacts are shown only to people in the same team, never on public lists.
- Only the team owner can remove members. A removed person cannot request that team again.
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

Needs Node.js 20 or newer.

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
npm run lint    # type check (tsc --noEmit)
```

No environment variables are needed; `.env.example` lists the Supabase keys for later. Vercel deploys `main` automatically. A fresh deploy only needs **Add New → Project** with the default Next.js settings.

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
    admin/              demo admin pages
  components/           bottom nav, icons, competition card, role picker, team questions, shared UI, forms
  lib/
    types.ts            data shapes, roles and categories (match the planned Supabase tables)
    competitions.ts     29 real competitions (generated, do not edit by hand)
    seed.ts             demo people, teams and accounts
    matching.ts         score, commitment hours left, eligibility rules
    contacts.ts         contact validation and links
    store.tsx           local demo store; each action maps to one Supabase call later
scripts/                import_lomba.py turns the verified sheet into competitions.ts
docs/                   import report, logo, screenshots
public/                 avatars, team images, illustrations, logo, PWA icons and manifest
```

## Connecting Supabase later

Replace the actions in `src/lib/store.tsx` (`createProfile`, `createRequest`, `sendInvite`, `sendJoin`, `respond`, `leaveTeam` and the rest) with Supabase queries on tables of the same names. `src/lib/types.ts` already follows that schema. Remove the demo auto-answer timer when real users answer. Row-level security rules replace the checks the demo store does in code.

## Complete vs not yet

**Complete in this prototype:** every screen above, real competition data, deadline checks, the multi-competition rules, team questions, form validation, empty and error states, and the PWA manifest and icons.

**Not yet:** real sign-in and real admin accounts, a database, server-side checks (RLS), in-app team chat, Bahasa Indonesia, poster storage (posters are small images kept in the browser), CSV import of competitions, push notifications, offline caching.

## Known limitations

- Data lives in one browser only. Clearing site data resets it.
- Competitions are real: 29 entries from a list verified on 26 Nov 2026, translated to English, with closed ones hidden (see `docs/import-lomba-report.md`). People, teams and student accounts are fictional and marked "Demo" or "Sample".
- Competition data is a snapshot. Deadlines are enforced in the app (no new teams or requests after the deadline), but nothing updates automatically.
- Demo profiles answer automatically after a few seconds so the flow can be shown without a second person.
- The sign-in and email steps are simulated. Nothing is sent.

## Third-party resources and AI assistance

- Next.js, React and Tailwind CSS (MIT licence). Font: Urbanist (Google Fonts, SIL Open Font Licence).
- Avatars, team images and illustrations were made for this project.
- **AI disclosure:** the product itself uses no AI. We used an AI assistant, Claude (Anthropic), as a coding assistant for the prototype code and design, and to help tidy notes and edit English text. The open Whisper model made first-draft interview transcripts. All research, interviews, user tests, product decisions and numbers come from our team, and we reviewed, tested and corrected all AI-assisted output.
- Google Forms (user test survey); competition details come from organisers' public announcements, checked by our team on 26 Nov 2026.
