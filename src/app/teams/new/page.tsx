"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { isPast, useStore } from "@/lib/store";
import { teamInCompetition } from "@/lib/matching";
import { BackButton } from "@/components/ui";
import { CompetitionCard } from "@/components/CompetitionCard";
import { IconPlus, IconSearch } from "@/components/Icons";

/** Create a team from anywhere: pick the competition first, then fill in the team. */
export default function PickCompetition() {
  const { db, me, now } = useStore();
  const [q, setQ] = useState("");

  const list = useMemo(
    () =>
      db.competitions
        .filter((c) => !c.hidden && !isPast(c.registration_deadline, now))
        .filter((c) => !q.trim() || `${c.name} ${c.organizer} ${c.subcategory}`.toLowerCase().includes(q.trim().toLowerCase()))
        .sort((a, b) => a.registration_deadline.localeCompare(b.registration_deadline)),
    [db, q, now],
  );
  if (!me) return null;

  return (
    <main className="min-h-dvh px-5 pt-7 pb-10 flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <BackButton href="/competitions" />
        <div className="flex flex-col">
          <span className="text-xs text-muted">Create a team · Step 1 of 3</span>
          <h1 className="m-0 text-[22px] font-bold">Pick a competition</h1>
        </div>
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= 1 ? "bg-ink" : "bg-sand"}`} />
        ))}
      </div>
      <p className="m-0 text-[13px] text-muted leading-normal">Every team belongs to one competition. Pick it here, then set up your team.</p>

      <label className="h-12 rounded-2xl bg-sand flex items-center gap-2.5 px-3.5">
        <IconSearch size={18} color="#686961" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search competitions" aria-label="Search competitions" className="border-none bg-transparent text-[15px] text-ink outline-none w-full" />
      </label>

      <div className="flex flex-col gap-2.5">
        {list.map((c) => {
          const mine = teamInCompetition(db, me.id, c.id);
          const open = db.requests.filter((r) => r.competition_id === c.id && r.status === "open").length;
          return mine ? (
            <CompetitionCard key={c.id} c={c} now={now} href={`/teams/${mine.id}`} dim note={<span className="text-xs text-muted">You&apos;re already in {mine.title}. Open team</span>} />
          ) : (
            <CompetitionCard key={c.id} c={c} now={now} open={open} href={`/competitions/${c.id}/new-team`} />
          );
        })}
        {list.length === 0 && (
          <div className="bg-card rounded-[22px] p-6 text-center flex flex-col gap-1">
            <span className="font-semibold">Not in the list</span>
            <span className="text-sm text-muted">Add it yourself, then you go straight to creating your team.</span>
          </div>
        )}
      </div>

      <Link href="/competitions/new" className="no-underline text-ink border-[1.5px] border-dashed border-olive box-border rounded-[20px] h-[52px] flex items-center justify-center gap-2 font-semibold text-sm">
        <IconPlus size={18} strokeWidth={2.2} />
        Not listed? Add a competition
      </Link>
    </main>
  );
}
