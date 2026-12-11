"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { isPast, useStore } from "@/lib/store";
import { freeHours } from "@/lib/matching";
import { GOAL_OPTIONS, GROUP_LINK_RE, MAX, type Goal } from "@/lib/types";
import { RolePicker } from "@/components/RolePicker";
import { QuestionsEditor, cleanQuestions } from "@/components/TeamQuestions";
import { BackButton, Field, Gone, PrimaryArrowButton, inputCls, teamIconSrc, FormAlert, useFormError, textareaCls } from "@/components/ui";
import { IconBack, IconCheck } from "@/components/Icons";

export default function NewTeam() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { db, me, createRequest, showToast } = useStore();
  const c = db.competitions.find((x) => x.id === id);

  const [title, setTitle] = useState("");
  const [icon, setIcon] = useState(4);
  const [myRoles, setMyRoles] = useState<string[]>(me?.skills ?? []);
  const [needed, setNeeded] = useState<string[]>([]);
  const [minHours, setMinHours] = useState(8);
  const [goal, setGoal] = useState<Goal>(me?.commitment_goal ?? "finalist");
  const [desc, setDesc] = useState("");
  const [groupLink, setGroupLink] = useState("");
  const [questions, setQuestions] = useState<string[]>([]);
  const [step, setStep] = useState<2 | 3>(2);
  const { error, nonce, setError, clear, invalid } = useFormError();

  if (!c || !me) return null;
  if (isPast(c.registration_deadline)) return <Gone title="This competition has closed" body="Registration is over, so it is no longer listed." href="/competitions" label="Back to competitions" />;
  const free = freeHours(db, me.id);

  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  // Step 2 holds what matching uses, so it must be valid before the optional step.
  function basicsError() {
    if (title.trim().length < 3) return setError("Give your team a name.", "title"), true;
    if (!myRoles.length) return setError("Pick the role you cover."), true;
    if (!needed.length) return setError("Pick at least one role you need."), true;
    if (minHours > free) return setError(`You only have ${free} h/week free. Lower the minimum or free up time first.`), true;
    return false;
  }

  function next() {
    if (basicsError()) return;
    clear();
    setStep(3);
    window.scrollTo({ top: 0 });
  }

  async function submit(skipExtras = false) {
    if (basicsError()) return setStep(2);
    const link = skipExtras ? "" : groupLink.trim();
    if (link && !GROUP_LINK_RE.test(link)) return setError("Paste a WhatsApp, Telegram or Discord invite link (https://chat.whatsapp.com/..., https://t.me/..., https://discord.gg/...).", "group");
    const res = await createRequest({
      competition_id: c!.id,
      title: title.trim().startsWith("Team") ? title.trim() : `Team ${title.trim()}`,
      icon_id: icon,
      my_roles: myRoles,
      needed_roles: needed,
      min_hours_per_week: minHours,
      goal,
      description: skipExtras ? "" : desc.trim(),
      group_link: link,
      questions: skipExtras ? [] : cleanQuestions(questions),
    });
    if (!res.ok) return setError(res.error);
    showToast("Team posted. Here are people who fit.");
    router.replace(`/teams/${res.ok ? res.id : ""}/candidates`);
  }

  return (
    <main className="min-h-dvh px-5 pt-7 pb-8 flex flex-col gap-5" onInput={clear}>
      <div className="flex items-center gap-3">
        {step === 2 ? (
          <BackButton href={`/competitions/${c.id}`} />
        ) : (
          <button type="button" aria-label="Back" onClick={() => setStep(2)} className="w-11 h-11 rounded-[14px] bg-card flex items-center justify-center shrink-0">
            <IconBack />
          </button>
        )}
        <div className="flex flex-col">
          <span className="text-xs text-muted">Create a team · Step {step} of 3</span>
          <h1 className="m-0 text-[22px] font-bold">{step === 2 ? "Your team" : "Extras (optional)"}</h1>
        </div>
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= step ? "bg-ink" : "bg-sand"}`} />
        ))}
      </div>
      <span className="text-[13px] text-muted -mt-2">
        For <span className="text-ink font-semibold">{c.name}</span>
        {step === 2 && (
          <>
            {" · "}
            <Link href="/teams/new" className="text-ink underline">
              Change
            </Link>
          </>
        )}
      </span>

      {step === 2 && (
        <>
          <Field label="Team name">
            <input name="title" aria-invalid={invalid("title")} value={title} maxLength={MAX.teamName} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Ombak" className={inputCls} />
          </Field>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">Team image</span>
            <div className="grid grid-cols-5 gap-2.5">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
                const on = n === icon;
                return (
                  <button key={n} type="button" aria-label={`Team image ${n}${on ? ", selected" : ""}`} aria-pressed={on} onClick={() => setIcon(n)} className={`relative aspect-square rounded-[18px] p-[3px] ${on ? "bg-lime" : ""}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={teamIconSrc(n)} alt="" className="w-full h-full block rounded-[15px] border-2 border-ink box-border" />
                    {on && (
                      <span className="absolute right-0 bottom-0 w-5 h-5 rounded-[7px] bg-ink flex items-center justify-center">
                        <IconCheck size={12} color="#CEEC68" strokeWidth={3.5} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">
              You cover <span className="font-medium text-muted">(from your profile)</span>
            </span>
            <div className="flex flex-wrap gap-2">
              {me.skills.map((s) => (
                <span key={s} className="h-[38px] px-3.5 rounded-xl text-[13px] flex items-center bg-ink text-lime font-bold">
                  {s}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">
              Roles you need <span className="font-medium text-muted">(one person can cover several)</span>
            </span>
            <div className="flex flex-col gap-3">
              <RolePicker value={needed} onToggle={(s) => toggle(needed, setNeeded, s)} hide={(s) => myRoles.includes(s)} />
            </div>
          </div>

          <div className="bg-card rounded-[20px] p-4 flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] font-semibold">Minimum hours per week</span>
              <span className="text-2xl font-bold">{minHours} h</span>
            </div>
            <input type="range" min={2} max={20} value={minHours} onChange={(e) => setMinHours(Number(e.target.value))} className="w-full accent-[#1E1E1E]" aria-label="Minimum hours per week" />
            <span className="text-xs text-muted">Each member, you included, commits at least this much. You have {free} h/week free.</span>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">Team goal</span>
            <div className="grid grid-cols-3 gap-2">
              {GOAL_OPTIONS.map((g) => (
                <button key={g.value} type="button" aria-pressed={goal === g.value} onClick={() => setGoal(g.value)} className={`rounded-2xl px-2 py-3 text-[13px] font-semibold leading-tight ${goal === g.value ? "bg-ink text-lime" : "bg-card"}`}>
                  {g.title}
                </button>
              ))}
            </div>
          </div>
          <FormAlert message={error} nonce={nonce} />
          <PrimaryArrowButton onClick={next}>Next</PrimaryArrowButton>
        </>
      )}

      {step === 3 && (
        <>
          <p className="m-0 text-sm text-muted leading-normal">All of this is optional and you can change it later in Edit team. Skip it if you want to find people now.</p>
          <Field label="What are you building?">
            <textarea value={desc} maxLength={MAX.teamDesc} onChange={(e) => setDesc(e.target.value)} placeholder="One or two lines about your idea." className={textareaCls} />
          </Field>

          <QuestionsEditor value={questions} onChange={setQuestions} />

          <Field label="Team group link (optional)" hint="WhatsApp, Telegram or Discord. You can skip this and add it later in Edit team. Only members see it.">
            <input name="group" aria-invalid={invalid("group")} value={groupLink} maxLength={MAX.link} onChange={(e) => setGroupLink(e.target.value)} placeholder="https://chat.whatsapp.com/... or t.me/... or discord.gg/..." inputMode="url" className={inputCls} />
          </Field>
          <FormAlert message={error} nonce={nonce} />
          <div className="flex flex-col gap-2">
            <PrimaryArrowButton onClick={() => submit()}>Create team and find people</PrimaryArrowButton>
            <button type="button" onClick={() => submit(true)} className="h-11 text-sm font-semibold underline text-ink">
              Skip, find people now
            </button>
          </div>
        </>
      )}
    </main>
  );
}
