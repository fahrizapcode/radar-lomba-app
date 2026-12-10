import { SKILL_GROUPS } from "@/lib/types";
import { TogglePill } from "./ui";

/** Role chips in short labelled groups. `hide` drops roles that don't apply here. */
export function RolePicker({ value, onToggle, hide }: { value: string[]; onToggle: (s: string) => void; hide?: (s: string) => boolean }) {
  return (
    <>
      {SKILL_GROUPS.map(({ group, skills }) => {
        const shown = skills.filter((s) => !hide?.(s));
        if (!shown.length) return null;
        return (
          <div key={group} className="flex flex-col gap-1.5">
            <span className="text-[11px] text-muted">{group}</span>
            <div className="flex flex-wrap gap-2">
              {shown.map((s) => (
                <TogglePill key={s} on={value.includes(s)} onClick={() => onToggle(s)}>
                  {s}
                </TogglePill>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}
