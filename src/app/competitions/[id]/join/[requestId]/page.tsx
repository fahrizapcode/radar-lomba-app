"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { isPast, useStore } from "@/lib/store";
import { freeHours } from "@/lib/matching";
import { Gone, TeamIcon, TogglePill, FormAlert, useFormError } from "@/components/ui";
import { IconClose, IconInfo, IconSend } from "@/components/Icons";
import { AnswersForm } from "@/components/TeamQuestions";

export default function JoinRequest() {
  const { id, requestId } = useParams<{ id: string; requestId: string }>();
  const router = useRouter();
  const { db, me, sendJoin, showToast } = useStore();
  const c = db.competitions.find((x) => x.id === id);
  const r = db.requests.find((x) => x.id === requestId);

  const initialRoles = r && me ? r.needed_roles.filter((x) => me.skills.includes(x)) : [];
  const [roles, setRoles] = useState<string[]>(initialRoles.length ? initialRoles : r ? [r.needed_roles[0]] : []);
  const [answers, setAnswers] = useState<string[]>([]);
  const { error, nonce, setError, clear } = useFormError();

  if (!me) return null;
  if (!c || !r) return <Gone title="This team no longer exists" body="Everyone left the team, so it was deleted." href="/competitions" label="Browse competitions" />;
  if (isPast(c.registration_deadline)) return <Gone title="This competition has closed" body="Registration is over, so it is no longer listed." href="/competitions" label="Back to competitions" />;

  const free = freeHours(db, me.id);
  const toggle = (role: string) => setRoles((cur) => (cur.includes(role) ? cur.filter((x) => x !== role) : [...cur, role]));

  async function submit() {
    setError("");
    const res = await sendJoin(r!.id, roles, "", answers);
    if (!res.ok) return setError(res.error);
    showToast(`Request sent to ${r!.title}`);
    router.push("/inbox?tab=sent");
  }

  return (
    <main className="min-h-dvh bg-ink relative" onInput={clear}>
      <div className="px-5 pt-7 h-[150px] flex flex-col gap-1 text-white opacity-50">
        <span className="text-xs">
          {c.category} · {c.subcategory}
        </span>
        <span className="text-2xl font-bold">{c.name}</span>
      </div>

      <div className="min-h-[calc(100dvh-150px)] bg-paper rounded-t-[32px] px-5 pt-3 pb-7 flex flex-col gap-4">
        <span className="self-center w-11 h-[5px] rounded-sm bg-sand" />

        <div className="flex items-center gap-3">
          <TeamIcon id={r.icon_id} size={44} radius={14} alt={r.title} />
          <div className="flex-1 flex flex-col min-w-0">
            <h1 className="m-0 text-xl font-bold">Join {r.title}</h1>
            <span className="text-xs text-muted">
              Needs {r.needed_roles.join(", ")} · min {r.min_hours_per_week} h/week
            </span>
          </div>
          <Link href={`/competitions/${c.id}`} aria-label="Close" className="w-11 h-11 rounded-[14px] bg-card flex items-center justify-center shrink-0">
            <IconClose size={18} />
          </Link>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">
            Join as <span className="font-medium text-muted">(pick one or more)</span>
          </span>
          <div className="flex gap-2 flex-wrap">
            {r.needed_roles.map((role) => (
              <TogglePill key={role} on={roles.includes(role)} onClick={() => toggle(role)}>
                {role}
              </TogglePill>
            ))}
          </div>
        </div>

        <AnswersForm questions={r.questions ?? []} value={answers} onChange={setAnswers} />

        <div className="bg-card rounded-2xl px-3.5 py-3 flex gap-2.5 items-start">
          <IconInfo size={18} className="shrink-0 mt-px" />
          <span className="text-[13px] leading-[1.45] text-muted">
            The team owner also sees your skills, hours per week and goal. You have {free} h/week free right now. Your contact stays hidden until they accept.
          </span>
        </div>

        <FormAlert message={error} nonce={nonce} />

        <button type="button" onClick={submit} className="mt-auto h-14 rounded-[18px] bg-lime flex items-center justify-center gap-2 font-bold text-base text-ink">
          <IconSend size={18} color="#1E1E1E" />
          Send request
        </button>
      </div>
    </main>
  );
}
