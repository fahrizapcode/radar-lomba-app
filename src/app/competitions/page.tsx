"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { daysLeft, isPast, useStore } from "@/lib/store";
import { CATEGORIES } from "@/lib/types";
import { CompetitionCard } from "@/components/CompetitionCard";
import { BottomNav } from "@/components/BottomNav";
import { IconBookmark, IconPlus, IconSearch } from "@/components/Icons";
import { RewardTags, SectionTitle, StudentLabel } from "@/components/ui";

export default function Competitions() {
  const { db, me, now } = useStore();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("All");


  const list = useMemo(() => {
    return db.competitions
      .filter((c) => !c.hidden)
      .filter((c) => !isPast(c.registration_deadline, now)) // hide past deadlines
      .filter((c) => cat === "All" || c.category === cat)
      .filter((c) => !q.trim() || `${c.name} ${c.organizer} ${c.subcategory}`.toLowerCase().includes(q.trim().toLowerCase()))
      .map((c) => ({ c, open: db.requests.filter((r) => r.competition_id === c.id && r.status === "open").length }))
      .sort((a, b) => a.c.registration_deadline.localeCompare(b.c.registration_deadline));
  }, [db, cat, q, now]);

  const [first, ...rest] = list;

  return (
    <main className="px-5 pt-7 pb-32 flex flex-col gap-[18px]">
      <div className="flex items-center justify-between">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/radar-lomba-logo.png" alt="Radar Lomba" className="h-[34px] w-auto" />
        <Link href="/saved" aria-label="Saved competitions" className="w-11 h-11 rounded-[14px] bg-card flex items-center justify-center">
          <IconBookmark />
        </Link>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-sm text-muted">Hi, {me?.full_name.split(" ")[0]}</span>
        <h1 className="m-0 text-[28px] leading-[1.15] font-bold">
          Find a competition.
          <br />
          Build the right team.
        </h1>
      </div>

      <div className="flex gap-2.5">
        <label className="flex-1 h-12 rounded-2xl bg-sand flex items-center gap-2.5 px-3.5">
          <IconSearch size={18} color="#686961" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search competitions" aria-label="Search competitions" className="border-none bg-transparent text-[15px] text-ink outline-none w-full" />
        </label>

      </div>

      {/* Categories scroll sideways instead of wrapping; empty ones are hidden. */}
      <div className="relative -mx-5">
        <div className="flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {["All", ...CATEGORIES.filter((k) => db.competitions.some((c) => c.category === k))].map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={`h-9 px-3.5 rounded-[10px] text-[13px] shrink-0 whitespace-nowrap ${cat === c ? "bg-lime" : "bg-card"}`}>
              {c}
            </button>
          ))}
        </div>
        {/* Fade on the right edge hints that the row scrolls. */}
        <div aria-hidden className="pointer-events-none absolute right-0 top-0 h-full w-10 bg-gradient-to-l from-paper" />
      </div>

      <SectionTitle title="Closing soon" aside="Nearest deadline first" />

      {!first && (
        <div className="bg-card rounded-[22px] p-6 text-center flex flex-col gap-1">
          <span className="font-semibold">No competitions match</span>
          <span className="text-sm text-muted">Try another keyword or category, or add it yourself.</span>
          <Link href="/competitions/new" className="mt-3 self-center h-11 px-5 rounded-2xl bg-ink text-white no-underline flex items-center gap-2 font-semibold text-sm">
            <IconPlus size={16} strokeWidth={2.2} /> Add a competition
          </Link>
        </div>
      )}

      {first && (
        <Link href={`/competitions/${first.c.id}`} className="no-underline text-ink bg-lime rounded-3xl p-[18px] flex flex-col gap-3.5">
          {first.c.poster && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={first.c.poster} alt={`${first.c.name} poster`} className="w-full aspect-[16/9] object-cover rounded-2xl border-2 border-ink" />
          )}
          <div className="flex justify-between items-start gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs">
                {first.c.category} · {first.c.subcategory}
              </span>
              <span className="text-[22px] font-bold leading-tight">{first.c.name}</span>
              {!first.c.student_added && <span className="text-[13px]">by {first.c.organizer}</span>}
            </div>
            <div className="bg-ink text-lime rounded-[14px] px-2.5 py-2 text-center flex flex-col shrink-0">
              <span className="text-[22px] font-bold leading-none">{daysLeft(first.c.registration_deadline, now)}</span>
              <span className="text-[11px]">days left</span>
            </div>
          </div>
          <div className="flex gap-1.5 flex-wrap items-center">
            <span className="bg-card rounded-[10px] px-2.5 py-1 text-xs">
              Team {first.c.min_team_size === first.c.max_team_size ? first.c.max_team_size : `${first.c.min_team_size}–${first.c.max_team_size}`}
            </span>
            {first.open > 0 && (
              <span className="bg-card rounded-[10px] px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-lime-dark" />
                {first.open} team{first.open === 1 ? "" : "s"} looking
              </span>
            )}
            {first.c.student_added && <StudentLabel />}
            {first.c.rewards[0] && <RewardTags rewards={first.c.rewards} max={1} />}
          </div>
        </Link>
      )}

      <div className="flex flex-col gap-2.5">
        {rest.map(({ c, open }) => (
          <CompetitionCard key={c.id} c={c} now={now} open={open} href={`/competitions/${c.id}`} />
        ))}
      </div>
      {first && <Link href="/competitions/new" className="no-underline text-ink border-[1.5px] border-dashed border-olive box-border rounded-[20px] h-[52px] flex items-center justify-center gap-2 font-semibold text-sm">
        <IconPlus size={18} strokeWidth={2.2} />
        Not listed? Add a competition
      </Link>}
      <BottomNav />
    </main>
  );
}
