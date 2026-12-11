"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import type { Competition, DB, Goal, Invitation, Notice, PortfolioItem, Profile, TeamMember, TeamRequest } from "./types";
import { supabase, supabaseConfigured } from "./supabase";

/*
 * Data store backed by Supabase.
 *
 * The UI reads one snapshot (`db`) of everything the signed-in user may see.
 * Row level security decides what is in it, so contacts of non-teammates,
 * other people's invites and other people's notices never reach the browser.
 *
 * Writes go through the SQL functions in supabase/migrations (create_team,
 * send_invite, send_join, respond_request, leave_team, kick_member, ...).
 * They enforce the rules on the server; the checks in lib/matching.ts only
 * shape the UI. After a write the snapshot is reloaded, and Realtime reloads
 * it when someone else changes something that concerns you.
 */

export type Result = { ok: true; id?: string } | { ok: false; error: string };

export type NewProfile = {
  full_name: string;
  avatar_id: number;
  major: string;
  campus: string;
  entry_year: number;
  skills: string[];
  bio: string;
  commitment_hours_per_week: number;
  commitment_goal: Goal;
  whatsapp: string;
  instagram?: string;
  linkedin?: string;
  data_consent: boolean;
};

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

export type AccountChanges = {
  current: string;
  email?: string;
  password?: string;
  whatsapp?: string;
  instagram?: string;
  linkedin?: string;
};

type AuthUser = { id: string; email?: string };

type Store = {
  /** Supabase URL and key are set. When false the app shows setup steps. */
  configured: boolean;
  ready: boolean;
  db: DB;
  /** Signed-in user's profile. Null when signed out or the profile is not created yet. */
  me: Profile | null;
  /** Signed-in auth user, even before the profile exists. */
  authUser: AuthUser | null;
  now: number;
  toast: string | null;
  showToast: (msg: string) => void;
  refresh: () => Promise<void>;
  signUp: (email: string, password: string, profile: NewProfile) => Promise<Result & { needsConfirm?: boolean }>;
  signIn: (email: string, password: string) => Promise<Result & { admin?: boolean }>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<Result>;
  setNewPassword: (password: string) => Promise<Result>;
  createProfile: (p: NewProfile) => Promise<Result>;
  updateProfile: (p: Partial<NewProfile>) => Promise<Result>;
  updateAccount: (c: AccountChanges) => Promise<Result & { emailPending?: boolean }>;
  deleteAccount: () => Promise<Result>;
  createRequest: (r: NewRequest) => Promise<Result>;
  sendInvite: (requestId: string, toId: string, roles: string[], message: string) => Promise<Result>;
  sendJoin: (requestId: string, roles: string[], message: string, answers?: string[]) => Promise<Result>;
  respond: (invitationId: string, accept: boolean, answers?: string[]) => Promise<Result>;
  setStatus: (requestId: string, status: TeamRequest["status"]) => Promise<Result>;
  updateRequest: (requestId: string, patch: RequestPatch) => Promise<Result>;
  leaveTeam: (requestId: string) => Promise<Result>;
  kickMember: (requestId: string, profileId: string) => Promise<Result>;
  addCompetition: (c: NewCompetition) => Promise<Result>;
  updateCompetition: (id: string, c: NewCompetition) => Promise<Result>;
  removeCompetition: (id: string) => Promise<Result>;
  setHidden: (id: string, hidden: boolean) => Promise<Result>;
  addPortfolio: (item: Omit<PortfolioItem, "id">) => Promise<Result>;
  removePortfolio: (id: string) => Promise<Result>;
  toggleSaved: (competitionId: string) => Promise<Result>;
  dismissNotice: (noticeId: string) => Promise<Result>;
  clearNotices: () => Promise<Result>;
  dismissInvitation: (invitationId: string) => Promise<Result>;
};

const Ctx = createContext<Store | null>(null);

const EMPTY: DB = { me: null, profiles: [], competitions: [], requests: [], members: [], invitations: [], notices: [], saved: [] };

