import Link from "next/link";
import { daysLeft } from "@/lib/store";
import type { Competition } from "@/lib/types";
import { CATEGORY_THEME, CategoryTile } from "./CategoryTile";
import { RewardTags, StudentLabel } from "./ui";

/**
 * The competition card used on Home, Pick competition and Saved, so the list looks the same everywhere.
 * `note` replaces the tag row (e.g. "You're already in Team X"); `extra` goes under it (admin status);
 * `trailing` sits at the right edge, outside the link.
 */
export function CompetitionCard({ c, now, href, open = 0, note, extra, trailing, dim }: { c: Competition; now: number; href: string; open?: number; note?: React.ReactNode; extra?: React.ReactNode; trailing?: React.ReactNode; dim?: boolean }) {
  const t = CATEGORY_THEME[c.category] ?? CATEGORY_THEME.Others;
  const left = daysLeft(c.registration_deadline, now);
  const size = c.min_team_size === c.max_team_size ? c.max_team_size : `${c.min_team_size}–${c.max_team_size}`;
  return (
    <div className={`rounded-[20px] flex items-center ${t.card} ${dim ? "opacity-60" : ""}`}>
      <Link href={href} className="flex-1 min-w-0 no-underline text-ink rounded-[20px] p-3.5 flex gap-3">
        {/* Left column: category (or poster) with the deadline under it, so the text gets the full width. */}
        <div className="flex flex-col items-center gap-1.5 shrink-0">
          {c.poster ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.poster} alt="" className="w-11 h-11 rounded-[14px] object-cover" />
          ) : (
            <CategoryTile category={c.category} />
          )}
          <span className={`text-[11px] font-semibold rounded-md px-1.5 py-0.5 whitespace-nowrap ${t.tag}`}>{left < 0 ? "Closed" : `${left} d left`}</span>
        </div>
        <div className="flex-1 flex flex-col gap-1.5 min-w-0">
          <div className="flex items-start gap-2">
            <span className="flex-1 min-w-0 font-semibold text-[15px] leading-snug line-clamp-2">{c.name}</span>
            <span className={`shrink-0 mt-px text-[11px] font-medium rounded-md px-1.5 py-0.5 whitespace-nowrap ${t.tag}`}>{t.short ?? c.category}</span>
          </div>
          {note ?? (
            <div className="flex gap-1.5 flex-wrap items-center">
              <span className={`rounded-[10px] px-2.5 py-1 text-xs ${t.tag}`}>Team {size}</span>
              {open > 0 && (
                <span className={`rounded-[10px] px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1.5 ${t.tag}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${t.dark ? "bg-lime" : "bg-lime-dark"}`} />
                  {open} team{open === 1 ? "" : "s"} looking
                </span>
              )}
              {c.student_added && <StudentLabel />}
              {c.rewards[0] && <RewardTags rewards={c.rewards} max={1} tone={t.dark ? "lime" : "ink"} />}
            </div>
          )}
          {extra}
        </div>
      </Link>
      {trailing && <div className="pr-2 shrink-0">{trailing}</div>}
    </div>
  );
}
