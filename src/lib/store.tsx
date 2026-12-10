"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { makeSeed } from "./seed";
import { IMPORTED_COMPETITIONS } from "./competitions";
import type { Competition, DB, Goal, Invitation, PortfolioItem, Profile, TeamRequest } from "./types";
import { CATEGORIES, MAX } from "./types";
import { freeHours, isClosed, joinBlocker, teamInCompetition } from "./matching";

/*
 * Local demo store. Everything lives in the browser (localStorage) so the
 * frontend runs without a backend. Each action below maps to one Supabase
 * call later (insert / update on the table with the same name).
 */

// v4: competitions replaced by the imported sheet, so old saved state would point at missing ids.
const KEY = "radar-lomba-demo-v4";
const DEMO_DELAY_MS = 4000;

const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}`;

type Result = { ok: true; id?: string } | { ok: false; error: string };

export type NewProfile = Omit<Profile, "id" | "is_demo">;
export type NewRequest = {
  competition_id: string;
  title: string;
  icon_id: number;
  my_roles: string[];
  needed_roles: string[];
  min_hours_per_week: number;
  goal: Goal;
  description: string;
  group_link: string;
  questions: string[];
};

type RequestPatch = Partial<Pick<TeamRequest, "title" | "icon_id" | "needed_roles" | "description" | "min_hours_per_week" | "group_link" | "questions">>;

export type NewCompetition = Omit<Competition, "id" | "added_by" | "student_added" | "hidden">;

type Store = {
  ready: boolean;
  db: DB;
  me: Profile | null;
  now: number;
  toast: string | null;
  showToast: (msg: string) => void;
  createProfile: (p: NewProfile) => void;
  updateProfile: (p: Partial<NewProfile>) => void;
  createRequest: (r: NewRequest) => Result;
  sendInvite: (requestId: string, toId: string, roles: string[], message: string) => Result;
  sendJoin: (requestId: string, roles: string[], message: string, answers?: string[]) => Result;
  respond: (invitationId: string, accept: boolean, answers?: string[]) => Result;
  setStatus: (requestId: string, status: TeamRequest["status"]) => void;
  setGroupLink: (requestId: string, link: string) => void;
  updateRequest: (requestId: string, patch: RequestPatch) => void;
  leaveTeam: (requestId: string) => void;
  kickMember: (requestId: string, profileId: string) => Result;
  signOut: () => void;
  signInAdmin: () => void;
  addCompetition: (c: NewCompetition) => Result;
  updateCompetition: (id: string, c: NewCompetition) => Result;
  removeCompetition: (id: string) => void;
  setHidden: (id: string, hidden: boolean) => void;
  addPortfolio: (item: Omit<PortfolioItem, "id">) => void;
  removePortfolio: (id: string) => void;
  deleteAccount: () => void;
  toggleSaved: (competitionId: string) => void;
  dismissNotice: (noticeId: string) => void;
  clearNotices: () => void;
  dismissInvitation: (invitationId: string) => void;
  resetDemo: () => void;
};

const Ctx = createContext<Store | null>(null);

// ---- pure helpers that mutate a draft copy of the DB ----

function membersOf(db: DB, requestId: string) {
  return db.members.filter((m) => m.request_id === requestId);
}

function maxSize(db: DB, r: TeamRequest) {
  return db.competitions.find((c) => c.id === r.competition_id)?.max_team_size ?? 4;
}

/** Delete a team nobody is in any more, plus anything still pending for it. */
function dropTeamIfEmpty(db: DB, requestId: string) {
  if (membersOf(db, requestId).length > 0) return false;
  db.requests = db.requests.filter((r) => r.id !== requestId);
  db.invitations = db.invitations.filter((i) => !(i.request_id === requestId && i.status === "pending"));
  return true;
}

/** v3 stored one free-text `contact`; v4 splits it into WhatsApp / Instagram / LinkedIn. */
function migrate(raw: DB & { version: number }): DB | null {
  if (raw.version === 6) return raw;
  if (raw.version < 3 || raw.version > 5) return null;
  let db: DB = raw;
  if (raw.version === 3) {
    const profiles = raw.profiles.map((p) => {
      const { contact, ...rest } = p as Profile & { contact?: string };
      const c = (contact ?? "").trim();
      const isPhone = /^\+?[\d\s-]{8,}$/.test(c);
      return { ...rest, whatsapp: rest.whatsapp ?? (isPhone ? c : ""), instagram: rest.instagram ?? (!isPhone && c ? c.replace(/^@/, "") : undefined) };
    });
    db = { ...db, profiles };
  }
  // v5: imported competitions translated to English. v6: 9 categories instead of 4.
  // Swap in the new text and category, keep everything else.
  const fresh = new Map(IMPORTED_COMPETITIONS.map((c) => [c.id, c]));
  const known = new Set<string>(CATEGORIES);
  const competitions = db.competitions.map((c) => {
    const f = fresh.get(c.id);
    if (f) return { ...c, name: f.name, organizer: f.organizer, requirements: f.requirements, rewards: f.rewards, category: f.category };
    if (known.has(c.category)) return c;
    return { ...c, category: (c.category as string) === "Essay" ? "Writing & research" : "Others" } as typeof c;
  });
  return { ...db, version: 6, competitions };
}

function nameOf(db: DB, id: string) {
  return db.profiles.find((p) => p.id === id)?.full_name ?? "Someone";
}

/** Demo profiles answer team questions with short, plausible lines. */
function demoAnswers(questions: string[], p: Profile, roles: string[]): string[] {
  return questions.map((q) => {
    if (/tool|stack|software|app/i.test(q)) return `For ${roles.join(" and ") || p.skills[0]} I use what the team prefers. ${p.bio}`.slice(0, MAX.answer);
    if (/online|offline|person|meet/i.test(q)) return "Both work for me. Online on weekdays, meeting in person on weekends.";
    if (/why/i.test(q)) return { just_experience: "I want the experience", finalist: "I want to reach the finals", win: "I want to win" }[p.commitment_goal] + " and add it to my portfolio.";
    return p.bio.slice(0, MAX.answer) || "Happy to talk more once we're in the team.";
  });
}

function applyAnswer(db: DB, inv: Invitation, accept: boolean): Result {
  const r = db.requests.find((x) => x.id === inv.request_id);
  if (!r) return { ok: false, error: "Team not found." };
  // The person who would join the team:
  const personId = inv.type === "invite" ? inv.to_id : inv.from_id;
  // Who gets told about the answer:
  const tellId = inv.from_id;
  const answerer = inv.to_id;

  if (!accept) {
    inv.status = "declined";
    db.notices.push({
      id: uid("n"),
      to_id: tellId,
      kind: "declined",
      request_id: r.id,
      created_at: Date.now(),
      text:
        inv.type === "invite"
          ? `${nameOf(db, answerer)} declined your invite to ${r.title}`
          : `${r.title} declined your request to join`,
    });
    return { ok: true };
  }

  const blocker = joinBlocker(db, r, personId);
  if (blocker) {
    inv.status = "declined";
    // Tell the sender why nothing happened, so an automatic answer is never silent.
    db.notices.push({
      id: uid("n"),
      to_id: tellId,
      kind: "declined",
      request_id: r.id,
      created_at: Date.now(),
      text:
        inv.type === "invite"
          ? `${nameOf(db, answerer)} could not join ${r.title}: ${blocker.replace(/^You're/, "they're").replace(/^You have/, "they have")}`
          : `Your request to join ${r.title} could not be completed: ${blocker}`,
    });
    return { ok: false, error: blocker };
  }

  inv.status = "accepted";
  db.members.push({ request_id: r.id, profile_id: personId, roles: inv.roles, joined_at: Date.now() });

  // Close other pending invitations for the same person and competition.
  for (const other of db.invitations) {
    if (other.id === inv.id || other.status !== "pending") continue;
    const or = db.requests.find((x) => x.id === other.request_id);
    const otherPerson = other.type === "invite" ? other.to_id : other.from_id;
    if (or && or.competition_id === r.competition_id && otherPerson === personId) other.status = "declined";
  }

  db.notices.push({
    id: uid("n"),
    to_id: tellId,
    kind: "accepted",
    request_id: r.id,
    created_at: Date.now(),
    text:
      inv.type === "invite"
        ? `${nameOf(db, answerer)} accepted your invite to ${r.title}`
        : `${r.title} accepted your request to join`,
  });

  if (membersOf(db, r.id).length >= maxSize(db, r)) {
    r.status = "full";
    for (const m of membersOf(db, r.id)) {
      db.notices.push({ id: uid("n"), to_id: m.profile_id, kind: "full", request_id: r.id, created_at: Date.now(), text: `${r.title} is full. Your team is ready.` });
    }
  }
  return { ok: true };
}

