"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { isPast, useStore } from "@/lib/store";
import { IconPlus, IconSearch } from "@/components/Icons";
import { CompetitionCard } from "@/components/CompetitionCard";

export default function ManageCompetitions() {
  const router = useRouter();
  const { db, me, now, signOut } = useStore();
  const [tab, setTab] = useState<"official" | "students">("official");
  const [q, setQ] = useState("");
  if (!me) return null;

  const inTab = (t: "official" | "students") => db.competitions.filter((c) => (t === "students") === !!c.student_added);
  const count = (t: "official" | "students") => inTab(t).length;
  const list = inTab(tab)
    .filter((c) => !q.trim() || `${c.name} ${c.organizer} ${c.subcategory}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.registration_deadline.localeCompare(b.registration_deadline));
  const teamCount = (id: string) => db.requests.filter((r) => r.competition_id === id && r.status === "open").length;

  return (
    <main className="min-h-dvh px-5 pt-7 pb-32 flex flex-col gap-5">
      <div className="flex items-center justify-between">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/radar-lomba-logo.png" alt="Radar Lomba" className="h-[34px] w-auto" />
        <button
          type="button"
          onClick={async () => {
            await signOut();
            router.push("/");
          }}
          className="h-11 px-4 rounded-[14px] bg-card text-sm font-semibold"
        >
          Sign out
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-sm text-muted">Admin</span>
        <h1 className="m-0 text-[28px] leading-[1.15] font-bold">Manage competitions</h1>
        <p className="m-0 text-sm text-muted leading-normal">Tap a competition to view, edit, hide or delete it. Tap + to add an official one.</p>
      </div>
      <label className="h-12 rounded-2xl bg-sand flex items-center gap-2.5 px-3.5">
        <IconSearch size={18} color="#686961" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search competitions" aria-label="Search competitions" className="border-none bg-transparent text-[15px] text-ink outline-none w-full" />
      </label>
      <div className="flex gap-2">
        {(["official", "students"] as const).map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`h-9 px-3.5 rounded-[10px] text-[13px] ${tab === t ? "bg-lime" : "bg-card"}`}>
            {t === "official" ? "Official" : "Added by students"} <span className="text-muted">{count(t)}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2.5">
        {list.length === 0 && <div className="bg-card rounded-[20px] p-5 text-center text-sm text-muted">Nothing here yet.</div>}
        {list.map((c) => {
          const teams = teamCount(c.id);
          const dup = db.competitions.some((o) => o.id !== c.id && o.name.trim().toLowerCase() === c.name.trim().toLowerCase());
          const closed = isPast(c.registration_deadline, now);
          const flags = [c.hidden && "Hidden from students", dup && "Possible duplicate"].filter(Boolean) as string[];
          return (
            <CompetitionCard
              key={c.id}
              c={c}
              now={now}
              open={teams}
              href={`/admin/${c.id}`}
              dim={c.hidden || closed}
              extra={
                flags.length > 0 && (
                  <div className="flex gap-1.5 flex-wrap">
                    {flags.map((f) => (
                      <span key={f} className={`text-[11px] font-semibold rounded-md px-1.5 py-0.5 ${f === "Possible duplicate" ? "bg-danger-soft text-danger" : "bg-sand"}`}>
                        {f}
                      </span>
                    ))}
                  </div>
                )
              }
            />
          );
        })}
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none">
        <div className="mx-auto max-w-[430px] px-5 pb-[max(24px,env(safe-area-inset-bottom))] flex justify-end">
          <Link href="/admin/new" aria-label="Add a competition" className="pointer-events-auto w-16 h-16 rounded-[22px] bg-lime text-ink flex items-center justify-center shadow-[0_8px_24px_rgba(30,30,30,0.18)]">
            <IconPlus size={28} strokeWidth={2.4} />
          </Link>
        </div>
      </div>
    </main>
  );
}
