"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { daysLeft, isPast, useStore } from "@/lib/store";
import { BackButton, ConfirmModal, Gone, RewardTags } from "@/components/ui";
import { CategoryTile } from "@/components/CategoryTile";
import { IconExternal, IconPencil, IconTrash } from "@/components/Icons";

/** Admin view of one competition: details, teams, and edit / hide / delete. */
export default function AdminCompetition() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { db, now, removeCompetition, setHidden, showToast } = useStore();
  const [confirmDel, setConfirmDel] = useState(false);
  const c = db.competitions.find((x) => x.id === id);
  if (!c) return <Gone title="This competition is gone" body="It was deleted." href="/admin" label="Back to competitions" />;

  const teams = db.requests.filter((r) => r.competition_id === c.id);
  const author = c.student_added ? db.profiles.find((p) => p.id === c.added_by) : null;
  const left = daysLeft(c.registration_deadline, now);
  const size = c.min_team_size === c.max_team_size ? `${c.max_team_size}` : `${c.min_team_size}–${c.max_team_size}`;

  return (
    <main className="min-h-dvh px-5 pt-7 pb-10 flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <BackButton href="/admin" />
        <span className="text-sm text-muted">{c.student_added ? "Added by a student" : "Official competition"}</span>
      </div>

      <section className="bg-card rounded-[22px] p-4 flex flex-col gap-3">
        <div className="flex items-start gap-3">
          {c.poster ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.poster} alt="" className="w-14 h-14 rounded-[16px] object-cover shrink-0" />
          ) : (
            <CategoryTile category={c.category} />
          )}
          <div className="flex-1 min-w-0 flex flex-col gap-0.5">
            <span className="text-xs text-muted">
              {c.category}
              {c.subcategory ? ` · ${c.subcategory}` : ""}
            </span>
            <h1 className="m-0 text-[20px] font-bold leading-tight">{c.name}</h1>
            <span className="text-[13px] text-muted">by {c.organizer || "Not stated"}</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-[13px]">
          <Fact label="Deadline" value={isPast(c.registration_deadline, now) ? "Closed" : `${left} d left`} />
          <Fact label="Team size" value={size} />
          <Fact label="Teams" value={`${teams.length}`} />
        </div>
        {c.rewards[0] && <RewardTags rewards={c.rewards} max={3} />}
        {c.requirements && <p className="m-0 text-sm leading-normal">{c.requirements}</p>}
        {author && <span className="text-xs text-muted">Added by {author.full_name}</span>}
        {c.hidden && <span className="self-start text-[11px] font-semibold rounded-md px-1.5 py-0.5 bg-sand">Hidden from students</span>}
        <a href={c.link} target="_blank" rel="noreferrer" className="self-start h-9 px-3.5 rounded-xl bg-paper text-ink no-underline flex items-center gap-1.5 text-[13px] font-semibold">
          <IconExternal size={14} /> Official site
        </a>
      </section>

      {teams.length > 0 && (
        <section className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">Teams for this competition</span>
          <div className="bg-card rounded-[20px] px-3.5 py-1 flex flex-col">
            {teams.map((r, i) => {
              const n = db.members.filter((m) => m.request_id === r.id).length;
              return (
                <div key={r.id} className={`flex items-center justify-between py-2.5 text-sm ${i ? "border-t border-sand" : ""}`}>
                  <span className="font-semibold truncate">{r.title}</span>
                  <span className="text-xs text-muted shrink-0">
                    {n}/{c.max_team_size} · {r.status}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="flex flex-col gap-2 mt-2">
        <Link href={`/admin/${c.id}/edit`} className="h-12 rounded-2xl bg-ink text-white no-underline flex items-center justify-center gap-2 font-semibold text-sm">
          <IconPencil size={16} /> Edit competition
        </Link>
        <button
          type="button"
          onClick={async () => {
            const res = await setHidden(c.id, !c.hidden);
            showToast(!res.ok ? res.error : c.hidden ? "Visible to students again" : "Hidden from students");
          }}
          className="h-12 rounded-2xl bg-card font-semibold text-sm"
        >
          {c.hidden ? "Show to students" : "Hide from students"}
        </button>
        <button type="button" onClick={() => setConfirmDel(true)} className="h-12 rounded-2xl border-[1.5px] border-danger text-danger font-semibold text-sm flex items-center justify-center gap-2">
          <IconTrash size={16} /> Delete competition
        </button>
      </div>

      {confirmDel && (
        <ConfirmModal
          danger
          title="Delete this competition?"
          body={teams.length ? `${teams.length} team${teams.length === 1 ? "" : "s"} for it will be deleted too, and their members lose them from My teams. This can't be undone.` : "Students won't see it any more. This can't be undone."}
          confirmLabel="Delete"
          onCancel={() => setConfirmDel(false)}
          onConfirm={async () => {
            const res = await removeCompetition(c.id);
            if (!res.ok) {
              setConfirmDel(false);
              return showToast(res.error);
            }
            showToast("Competition deleted");
            router.replace("/admin");
          }}
        />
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
