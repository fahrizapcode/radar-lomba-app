import type { Category } from "@/lib/types";
import { IconBriefcase, IconCode, IconDoc, IconFilm, IconGrid, IconMic, IconMoon, IconPalette, IconScale } from "./Icons";

// One look per category so the competition list is easy to scan.
const INK = "bg-ink";
const LIME = "bg-lime";
const SAND = "bg-sand";
const OUTLINE = "bg-paper border-[1.5px] border-ink box-border";
const base = { card: "bg-card text-ink", tag: "bg-paper", dark: false };
export const CATEGORY_THEME: Record<Category, { Icon: typeof IconCode; short?: string; card: string; tile: string; icon: string; tag: string; dark: boolean }> = {
  Tech: { ...base, Icon: IconCode, tile: INK, icon: "#CEEC68" },
  Business: { ...base, Icon: IconBriefcase, tile: LIME, icon: "#1E1E1E" },
  Design: { ...base, Icon: IconPalette, tile: SAND, icon: "#1E1E1E" },
  "Media & film": { ...base, short: "Media", Icon: IconFilm, tile: INK, icon: "#CEEC68" },
  "Writing & research": { ...base, short: "Writing", Icon: IconDoc, tile: OUTLINE, icon: "#1E1E1E" },
  "Debate & speaking": { ...base, short: "Debate", Icon: IconMic, tile: LIME, icon: "#1E1E1E" },
  "Islamic studies": { ...base, short: "Islamic", Icon: IconMoon, tile: SAND, icon: "#1E1E1E" },
  "Law & social": { ...base, short: "Law", Icon: IconScale, tile: OUTLINE, icon: "#1E1E1E" },
  Others: { ...base, Icon: IconGrid, tile: SAND, icon: "#1E1E1E" },
};

export function CategoryTile({ category }: { category: Category }) {
  const { Icon, tile, icon } = CATEGORY_THEME[category] ?? CATEGORY_THEME.Others;
  return (
    <span aria-hidden className={`w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 ${tile}`}>
      <Icon size={20} color={icon} />
    </span>
  );
}
