"use client";

import { useParams, useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { BackButton, Gone } from "@/components/ui";
import { CompetitionForm } from "@/components/CompetitionForm";

export default function AdminEdit() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { db, updateCompetition, showToast } = useStore();
  const c = db.competitions.find((x) => x.id === id);
  if (!c) return <Gone title="This competition is gone" body="It was deleted." href="/admin" label="Back to competitions" />;
  return (
    <main className="min-h-dvh px-5 pt-7 pb-10 flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <BackButton href={`/admin/${c.id}`} />
        <h1 className="m-0 text-[22px] font-bold">Edit competition</h1>
      </div>
      <CompetitionForm
        initial={c}
        submitLabel="Save changes"
        onSubmit={async (v) => {
          const r = await updateCompetition(c.id, v);
          if (!r.ok) return r.error;
          showToast("Competition updated");
          router.replace(`/admin/${c.id}`);
          return null;
        }}
      />
    </main>
  );
}
