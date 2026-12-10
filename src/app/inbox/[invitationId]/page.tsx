"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { AnswersForm, AnswersList } from "@/components/TeamQuestions";
import { daysLeft, useStore } from "@/lib/store";
import { explain, freeHours } from "@/lib/matching";
import { GOAL_OPTIONS, type Invitation } from "@/lib/types";
import { Avatar, BackButton, CheckRow, Chip, DemoTag, Gone, TeamIcon } from "@/components/ui";
import { IconClock } from "@/components/Icons";

export default function InvitationDetail() {
  const { invitationId } = useParams<{ invitationId: string }>();
  const router = useRouter();
  const { db, me, now, respond, showToast, dismissInvitation } = useStore();
  const [answers, setAnswers] = useState<string[]>([]);

  const inv = db.invitations.find((i) => i.id === invitationId);
  if (!me) return null;
  if (!inv || (inv.to_id !== me.id && inv.from_id !== me.id))
    return <Gone title="This invitation is gone" body="It was answered, removed, or the team no longer exists." href="/inbox" label="Back to Inbox" />;

  const r = db.requests.find((x) => x.id === inv.request_id);
  const c = r && db.competitions.find((x) => x.id === r.competition_id);
  if (!r || !c) return <Gone title="This team was deleted" body="Everyone left, so the team no longer exists." href="/inbox" label="Back to Inbox" />;

  const received = inv.to_id === me.id;
  const backHref = received ? "/inbox" : "/inbox?tab=sent";
  const person = (id: string) => db.profiles.find((p) => p.id === id);
  // The person the viewer is deciding about (join request) or the student invited (sent invite).
  const student = person(inv.type === "join" ? inv.from_id : inv.to_id);
  const owner = person(r.owner_id);
  const members = db.members.filter((m) => m.request_id === r.id);
  const questions = r.questions ?? [];
  const pending = inv.status === "pending";
  const needsAnswers = received && pending && inv.type === "invite" && questions.length > 0;
  // Owner reviewing a join request: one profile section, then the answers.
  const ownerReview = received && inv.type === "join";
  const days = daysLeft(c.registration_deadline, now);

  function answer(accept: boolean) {
    const max = c!.max_team_size ?? 4;
    const willBeFull = members.length + 1 >= max;
    const res = respond(inv!.id, accept, answers);
    if (!res.ok) return showToast(res.error);
    if (!accept) {
      showToast("Declined");
      return router.push("/inbox");
    }
    if (willBeFull) return router.push(`/teams/${r!.id}/ready`);
    if (inv!.type === "invite") {
      showToast(`You joined ${r!.title}`);
      router.push(`/teams/${r!.id}`);
    } else {
      showToast(`${student?.full_name} joined ${r!.title}`);
      router.push("/inbox");
    }
  }

  const heading = received ? (inv.type === "invite" ? `${r.title} invited you` : `${student?.full_name ?? "Someone"} wants to join ${r.title}`) : inv.type === "invite" ? `You invited ${student?.full_name ?? "someone"}` : `You asked to join ${r.title}`;

  return (
    <main className={`min-h-dvh px-5 pt-7 flex flex-col gap-4 ${received && pending ? "pb-32" : "pb-8"}`}>
      <div className="flex items-center gap-3">
        <BackButton href={backHref} />
        <div className="flex-1 flex flex-col min-w-0">
          <span className={`text-[11px] rounded-md px-1.5 py-0.5 self-start ${inv.type === "invite" ? "bg-lime" : "bg-sand"}`}>{inv.type === "invite" ? "Invite" : "Join request"}</span>
          <h1 className="m-0 text-[22px] font-bold leading-tight">{heading}</h1>
        </div>
      </div>

      {!received || !pending ? <StatusBanner inv={inv} /> : null}

      {/* The person: shown when the viewer decides about someone, or tracks who they invited. */}
      {student && (received ? inv.type === "join" : inv.type === "invite") && (
        <section className="bg-card rounded-[22px] p-4 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <Avatar id={student.avatar_id} size={52} radius={16} alt={student.full_name} />
            <div className="flex-1 flex flex-col min-w-0">
              <span className="text-base font-bold">
                {student.full_name} {student.is_demo && <DemoTag />}
              </span>
              <span className="text-[13px] text-muted">
                {student.major} · {student.entry_year}
              </span>
            </div>
          </div>
          {student.bio && <p className="m-0 text-sm leading-normal">{student.bio}</p>}
          <div className="flex flex-wrap gap-1.5">
            {student.skills.map((s) => (
              <Chip key={s} tone={r.needed_roles.includes(s) ? "lime" : "sand"}>
                {s}
              </Chip>
            ))}
          </div>
          {r.owner_id === me.id && (
            <div className="flex flex-col gap-2 pt-1">
              <span className="text-[13px] font-semibold">Why they fit your team</span>
              {explain(db, r, student).reasons.map((x) => (
                <CheckRow key={x.text} ok={x.ok} text={x.text} />
              ))}
            </div>
          )}
          <Link href={`/users/${student.id}`} className="self-start h-9 px-3.5 rounded-xl bg-paper text-ink no-underline flex items-center text-[13px] font-semibold">
            View full profile
          </Link>
          {ownerReview && questions.length > 0 && (
            <div className="flex flex-col gap-2 pt-1 border-t border-sand mt-1">
              <span className="text-[13px] font-semibold pt-3">Their answers</span>
              {inv.answers?.length ? <AnswersList questions={questions} answers={inv.answers} /> : <span className="text-sm text-muted">No answers.</span>}
            </div>
          )}
        </section>
      )}

      {/* The team. */}
      {!ownerReview && (
        <section className="bg-card rounded-[22px] p-4 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <TeamIcon id={r.icon_id} size={52} radius={16} alt={r.title} />
            <div className="flex-1 flex flex-col min-w-0">
              <span className="text-base font-bold">{r.title}</span>
              <span className="text-[13px] text-muted">
                {c.name} · {days > 0 ? `${days} d left to register` : "closes today"}
              </span>
            </div>
          </div>
          {r.description && <p className="m-0 text-sm leading-normal">{r.description}</p>}
          <div className="grid grid-cols-2 gap-2 text-[13px]">
            <Fact label={inv.type === "invite" ? "Invited as" : "Joining as"} value={inv.roles.join(", ")} />
            <Fact label="Goal" value={GOAL_OPTIONS.find((g) => g.value === r.goal)?.title ?? r.goal} />
            <Fact label="Minimum time" value={`${r.min_hours_per_week} h/week`} />
            <Fact label="Team size" value={`${members.length} of ${c.max_team_size ?? 4}`} />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">Members</span>
            {members.map((m) => {
              const p = person(m.profile_id);
              if (!p) return null;
              return (
                <div key={m.profile_id} className="flex items-center gap-2.5">
                  <Avatar id={p.avatar_id} size={32} radius={10} alt={p.full_name} />
                  <span className="text-sm flex-1 min-w-0 truncate">
                    {p.full_name}
                    {p.id === r.owner_id && <span className="text-muted"> · owner</span>}
                  </span>
                  <span className="text-xs text-muted">{m.roles.join(", ")}</span>
                </div>
              );
            })}
          </div>
          {received && inv.type === "invite" && me && (
            <span className="text-xs text-muted">You have {freeHours(db, me.id)} h/week free. Contact details stay hidden until you accept.</span>
          )}
          <Link href={`/competitions/${c.id}`} className="self-start h-9 px-3.5 rounded-xl bg-paper text-ink no-underline flex items-center text-[13px] font-semibold">
            View competition
          </Link>
        </section>
      )}

      {inv.message && !ownerReview && (
        <section className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold">Message{received ? ` from ${person(inv.from_id)?.full_name ?? "them"}` : ""}</span>
          <p className="m-0 bg-card rounded-2xl p-3.5 text-sm leading-normal">&ldquo;{inv.message}&rdquo;</p>
        </section>
      )}

      {questions.length > 0 && !ownerReview && (
        <section className="flex flex-col gap-1.5">
          {!needsAnswers && <span className="text-[13px] font-semibold">The team asks</span>}
          {needsAnswers ? (
            <>
              <AnswersForm questions={questions} value={answers} onChange={setAnswers} />
              <span className="text-xs text-muted">Answer to accept. Your answers go to {owner?.full_name ?? "the team owner"}.</span>
            </>
          ) : inv.answers?.length ? (
            <div className="bg-card rounded-2xl">
              <AnswersList questions={questions} answers={inv.answers} />
            </div>
          ) : (
            <span className="text-sm text-muted">Not answered yet.</span>
          )}
        </section>
      )}

      {received && pending && (
        <div className="fixed bottom-0 inset-x-0 mx-auto max-w-[430px] px-5 pb-6 pt-3 bg-paper flex gap-2 z-10">
          <button type="button" onClick={() => answer(false)} className="flex-1 h-[52px] rounded-2xl border-[1.5px] border-sand bg-card font-semibold text-[15px]">
            Decline
          </button>
          <button type="button" onClick={() => answer(true)} className="flex-1 h-[52px] rounded-2xl bg-ink text-white font-semibold text-[15px]">
            {inv.type === "invite" ? "Accept and join" : "Accept"}
          </button>
        </div>
      )}

      {!received && !pending && (
        <button
          type="button"
          onClick={() => {
            dismissInvitation(inv.id);
            router.push(backHref);
          }}
          className="self-center text-[13px] underline text-muted"
        >
          Delete from inbox
        </button>
      )}
    </main>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-paper rounded-xl px-3 py-2 flex flex-col">
      <span className="text-[11px] text-muted">{label}</span>
      <span className="font-semibold leading-snug">{value}</span>
    </div>
  );
}

function StatusBanner({ inv }: { inv: Invitation }) {
  if (inv.status === "pending")
    return (
      <div className="bg-sand rounded-2xl px-3.5 py-3 flex items-center gap-2 text-sm">
        <IconClock size={16} /> Waiting for an answer. You will see it here and in Inbox.
      </div>
    );
  if (inv.status === "accepted") return <div className="bg-lime rounded-2xl px-3.5 py-3 text-sm font-semibold">Accepted. The team is in My teams.</div>;
  return <div className="bg-card text-muted rounded-2xl px-3.5 py-3 text-sm">Declined.</div>;
}
