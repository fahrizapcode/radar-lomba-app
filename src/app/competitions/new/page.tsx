"use client";

import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { BackButton } from "@/components/ui";
import { CompetitionForm } from "@/components/CompetitionForm";

export default function NewCompetition() {
  const router = useRouter();
  const { addCompetition, showToast } = useStore();
  return (
    <main className="min-h-dvh px-5 pt-7 pb-10 flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <BackButton href="/competitions" />
        <div className="flex flex-col">
          <span className="text-xs text-muted">Before you create a team</span>
          <h1 className="m-0 text-[22px] font-bold">Add a competition</h1>
        </div>
      </div>
      <div className="bg-lime rounded-[20px] p-4 flex flex-col gap-1.5">
        <span className="text-sm font-bold">Every team belongs to one competition</span>
        <span className="text-[13px] leading-snug">Add the competition first, then you go straight to creating your team. Only the name, official link, deadline and team size are needed.</span>
      </div>
      <p className="m-0 text-[13px] text-muted leading-normal">It is usable right away and shows as &ldquo;Added by a student&rdquo;. A campus admin can hide it if it&apos;s a duplicate or wrong.</p>
      <CompetitionForm
        submitLabel="Add and create my team"
        onSubmit={async (c) => {
          const r = await addCompetition(c);
          if (!r.ok) return r.error;
          showToast("Competition added. Now set up your team.");
          router.replace(`/competitions/${r.id}/new-team`);
          return null;
        }}
      />
    </main>
  );
}