// ---- row mapping ----

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) : 0);

function toCompetition(r: Row): Competition {
  return {
    id: r.id,
    name: r.name,
    organizer: r.organizer,
    category: r.category,
    subcategory: r.subcategory,
    link: r.link,
    registration_deadline: r.registration_deadline,
    min_team_size: r.min_team_size,
    max_team_size: r.max_team_size,
    requirements: r.requirements,
    rewards: r.rewards ?? [],
    student_added: r.student_added,
    hidden: r.hidden,
    poster: r.poster ?? undefined,
    added_by: r.added_by ?? undefined,
  };
}

function toTeam(r: Row, kicks: Row[]): TeamRequest {
  const kicked = kicks.filter((k) => k.team_id === r.id).map((k) => k.profile_id as string);
  return {
    id: r.id,
    competition_id: r.competition_id,
    owner_id: r.owner_id,
    title: r.title,
    icon_id: r.icon_id,
    needed_roles: r.needed_roles ?? [],
    min_hours_per_week: r.min_hours_per_week,
    goal: r.goal,
    description: r.description,
    group_link: r.group_link,
    status: r.status,
    created_at: ms(r.created_at),
    kicked: kicked.length ? kicked : undefined,
    questions: r.questions?.length ? r.questions : undefined,
  };
}

function toMember(r: Row): TeamMember {
  return { request_id: r.team_id, profile_id: r.profile_id, roles: r.roles ?? [], joined_at: ms(r.joined_at) };
}

function toInvitation(r: Row): Invitation {
  return {
    id: r.id,
    request_id: r.team_id,
    from_id: r.from_id,
    to_id: r.to_id,
    type: r.type,
    roles: r.roles ?? [],
    message: r.message,
    status: r.status,
    created_at: ms(r.created_at),
    dismissed_by: r.dismissed_by ?? [],
    answers: r.answers?.length ? r.answers : undefined,
  };
}

function toNotice(r: Row): Notice {
  return { id: r.id, to_id: r.to_id, text: r.text, kind: r.kind, request_id: r.team_id, created_at: ms(r.created_at) };
}

