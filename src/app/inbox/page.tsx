"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { isPast, useStore, visibleInvitations } from "@/lib/store";
import { type Invitation } from "@/lib/types";
import { BottomNav } from "@/components/BottomNav";
import { Avatar, DemoTag, TeamIcon } from "@/components/ui";
import { IconCheck, IconChevronRight, IconClose, IconClock, IconTrash } from "@/components/Icons";

export default function InboxPage() {
  return (
    <Suspense>
      <Inbox />
    </Suspense>
  );
}

function Inbox() {
  const { db, me, now, showToast, dismissNotice, clearNotices, dismissInvitation } = useStore();
  const params = useSearchParams();
  const tab = params.get("tab") === "sent" ? "sent" : "received";
  if (!me) return null;

  // Invitations for competitions whose registration has closed are no longer shown.
  const invs = visibleInvitations(db, now).filter((i) => {
    const r = db.requests.find((x) => x.id === i.request_id);
    const c = r && db.competitions.find((x) => x.id === r.competition_id);
    return !c || !isPast(c.registration_deadline, now);
  });
  const received = invs.filter((i) => i.to_id === me.id && i.status === "pending").sort((a, b) => b.created_at - a.created_at);
  const sent = invs.filter((i) => i.from_id === me.id && !i.dismissed_by?.includes(me.id)).sort((a, b) => b.created_at - a.created_at);
  const earlier = db.notices.filter((n) => n.to_id === me.id).sort((a, b) => b.created_at - a.created_at);

  const team = (id: string) => db.requests.find((r) => r.id === id);
  const person = (id: string) => db.profiles.find((p) => p.id === id);
  const comp = (id: string) => db.competitions.find((c) => c.id === id);

  const isEmpty = tab === "received" ? received.length === 0 && earlier.length === 0 : sent.length === 0;

  return (
    <main className="min-h-dvh px-5 pt-7 pb-32 flex flex-col gap-4">
      <h1 className="m-0 text-[28px] font-bold">Inbox</h1>

      <div role="tablist" className="h-12 rounded-2xl bg-sand p-1 flex gap-1">
        <Link role="tab" aria-selected={tab === "received"} href="/inbox" replace className={`flex-1 rounded-xl flex items-center justify-center text-sm no-underline text-ink ${tab === "received" ? "bg-card font-semibold" : ""}`}>
          Received · {received.length}
        </Link>
        <Link role="tab" aria-selected={tab === "sent"} href="/inbox?tab=sent" replace className={`flex-1 rounded-xl flex items-center justify-center text-sm no-underline text-ink ${tab === "sent" ? "bg-card font-semibold" : ""}`}>
          Sent · {sent.length}
        </Link>
      </div>

      {isEmpty && (
        <div className="flex-1 flex flex-col items-center justify-center gap-3.5 text-center px-3 pt-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/illustrations/empty-inbox.svg" alt="An empty inbox tray" className="w-60 h-auto" />
          <h2 className="m-0 text-[22px] font-bold">{tab === "received" ? "No invitations yet" : "Nothing sent yet"}</h2>
          <p className="m-0 text-[15px] leading-normal text-muted">Open a competition and ask to join a team, or post your own request to start inviting people.</p>
          <Link href="/competitions" className="mt-1.5 h-[52px] px-6 rounded-2xl bg-lime text-ink no-underline flex items-center font-bold text-[15px]">
            Browse competitions
          </Link>
        </div>
      )}

      {tab === "received" &&
        received.map((inv) => {
          const r = team(inv.request_id);
          const from = person(inv.from_id);
          const c = r && comp(r.competition_id);
          if (!r || !from || !c) return null;
          return (
            <Link key={inv.id} href={`/inbox/${inv.id}`} className="animate-rise bg-card rounded-[22px] p-4 flex gap-3 items-start no-underline text-ink hover:bg-white/80 active:scale-[0.99] transition">
              {inv.type === "invite" ? <TeamIcon id={r.icon_id} size={44} radius={14} alt={r.title} /> : <Avatar id={from.avatar_id} alt={from.full_name} />}
              <div className="flex-1 flex flex-col gap-1 min-w-0">
                <span className="text-sm leading-snug">
                  <span className={`text-[11px] rounded-md px-1.5 py-0.5 mr-1.5 align-[1px] whitespace-nowrap ${inv.type === "invite" ? "bg-lime" : "bg-sand"}`}>{inv.type === "invite" ? "Invite" : "Join request"}</span>
                  {inv.type === "invite" ? (
                    <>
                      <b>{r.title}</b> {from.is_demo && <DemoTag />} invited you as <b>{inv.roles.join(", ")}</b> for {c.name}
                    </>
                  ) : (
                    <>
                      <b>{from.full_name}</b> {from.is_demo && <DemoTag />} wants to join <b>{r.title}</b> as {inv.roles.join(", ")}
                    </>
                  )}
                </span>
              </div>
              <IconChevronRight size={18} className="text-muted shrink-0 self-center" />
            </Link>
          );
        })}

      {tab === "received" && earlier.length > 0 && (
        <>
          <div className="flex items-center justify-between mt-1">
            <span className="text-xs text-muted">Earlier</span>
            <button
              type="button"
              onClick={() => {
                clearNotices();
                showToast("Notifications cleared");
              }}
              className="text-xs underline text-ink"
            >
              Clear all
            </button>
          </div>
          {earlier.map((n) => {
            const exists = !!team(n.request_id);
            const good = n.kind === "accepted" || n.kind === "full";
            return (
              // One-way notice: not a link. Actions only through its buttons.
              <div key={n.id} className="animate-rise bg-card rounded-[18px] pl-3.5 pr-2 py-3 flex items-start gap-3">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${good ? "bg-lime" : "bg-sand"}`}>{good ? <IconCheck size={18} strokeWidth={2.2} /> : <IconClose size={16} />}</div>
                <div className="flex-1 flex flex-col gap-1.5 min-w-0 pt-0.5">
                  <span className="text-[13px] leading-snug">{n.text}</span>
                  {exists && n.kind !== "kicked" ? (
                    <Link href={`/teams/${n.request_id}`} className="self-start h-8 px-3 rounded-lg bg-paper text-ink no-underline flex items-center text-xs font-semibold">
                      Open team
                    </Link>
                  ) : !exists ? (
                    <span className="self-start text-[11px] text-muted bg-paper rounded-md px-1.5 py-0.5">Team deleted</span>
                  ) : null}
                </div>
                <DismissButton onClick={() => dismissNotice(n.id)} />
              </div>
            );
          })}
        </>
      )}

      {tab === "sent" &&
        sent.map((inv) => {
          const r = team(inv.request_id);
          const to = person(inv.to_id);
          const done = inv.status !== "pending";
          return (
            <div key={inv.id} className="animate-rise bg-card rounded-[20px] p-3.5 pr-2 flex items-center gap-3">
              {r ? (
                inv.type === "invite" && to ? <Avatar id={to.avatar_id} alt={to.full_name} /> : <TeamIcon id={r.icon_id} size={44} radius={14} alt={r.title} />
              ) : (
                <div className="w-11 h-11 rounded-[14px] bg-sand flex items-center justify-center shrink-0">
                  <IconClose size={18} />
                </div>
              )}
              <Link href={r ? `/inbox/${inv.id}` : "#"} aria-disabled={!r} className={`flex-1 flex flex-col gap-0.5 min-w-0 no-underline text-ink ${r ? "" : "pointer-events-none"}`}>
                <span className="text-sm leading-snug">
                  {!r ? (
                    <span className="text-muted">This team was deleted</span>
                  ) : inv.type === "invite" ? (
                    <>
                      Invited <b>{to?.full_name ?? "someone"}</b> to {r.title}
                    </>
                  ) : (
                    <>
                      Asked to join <b>{r.title}</b>
                    </>
                  )}
                </span>
                <span className="text-xs text-muted">as {inv.roles.join(", ")}</span>
              </Link>
              <StatusPill status={inv.status} />
              {done && <DismissButton onClick={() => dismissInvitation(inv.id)} />}
            </div>
          );
        })}

      <BottomNav />
    </main>
  );
}

function DismissButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" aria-label="Delete from inbox" onClick={onClick} className="w-9 h-9 rounded-xl flex items-center justify-center text-muted hover:text-danger hover:bg-danger-soft shrink-0">
      <IconTrash size={16} />
    </button>
  );
}

function StatusPill({ status }: { status: Invitation["status"] }) {
  if (status === "pending")
    return (
      <span className="text-[11px] bg-sand rounded-md px-1.5 py-1 flex items-center gap-1">
        <IconClock size={12} /> Waiting
      </span>
    );
  if (status === "accepted") return <span className="text-[11px] bg-lime rounded-md px-1.5 py-1">Accepted</span>;
  return <span className="text-[11px] bg-paper text-muted rounded-md px-1.5 py-1">Declined</span>;
}