/** First open demo team whose needed roles overlap my skills. Used once after onboarding. */
function welcomeInvite(db: DB, me: Profile): Invitation | null {
  for (const r of db.requests) {
    const owner = db.profiles.find((p) => p.id === r.owner_id);
    if (!owner?.is_demo || r.status !== "open") continue;
    const roles = r.needed_roles.filter((x) => me.skills.includes(x));
    if (!roles.length) continue;
    if (teamInCompetition(db, me.id, r.competition_id)) continue;
    if (freeHours(db, me.id) < r.min_hours_per_week) continue;
    const comp = db.competitions.find((c) => c.id === r.competition_id);
    if (!comp || new Date(comp.registration_deadline).getTime() < Date.now()) continue;
    return {
      id: uid("i"),
      request_id: r.id,
      from_id: owner.id,
      to_id: me.id,
      type: "invite",
      roles,
      message: `Hi ${me.full_name.split(" ")[0]}! We're aiming for ${r.goal === "win" ? "the win" : r.goal === "finalist" ? "the finals" : "a fun first try"}, about ${r.min_hours_per_week} h/week. Your ${roles.join(" and ")} skills fit what we need.`,
      status: "pending",
      created_at: Date.now() + 2500,
    };
  }
  return null;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DB>(() => makeSeed());
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load saved state once.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = migrate(JSON.parse(raw));
        if (parsed) setDb(parsed);
      }
    } catch {
      /* storage blocked: run on fresh seed */
    }
    setReady(true);
  }, []);

  // Save on every change.
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch {
      /* ignore */
    }
  }, [db, ready]);

  const update = useCallback((fn: (draft: DB) => Result | void): Result => {
    let out: Result = { ok: true };
    setDb((prev) => {
      const draft = structuredClone(prev);
      const r = fn(draft);
      if (r) out = r;
      return r && !r.ok ? prev : draft;
    });
    return out;
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  // Demo clock: demo profiles answer pending requests after a short delay.
  useEffect(() => {
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      setDb((prev) => {
        const due = prev.invitations.filter((i) => i.status === "pending" && i.auto_answer_at && i.auto_answer_at <= n);
        if (!due.length) return prev;
        const draft = structuredClone(prev);
        for (const d of due) {
          const inv = draft.invitations.find((x) => x.id === d.id)!;
          inv.auto_answer_at = undefined;
          const r = draft.requests.find((x) => x.id === inv.request_id);
          const who = draft.profiles.find((p) => p.id === inv.to_id);
          if (inv.type === "invite" && r?.questions?.length && who) inv.answers = demoAnswers(r.questions, who, inv.roles);
          applyAnswer(draft, inv, true);
        }
        return draft;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const me = useMemo(() => db.profiles.find((p) => p.id === db.me) ?? null, [db]);

  // Actions use the latest committed state through the updater, so they stay
  // correct even if called twice quickly. Validation that needs a message is
  // done against `db` first, then the write goes through `update`.

  const createProfile = useCallback(
    (p: NewProfile) => {
      update((d) => {
        const id = uid("me");
        const profile: Profile = { ...p, id, is_demo: false };
        d.profiles.push(profile);
        d.me = id;
        const inv = welcomeInvite(d, profile);
        if (inv) d.invitations.push(inv);
      });
    },
    [update],
  );

  const updateProfile = useCallback(
    (p: Partial<NewProfile>) => {
      update((d) => {
        const meP = d.profiles.find((x) => x.id === d.me);
        if (meP) Object.assign(meP, p);
      });
    },
    [update],
  );

  const createRequest = useCallback(
    (r: NewRequest): Result => {
      if (!me) return { ok: false, error: "Create your profile first." };
      if (isClosed(db, r.competition_id)) return { ok: false, error: "Registration for this competition has closed." };
      const existing = teamInCompetition(db, me.id, r.competition_id);
      if (existing) return { ok: false, error: `You're already in ${existing.title} for this competition.` };
      const id = uid("r");
      update((d) => {
        d.requests.push({
          id,
          competition_id: r.competition_id,
          owner_id: me.id,
          title: r.title,
          icon_id: r.icon_id,
          needed_roles: r.needed_roles,
          min_hours_per_week: r.min_hours_per_week,
          goal: r.goal,
          description: r.description,
          group_link: r.group_link,
          questions: r.questions.length ? r.questions : undefined,
          status: "open",
          created_at: Date.now(),
        });
        d.members.push({ request_id: id, profile_id: me.id, roles: r.my_roles, joined_at: Date.now() });

        // Demo: one eligible demo profile asks to join a few seconds later.
        const taken = new Set(d.members.map((m) => (d.requests.find((x) => x.id === m.request_id)?.competition_id === r.competition_id ? m.profile_id : "")));
        const asker = d.profiles.find(
          (p) =>
            p.is_demo &&
            !taken.has(p.id) &&
            p.skills.some((s) => r.needed_roles.includes(s)) &&
            freeHours(d, p.id) >= r.min_hours_per_week,
        );
        if (asker) {
          const roles = asker.skills.filter((s) => r.needed_roles.includes(s));
          d.invitations.push({
            id: uid("i"),
            request_id: id,
            from_id: asker.id,
            to_id: me.id,
            type: "join",
            roles,
            message: "",
            answers: r.questions.length ? demoAnswers(r.questions, asker, roles) : undefined,
            status: "pending",
            created_at: Date.now() + 6000,
          });
        }
      });
      return { ok: true, id };
    },
    [db, me, update],
  );

  const sendInvite = useCallback(
    (requestId: string, toId: string, roles: string[], message: string): Result => {
      if (!me) return { ok: false, error: "Create your profile first." };
      const r = db.requests.find((x) => x.id === requestId);
      if (!r) return { ok: false, error: "Team not found." };
      if (r.status !== "open") return { ok: false, error: "This team is full or closed." };
      const dup = db.invitations.find((i) => i.request_id === requestId && i.to_id === toId && i.status === "pending");
      if (dup) return { ok: false, error: "Invite already sent." };
      const blocker = joinBlocker(db, r, toId);
      if (blocker) return { ok: false, error: blocker.replace("You're", "They're").replace("You have", "They have") };
      const target = db.profiles.find((p) => p.id === toId);
      update((d) => {
        d.invitations.push({
          id: uid("i"),
          request_id: requestId,
          from_id: me.id,
          to_id: toId,
          type: "invite",
          roles,
          message,
          status: "pending",
          created_at: Date.now(),
          auto_answer_at: target?.is_demo ? Date.now() + DEMO_DELAY_MS : undefined,
        });
      });
      return { ok: true };
    },
    [db, me, update],
  );

  const sendJoin = useCallback(
    (requestId: string, roles: string[], message: string, answers: string[] = []): Result => {
      if (!me) return { ok: false, error: "Create your profile first." };
      const r = db.requests.find((x) => x.id === requestId);
      if (!r) return { ok: false, error: "Team not found." };
      if (!roles.length) return { ok: false, error: "Pick at least one role." };
      if ((r.questions ?? []).some((_, i) => !(answers[i] ?? "").trim())) return { ok: false, error: "Answer the team's questions." };
      const blocker = joinBlocker(db, r, me.id);
      if (blocker) return { ok: false, error: blocker };
      const dup = db.invitations.find((i) => i.request_id === requestId && i.from_id === me.id && i.status === "pending");
      if (dup) return { ok: false, error: "You already sent a request to this team." };
      const owner = db.profiles.find((p) => p.id === r.owner_id);
      update((d) => {
        d.invitations.push({
          id: uid("i"),
          request_id: requestId,
          from_id: me.id,
          to_id: r.owner_id,
          type: "join",
          roles,
          message: message.trim().slice(0, 300),
          answers: r.questions?.length ? answers.map((a) => a.trim().slice(0, MAX.answer)) : undefined,
          status: "pending",
          created_at: Date.now(),
          auto_answer_at: owner?.is_demo ? Date.now() + DEMO_DELAY_MS + 1000 : undefined,
        });
      });
      return { ok: true };
    },
    [db, me, update],
  );

  const respond = useCallback(
    (invitationId: string, accept: boolean, answers: string[] = []): Result => {
      const inv = db.invitations.find((i) => i.id === invitationId);
      if (!inv || inv.status !== "pending") return { ok: false, error: "This invitation is no longer pending." };
      if (accept) {
        const r = db.requests.find((x) => x.id === inv.request_id);
        if (inv.type === "invite" && (r?.questions ?? []).some((_, i) => !(answers[i] ?? "").trim())) return { ok: false, error: "Answer the team's questions first." };
        const personId = inv.type === "invite" ? inv.to_id : inv.from_id;
        const blocker = r ? joinBlocker(db, r, personId) : "Team not found.";
        if (blocker) {
          update((d) => {
            const x = d.invitations.find((i) => i.id === invitationId);
            if (x) x.status = "declined";
          });
          return { ok: false, error: blocker };
        }
      }
      update((d) => {
        const x = d.invitations.find((i) => i.id === invitationId)!;
        if (accept && x.type === "invite" && answers.length) x.answers = answers.map((a) => a.trim().slice(0, MAX.answer));
        applyAnswer(d, x, accept);
      });
      return { ok: true, id: inv.request_id };
    },
    [db, update],
  );

  const setStatus = useCallback(
    (requestId: string, status: TeamRequest["status"]) => {
      update((d) => {
        const r = d.requests.find((x) => x.id === requestId);
        if (r) r.status = status;
      });
    },
    [update],
  );

  const setGroupLink = useCallback(
    (requestId: string, link: string) => {
      update((d) => {
        const r = d.requests.find((x) => x.id === requestId);
        if (r) r.group_link = link;
      });
    },
    [update],
  );

  const updateRequest = useCallback(
    (requestId: string, patch: RequestPatch) => {
      update((d) => {
        const r = d.requests.find((x) => x.id === requestId);
        if (r && r.owner_id === d.me) Object.assign(r, patch);
      });
    },
    [update],
  );

  const leaveTeam = useCallback(
    (requestId: string) => {
      if (!me) return;
      update((d) => {
        const r = d.requests.find((x) => x.id === requestId);
        if (!r) return;
        d.members = d.members.filter((m) => !(m.request_id === requestId && m.profile_id === me.id));
        // Last one out: the team is deleted, not left behind empty.
        if (dropTeamIfEmpty(d, requestId)) return;
        if (r.owner_id === me.id) {
          // Owner leaving: hand over to the longest-standing member.
          const next = d.members.filter((m) => m.request_id === requestId).sort((a, b) => a.joined_at - b.joined_at)[0];
          if (next) r.owner_id = next.profile_id;
        }
        if (r.status === "full" || (r.status === "closed" && r.owner_id !== me.id)) r.status = "open";
        if (r.owner_id !== me.id) {
          d.notices.push({ id: uid("n"), to_id: r.owner_id, kind: "left", request_id: r.id, created_at: Date.now(), text: `${me.full_name} left ${r.title}. The slot is open again.` });
        }
      });
    },
    [me, update],
  );

  const kickMember = useCallback(
    (requestId: string, profileId: string): Result => {
      if (!me) return { ok: false, error: "Sign in first." };
      const r = db.requests.find((x) => x.id === requestId);
      if (!r) return { ok: false, error: "Team not found." };
      if (r.owner_id !== me.id) return { ok: false, error: "Only the team owner can remove members." };
      if (profileId === me.id) return { ok: false, error: "You can't remove yourself. Use Leave team." };
      if (!db.members.some((m) => m.request_id === requestId && m.profile_id === profileId)) return { ok: false, error: "That person is not in the team." };
      update((d) => {
        const req = d.requests.find((x) => x.id === requestId)!;
        d.members = d.members.filter((m) => !(m.request_id === requestId && m.profile_id === profileId));
        req.kicked = [...(req.kicked ?? []), profileId];
        if (req.status === "full") req.status = "open";
        // Close anything still pending between this person and the team.
        for (const i of d.invitations) {
          if (i.request_id === requestId && i.status === "pending" && (i.from_id === profileId || i.to_id === profileId)) i.status = "declined";
        }
        d.notices.push({ id: uid("n"), to_id: profileId, kind: "kicked", request_id: requestId, created_at: Date.now(), text: `You were removed from ${req.title}. Your slot in this competition is free again.` });
      });
      return { ok: true };
    },
    [db, me, update],
  );

  const signOut = useCallback(() => {
    update((d) => {
      d.me = null;
    });
  }, [update]);

  const signInAdmin = useCallback(() => {
    update((d) => {
      let admin = d.profiles.find((p) => p.role === "admin");
      if (!admin) {
        admin = {
          id: "p-admin",
          full_name: "Campus Admin",
          avatar_id: 1,
          major: "",
          campus: "",
          entry_year: 2020,
          skills: [],
          bio: "",
          commitment_hours_per_week: 0,
          commitment_goal: "just_experience",
          whatsapp: "",
          data_consent: false,
          is_demo: false,
          role: "admin",
        };
        d.profiles.push(admin);
      }
      d.me = admin.id;
    });
  }, [update]);

  const addCompetition = useCallback(
    (c: NewCompetition): Result => {
      if (!me) return { ok: false, error: "Sign in first." };
      if (c.name.trim().length < 3) return { ok: false, error: "Add the competition name." };
      if (!/^https?:\/\//.test(c.link.trim())) return { ok: false, error: "Add the official link (starting with https://)." };
      if (!c.registration_deadline) return { ok: false, error: "Pick the registration deadline." };
      if (c.min_team_size < 1 || c.max_team_size < c.min_team_size) return { ok: false, error: "Team size is not valid." };
      const id = uid("c");
      update((d) => {
        d.competitions.push({ ...c, id, name: c.name.trim(), added_by: me.id, student_added: me.role !== "admin" });
      });
      return { ok: true, id };
    },
    [me, update],
  );

  const updateCompetition = useCallback(
    (id: string, c: NewCompetition): Result => {
      const cur = db.competitions.find((x) => x.id === id);
      // The person who added it can edit; admins can edit any competition.
      if (!cur || !me || (cur.added_by !== me.id && me.role !== "admin")) return { ok: false, error: "Only the person who added it can edit." };
      if (c.name.trim().length < 3) return { ok: false, error: "Add the competition name." };
      if (!/^https?:\/\//.test(c.link.trim())) return { ok: false, error: "Add the official link (starting with https://)." };
      update((d) => {
        const x = d.competitions.find((y) => y.id === id);
        if (x) Object.assign(x, c, { name: c.name.trim() });
      });
      return { ok: true, id };
    },
    [db, me, update],
  );

  const removeCompetition = useCallback(
    (id: string) => {
      update((d) => {
        const admin = d.profiles.find((p) => p.id === d.me)?.role === "admin";
        const teams = d.requests.filter((r) => r.competition_id === id).map((r) => r.id);
        // Students can only delete their own competition while it has no teams. Admins delete it with its teams.
        if (teams.length && !admin) return;
        d.requests = d.requests.filter((r) => !teams.includes(r.id));
        d.members = d.members.filter((m) => !teams.includes(m.request_id));
        d.invitations = d.invitations.filter((i) => !teams.includes(i.request_id));
        d.competitions = d.competitions.filter((c) => c.id !== id);
        d.saved = d.saved.filter((x) => x !== id);
      });
    },
    [update],
  );

  const setHidden = useCallback(
    (id: string, hidden: boolean) => {
      update((d) => {
        const c = d.competitions.find((x) => x.id === id);
        if (c) c.hidden = hidden;
      });
    },
    [update],
  );

  const addPortfolio = useCallback(
    (item: Omit<PortfolioItem, "id">) => {
      update((d) => {
        const p = d.profiles.find((x) => x.id === d.me);
        if (p) p.portfolio = [...(p.portfolio ?? []), { ...item, id: uid("pf") }];
      });
    },
    [update],
  );

  const removePortfolio = useCallback(
    (id: string) => {
      update((d) => {
        const p = d.profiles.find((x) => x.id === d.me);
        if (p) p.portfolio = (p.portfolio ?? []).filter((x) => x.id !== id);
      });
    },
    [update],
  );

  const deleteAccount = useCallback(() => {
    update((d) => {
      const id = d.me;
      if (!id) return;
      const myTeams = d.members.filter((m) => m.profile_id === id).map((m) => m.request_id);
      for (const r of d.requests) {
        if (r.owner_id !== id) continue;
        const next = d.members.filter((m) => m.request_id === r.id && m.profile_id !== id).sort((a, b) => a.joined_at - b.joined_at)[0];
        if (next) r.owner_id = next.profile_id;
      }
      d.members = d.members.filter((m) => m.profile_id !== id);
      for (const rid of myTeams) dropTeamIfEmpty(d, rid);
      d.notices = d.notices.filter((n) => n.to_id !== id);
      d.invitations = d.invitations.filter((i) => i.from_id !== id && i.to_id !== id);
      d.profiles = d.profiles.filter((p) => p.id !== id);
      d.me = null;
    });
  }, [update]);

  const toggleSaved = useCallback(
    (competitionId: string) => {
      update((d) => {
        d.saved = d.saved.includes(competitionId) ? d.saved.filter((x) => x !== competitionId) : [...d.saved, competitionId];
      });
    },
    [update],
  );

  const dismissNotice = useCallback(
    (noticeId: string) => {
      update((d) => {
        d.notices = d.notices.filter((n) => n.id !== noticeId);
      });
    },
    [update],
  );

  const clearNotices = useCallback(() => {
    update((d) => {
      d.notices = d.notices.filter((n) => n.to_id !== d.me);
    });
  }, [update]);

  const dismissInvitation = useCallback(
    (invitationId: string) => {
      update((d) => {
        const inv = d.invitations.find((i) => i.id === invitationId);
        // Only finished items can be cleared; pending ones still need an answer.
        if (!inv || !d.me || inv.status === "pending") return;
        inv.dismissed_by = [...(inv.dismissed_by ?? []), d.me];
      });
    },
    [update],
  );

  const resetDemo = useCallback(() => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    setDb(makeSeed());
  }, []);

  const value: Store = {
    ready,
    db,
    me,
    now,
    toast,
    showToast,
    createProfile,
    updateProfile,
    createRequest,
    sendInvite,
    sendJoin,
    respond,
    setStatus,
    setGroupLink,
    updateRequest,
    leaveTeam,
    kickMember,
    signOut,
    signInAdmin,
    addCompetition,
    updateCompetition,
    removeCompetition,
    setHidden,
    addPortfolio,
    removePortfolio,
    deleteAccount,
    toggleSaved,
    dismissNotice,
    clearNotices,
    dismissInvitation,
    resetDemo,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore must be used inside StoreProvider");
  return v;
}

// ---- small selectors ----

/** Registration deadline has passed: the competition disappears from the student UI. */
export function isPast(iso: string, now = Date.now()) {
  return new Date(iso).getTime() < now;
}

export function daysLeft(iso: string, now = Date.now()) {
  return Math.ceil((new Date(iso).getTime() - now) / 86400000);
}

export function visibleInvitations(db: DB, now: number) {
  return db.invitations.filter((i) => i.created_at <= now);
}