function toProfile(r: Row, contacts: Map<string, Row>, portfolio: Row[], user: AuthUser | null): Profile {
  const c = contacts.get(r.id);
  return {
    id: r.id,
    full_name: r.full_name,
    avatar_id: r.avatar_id,
    major: r.major,
    campus: r.campus,
    entry_year: r.entry_year,
    skills: r.skills ?? [],
    bio: r.bio,
    commitment_hours_per_week: r.commitment_hours_per_week,
    commitment_goal: r.commitment_goal,
    whatsapp: c?.whatsapp ?? "",
    instagram: c?.instagram ?? undefined,
    linkedin: c?.linkedin ?? undefined,
    data_consent: r.data_consent,
    role: r.role,
    email: user && user.id === r.id ? user.email : undefined,
    portfolio: portfolio
      .filter((p) => p.profile_id === r.id)
      .map((p) => ({ id: p.id, type: p.type, title: p.title, year: p.year, link: p.link })),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function profileColumns(p: Partial<NewProfile>) {
  const keys = ["full_name", "avatar_id", "major", "campus", "entry_year", "skills", "bio", "commitment_hours_per_week", "commitment_goal", "data_consent"] as const;
  const out: Record<string, unknown> = {};
  for (const k of keys) if (p[k] !== undefined) out[k] = p[k];
  return out;
}

function contactColumns(p: Partial<NewProfile> | AccountChanges) {
  const out: Record<string, unknown> = {};
  if (p.whatsapp !== undefined) out.whatsapp = p.whatsapp;
  if ("instagram" in p) out.instagram = p.instagram || null;
  if ("linkedin" in p) out.linkedin = p.linkedin || null;
  return out;
}

/** Turn a Supabase / Postgres error into a sentence for the user. */
function fail(e: { message?: string } | null | undefined, fallback = "Something went wrong. Try again."): { ok: false; error: string } {
  const msg = e?.message || fallback;
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return { ok: false, error: "No connection. Check your internet and try again." };
  if (/one_team_per_competition/.test(msg)) return { ok: false, error: "You're already in a team for this competition. One team per competition." };
  if (/requests_one_pending/.test(msg)) return { ok: false, error: "There is already a pending invite or request for this person and team." };
  if (/row-level security|permission denied/i.test(msg)) return { ok: false, error: "You don't have permission to do that." };
  if (/violates check constraint/i.test(msg)) return { ok: false, error: "Some details are not valid. Check the form and try again." };
  return { ok: false, error: msg };
}

const siteUrl = () => (typeof window === "undefined" ? "" : window.location.origin);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const configured = supabaseConfigured;
  const [db, setDb] = useState<DB>(EMPTY);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(!configured);
  const [now, setNow] = useState(() => Date.now());
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userRef = useRef<AuthUser | null>(null);
  const loadSeq = useRef(0);
  const writeQueue = useRef<Promise<unknown>>(Promise.resolve());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  /** Load everything this user can see. Later calls win over slower earlier ones. */
  const load = useCallback(async () => {
    if (!configured) return;
    const sb = supabase();
    const seq = ++loadSeq.current;
    const user = userRef.current;
    if (!user) {
      const { data } = await sb.from("competitions").select("*");
      if (seq !== loadSeq.current) return;
      setDb({ ...EMPTY, competitions: (data ?? []).map(toCompetition) });
      return;
    }
    const [profiles, contacts, portfolio, competitions, teams, members, kicks, requests, notices, saved] = await Promise.all([
      sb.from("profiles").select("*"),
      sb.from("profile_contacts").select("*"),
      sb.from("portfolio_items").select("*").order("created_at"),
      sb.from("competitions").select("*"),
      sb.from("teams").select("*"),
      sb.from("team_members").select("*"),
      sb.from("team_kicks").select("*"),
      sb.from("requests").select("*"),
      sb.from("notices").select("*"),
      sb.from("saved").select("competition_id"),
    ]);
    if (seq !== loadSeq.current) return;
    const firstError = [profiles, contacts, portfolio, competitions, teams, members, kicks, requests, notices, saved].find((r) => r.error)?.error;
    if (firstError) {
      console.error("Supabase load failed:", firstError);
      showToast(fail(firstError, "Could not load data.").error);
      return;
    }
    const contactMap = new Map((contacts.data ?? []).map((c) => [c.profile_id as string, c]));
    const kickRows = kicks.data ?? [];
    setDb({
      me: (profiles.data ?? []).some((p) => p.id === user.id) ? user.id : null,
      profiles: (profiles.data ?? []).map((p) => toProfile(p, contactMap, portfolio.data ?? [], user)),
      competitions: (competitions.data ?? []).map(toCompetition),
      requests: (teams.data ?? []).map((t) => toTeam(t, kickRows)),
      members: (members.data ?? []).map(toMember),
      invitations: (requests.data ?? []).map(toInvitation),
      notices: (notices.data ?? []).map(toNotice),
      saved: (saved.data ?? []).map((s) => s.competition_id as string),
    });
  }, [configured, showToast]);

  // Session: restore on start, follow sign-in / sign-out in this and other tabs.
  useEffect(() => {
    if (!configured) return;
    const sb = supabase();
    let alive = true;
    const setUser = (u: User | null | undefined) => {
      const next = u ? { id: u.id, email: u.email } : null;
      userRef.current = next;
      setAuthUser(next);
    };
    sb.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setUser(data.session?.user);
      await load();
      if (alive) setReady(true);
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;
      const changed = (session?.user?.id ?? null) !== (userRef.current?.id ?? null);
      setUser(session?.user);
      if (changed || event === "USER_UPDATED") void load();
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [configured, load]);

  // Realtime: reload when invites, notices, teams or competitions change. RLS
  // filters the events, so each user only hears about rows they can read.
  useEffect(() => {
    if (!configured || !authUser) return;
    const sb = supabase();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void load(), 250);
    };
    let channel = sb.channel(`radar-lomba-${authUser.id}`);
    for (const table of ["requests", "notices", "teams", "team_members", "competitions"]) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, schedule);
    }
    channel.subscribe();
    const onFocus = () => document.visibilityState === "visible" && schedule();
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onFocus);
      void sb.removeChannel(channel);
    };
  }, [configured, authUser, load]);

  // Clock for countdowns and deadline checks.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const me = useMemo(() => db.profiles.find((p) => p.id === db.me) ?? null, [db]);

  /** Run a write, then reload. Any thrown or returned error becomes a Result. */
  const act = useCallback(
    async (fn: () => Promise<Result | void>): Promise<Result> => {
      try {
        const r = (await fn()) ?? { ok: true };
        await load();
        return r;
      } catch (e) {
        await load().catch(() => {});
        return fail(e as { message?: string });
      }
    },
    [load],
  );

  const rpc = useCallback(async (name: string, args: Record<string, unknown>) => {
    const { data, error } = await supabase().rpc(name, args);
    if (error) throw error;
    return data;
  }, []);

  // ---- auth ----

  const signUp = useCallback(
    async (email: string, password: string, p: NewProfile): Promise<Result & { needsConfirm?: boolean }> => {
      const { data, error } = await supabase().auth.signUp({
        email,
        password,
        // The on_auth_user_created trigger turns this into the profile and contacts rows.
        options: { data: { ...p }, emailRedirectTo: `${siteUrl()}/` },
      });
      if (error) {
        if (/already registered/i.test(error.message)) return { ok: false, error: "An account with this email already exists. Sign in instead." };
        return fail(error);
      }
      // With email confirmation on, an existing email comes back as a user without identities.
      if (data.user && !data.user.identities?.length) return { ok: false, error: "An account with this email already exists. Sign in instead." };
      if (!data.session) return { ok: true, needsConfirm: true };
      userRef.current = { id: data.session.user.id, email: data.session.user.email };
      setAuthUser(userRef.current);
      await load();
      return { ok: true };
    },
    [load],
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<Result & { admin?: boolean }> => {
      const { data, error } = await supabase().auth.signInWithPassword({ email, password });
      if (error) {
        if (/invalid login credentials/i.test(error.message)) return { ok: false, error: "Wrong email or password." };
        if (/email not confirmed/i.test(error.message)) return { ok: false, error: "Confirm your email first. Check your inbox for the link." };
        return fail(error);
      }
      userRef.current = { id: data.user.id, email: data.user.email };
      setAuthUser(userRef.current);
      await load();
      const { data: prof } = await supabase().from("profiles").select("role").eq("id", data.user.id).maybeSingle();
      return { ok: true, admin: prof?.role === "admin" };
    },
    [load],
  );

  const signOut = useCallback(async () => {
    await supabase().auth.signOut();
    userRef.current = null;
    setAuthUser(null);
    await load();
  }, [load]);

  const requestPasswordReset = useCallback(async (email: string): Promise<Result> => {
    const { error } = await supabase().auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/reset-password` });
    return error ? fail(error) : { ok: true };
  }, []);

  const setNewPassword = useCallback(async (password: string): Promise<Result> => {
    const { error } = await supabase().auth.updateUser({ password });
    return error ? fail(error) : { ok: true };
  }, []);

  // ---- profile and account ----

  /** For a signed-in user without a profile yet (for example, created in the dashboard). */
  const createProfile = useCallback(
    (p: NewProfile) =>
      act(async () => {
        const uid = userRef.current?.id;
        if (!uid) return { ok: false, error: "Sign in first." };
        const sb = supabase();
        const { error } = await sb.from("profiles").insert({ id: uid, ...profileColumns(p) });
        if (error) throw error;
        const { error: e2 } = await sb.from("profile_contacts").upsert({ profile_id: uid, ...contactColumns(p) });
        if (e2) throw e2;
      }),
    [act],
  );

  /** Saves right away in the UI, then writes in order (the hours slider sends many updates). */
  const updateProfile = useCallback(
    (p: Partial<NewProfile>): Promise<Result> => {
      const uid = userRef.current?.id;
      if (!uid) return Promise.resolve({ ok: false, error: "Sign in first." });
      setDb((d) => ({ ...d, profiles: d.profiles.map((x) => (x.id === uid ? { ...x, ...p } : x)) }));
      const run = async (): Promise<Result> => {
        const sb = supabase();
        const cols = profileColumns(p);
        if (Object.keys(cols).length) {
          const { error } = await sb.from("profiles").update(cols).eq("id", uid);
          if (error) {
            await load();
            return fail(error);
          }
        }
        const contacts = contactColumns(p);
        if (Object.keys(contacts).length) {
          const { error } = await sb.from("profile_contacts").upsert({ profile_id: uid, ...contacts });
          if (error) {
            await load();
            return fail(error);
          }
        }
        return { ok: true };
      };
      const next = writeQueue.current.then(run, run);
      writeQueue.current = next;
      return next;
    },
    [load],
  );

  const updateAccount = useCallback(
    async (c: AccountChanges): Promise<Result & { emailPending?: boolean }> => {
      const user = userRef.current;
      if (!user?.email) return { ok: false, error: "Sign in first." };
      const sb = supabase();
      // Confirm the current password before changing anything.
      const { error: authErr } = await sb.auth.signInWithPassword({ email: user.email, password: c.current });
      if (authErr) return { ok: false, error: "Current password is wrong." };
      const contacts = contactColumns(c);
      if (Object.keys(contacts).length) {
        const { error } = await sb.from("profile_contacts").upsert({ profile_id: user.id, ...contacts });
        if (error) return fail(error);
      }
      if (c.password) {
        const { error } = await sb.auth.updateUser({ password: c.password });
        if (error) return fail(error);
      }
      let emailPending = false;
      if (c.email && c.email !== user.email) {
        const { error } = await sb.auth.updateUser({ email: c.email }, { emailRedirectTo: `${siteUrl()}/profile` });
        if (error) return fail(error);
        emailPending = true;
      }
      await load();
      return { ok: true, emailPending };
    },
    [load],
  );

  const deleteAccount = useCallback(async (): Promise<Result> => {
    try {
      await rpc("delete_my_account", {});
    } catch (e) {
      return fail(e as { message?: string });
    }
    await supabase().auth.signOut({ scope: "local" });
    userRef.current = null;
    setAuthUser(null);
    await load();
    return { ok: true };
  }, [rpc, load]);

  // ---- teams, invites and join requests ----

  const createRequest = useCallback(
    (r: NewRequest) =>
      act(async () => {
        const id = await rpc("create_team", {
          p_competition_id: r.competition_id,
          p_title: r.title,
          p_icon_id: r.icon_id,
          p_my_roles: r.my_roles,
          p_needed_roles: r.needed_roles,
          p_min_hours: r.min_hours_per_week,
          p_goal: r.goal,
          p_description: r.description,
          p_group_link: r.group_link,
          p_questions: r.questions,
        });
        return { ok: true, id: id as string };
      }),
    [act, rpc],
  );

  const sendInvite = useCallback(
    (requestId: string, toId: string, roles: string[], message: string) =>
      act(async () => {
        await rpc("send_invite", { p_team: requestId, p_to: toId, p_roles: roles, p_message: message });
      }),
    [act, rpc],
  );

  const sendJoin = useCallback(
    (requestId: string, roles: string[], message: string, answers: string[] = []) =>
      act(async () => {
        await rpc("send_join", { p_team: requestId, p_roles: roles, p_message: message, p_answers: answers });
      }),
    [act, rpc],
  );

  const respond = useCallback(
    (invitationId: string, accept: boolean, answers: string[] = []) =>
      act(async () => {
        const res = (await rpc("respond_request", { p_id: invitationId, p_accept: accept, p_answers: answers })) as { ok: boolean; team_id?: string; error?: string };
        return res.ok ? { ok: true, id: res.team_id } : { ok: false, error: res.error ?? "Could not join." };
      }),
    [act, rpc],
  );

  const setStatus = useCallback(
    (requestId: string, status: TeamRequest["status"]) =>
      act(async () => {
        const { error } = await supabase().from("teams").update({ status }).eq("id", requestId);
        if (error) throw error;
      }),
    [act],
  );

  const updateRequest = useCallback(
    (requestId: string, patch: RequestPatch) =>
      act(async () => {
        const { error } = await supabase()
          .from("teams")
          .update({ ...patch, ...(patch.questions !== undefined ? { questions: patch.questions ?? [] } : {}) })
          .eq("id", requestId);
        if (error) throw error;
      }),
    [act],
  );

  const leaveTeam = useCallback((requestId: string) => act(async () => void (await rpc("leave_team", { p_team: requestId }))), [act, rpc]);

  const kickMember = useCallback(
    (requestId: string, profileId: string) => act(async () => void (await rpc("kick_member", { p_team: requestId, p_profile: profileId }))),
    [act, rpc],
  );

  const dismissInvitation = useCallback((invitationId: string) => act(async () => void (await rpc("dismiss_request", { p_id: invitationId }))), [act, rpc]);

  const dismissNotice = useCallback(
    (noticeId: string) =>
      act(async () => {
        const { error } = await supabase().from("notices").delete().eq("id", noticeId);
        if (error) throw error;
      }),
    [act],
  );

  const clearNotices = useCallback(
    () =>
      act(async () => {
        const uid = userRef.current?.id;
        if (!uid) return;
        const { error } = await supabase().from("notices").delete().eq("to_id", uid);
        if (error) throw error;
      }),
    [act],
  );

  // ---- competitions ----

  /** Upload a newly picked poster (data URL) to Storage and return its public URL. */
  const uploadPoster = useCallback(async (poster: string | undefined): Promise<string | null> => {
    if (!poster) return null;
    if (!poster.startsWith("data:")) return poster;
    const uid = userRef.current?.id;
    if (!uid) throw new Error("Sign in first.");
    const blob = await (await fetch(poster)).blob();
    const ext = (blob.type.split("/")[1] ?? "png").replace("jpeg", "jpg");
    const path = `${uid}/${crypto.randomUUID()}.${ext}`;
    const bucket = supabase().storage.from("posters");
    const { error } = await bucket.upload(path, blob, { contentType: blob.type, upsert: false });
    if (error) throw new Error(/mime|type/i.test(error.message) ? "Use a PNG, JPG, WebP or GIF poster." : error.message);
    return bucket.getPublicUrl(path).data.publicUrl;
  }, []);

  /** Best effort: remove an old poster file the user uploaded. */
  const removePosterFile = useCallback(async (url: string | undefined) => {
    const marker = "/storage/v1/object/public/posters/";
    if (!url || !url.includes(marker)) return;
    await supabase()
      .storage.from("posters")
      .remove([url.split(marker)[1]])
      .catch(() => {});
  }, []);

  const addCompetition = useCallback(
    (c: NewCompetition) =>
      act(async () => {
        const invalid = competitionError(c);
        if (invalid) return { ok: false, error: invalid };
        const poster = await uploadPoster(c.poster);
        const { data, error } = await supabase()
          .from("competitions")
          .insert({ ...c, name: c.name.trim(), link: c.link.trim(), poster, added_by: userRef.current?.id })
          .select("id")
          .single();
        if (error) throw error;
        return { ok: true, id: data.id as string };
      }),
    [act, uploadPoster],
  );

  const updateCompetition = useCallback(
    (id: string, c: NewCompetition) =>
      act(async () => {
        const invalid = competitionError(c);
        if (invalid) return { ok: false, error: invalid };
        const old = db.competitions.find((x) => x.id === id);
        const poster = await uploadPoster(c.poster);
        const { data, error } = await supabase()
          .from("competitions")
          .update({ ...c, name: c.name.trim(), link: c.link.trim(), poster })
          .eq("id", id)
          .select("id");
        if (error) throw error;
        if (!data?.length) return { ok: false, error: "Only the person who added it can edit." };
        if (old?.poster && old.poster !== poster) await removePosterFile(old.poster);
        return { ok: true, id };
      }),
    [act, db.competitions, uploadPoster, removePosterFile],
  );

  const removeCompetition = useCallback(
    (id: string) =>
      act(async () => {
        const old = db.competitions.find((x) => x.id === id);
        const { data, error } = await supabase().from("competitions").delete().eq("id", id).select("id");
        if (error) throw error;
        if (!data?.length) return { ok: false, error: "You can only delete a competition you added that has no teams yet." };
        await removePosterFile(old?.poster);
      }),
    [act, db.competitions, removePosterFile],
  );

  const setHidden = useCallback(
    (id: string, hidden: boolean) =>
      act(async () => {
        const { error } = await supabase().from("competitions").update({ hidden }).eq("id", id);
        if (error) throw error;
      }),
    [act],
  );

  // ---- portfolio and saved ----

  const addPortfolio = useCallback(
    (item: Omit<PortfolioItem, "id">) =>
      act(async () => {
        const { error } = await supabase().from("portfolio_items").insert({ ...item, profile_id: userRef.current?.id });
        if (error) throw error;
      }),
    [act],
  );

  const removePortfolio = useCallback(
    (id: string) =>
      act(async () => {
        const { error } = await supabase().from("portfolio_items").delete().eq("id", id);
        if (error) throw error;
      }),
    [act],
  );

  const toggleSaved = useCallback(
    async (competitionId: string): Promise<Result> => {
      const uid = userRef.current?.id;
      if (!uid) return { ok: false, error: "Sign in first." };
      const wasSaved = db.saved.includes(competitionId);
      // Flip right away; the write follows.
      setDb((d) => ({ ...d, saved: wasSaved ? d.saved.filter((x) => x !== competitionId) : [...d.saved, competitionId] }));
      const sb = supabase();
      const { error } = wasSaved
        ? await sb.from("saved").delete().eq("profile_id", uid).eq("competition_id", competitionId)
        : await sb.from("saved").upsert({ profile_id: uid, competition_id: competitionId });
      if (error) {
        await load();
        return fail(error);
      }
      return { ok: true };
    },
    [db.saved, load],
  );

  const value: Store = {
    configured,
    ready,
    db,
    me,
    authUser,
    now,
    toast,
    showToast,
    refresh: load,
    signUp,
    signIn,
    signOut,
    requestPasswordReset,
    setNewPassword,
    createProfile,
    updateProfile,
    updateAccount,
    deleteAccount,
    createRequest,
    sendInvite,
    sendJoin,
    respond,
    setStatus,
    updateRequest,
    leaveTeam,
    kickMember,
    addCompetition,
    updateCompetition,
    removeCompetition,
    setHidden,
    addPortfolio,
    removePortfolio,
    toggleSaved,
    dismissNotice,
    clearNotices,
    dismissInvitation,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function competitionError(c: NewCompetition): string | null {
  if (c.name.trim().length < 3) return "Add the competition name.";
  if (!/^https?:\/\//.test(c.link.trim())) return "Add the official link (starting with https://).";
  if (!c.registration_deadline) return "Pick the registration deadline.";
  if (c.min_team_size < 1 || c.max_team_size < c.min_team_size) return "Team size is not valid.";
  return null;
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

/** Invitations shown in the inbox. Server timestamps are real, so nothing is held back. */
export function visibleInvitations(db: DB) {
  return db.invitations;
}
