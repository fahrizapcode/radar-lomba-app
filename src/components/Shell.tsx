"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { IconCheck } from "./Icons";

const PUBLIC = ["/", "/onboarding", "/login", "/forgot-password", "/reset-password"];

/** Phone-width column, onboarding guard and toast. */
export function Shell({ children }: { children: React.ReactNode }) {
  const { configured, ready, me, authUser, toast } = useStore();
  const path = usePathname();
  const router = useRouter();
  const isPublic = PUBLIC.includes(path);

  const isAdmin = me?.role === "admin";

  // Keep the last message so the toast can slide out instead of vanishing.
  const [lastToast, setLastToast] = useState(toast);
  useEffect(() => {
    if (toast) setLastToast(toast);
  }, [toast]);

  // Signed in, but the profile isn't created yet: finish onboarding first.
  const needsProfile = ready && !!authUser && !me && path !== "/onboarding" && path !== "/reset-password";

  useEffect(() => {
    if (!configured || !ready) return;
    if (needsProfile) return router.replace("/onboarding");
    if (!me && !isPublic) router.replace("/");
    // Admins only manage competitions. Students can't open the admin page.
    if (isAdmin && !path.startsWith("/admin") && path !== "/reset-password") router.replace("/admin");
    if (me && !isAdmin && path.startsWith("/admin")) router.replace("/competitions");
  }, [configured, ready, me, needsProfile, isPublic, isAdmin, path, router]);

  return (
    <div className="mx-auto max-w-[430px] min-h-dvh bg-paper relative overflow-x-hidden md:shadow-[0_0_0_1px_rgba(30,30,30,0.06)]">
      {!configured ? (
        <SetupNeeded />
      ) : !ready || needsProfile || (!me && !isPublic) || (isAdmin && !path.startsWith("/admin") && path !== "/reset-password") || (me && !isAdmin && path.startsWith("/admin")) ? (
        <div className="min-h-dvh flex items-center justify-center" aria-busy="true">
          <span className="w-10 h-10 rounded-full border-4 border-sand border-t-ink animate-spin" />
        </div>
      ) : (
        children
      )}
      <div aria-live="polite" className="fixed left-0 right-0 top-0 z-50 pointer-events-none">
        <div className="mx-auto max-w-[430px] px-5 pt-[max(16px,env(safe-area-inset-top))]">
          <div
            className={`flex items-center gap-2.5 rounded-2xl bg-ink text-white px-4 py-3 text-sm font-semibold shadow-lg transition-all duration-300 ease-out ${toast ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"}`}
          >
            <span className="w-5 h-5 rounded-md bg-lime flex items-center justify-center shrink-0">
              <IconCheck key={toast ?? ""} size={12} color="#1E1E1E" strokeWidth={3.5} className={toast ? "animate-pop" : ""} />
            </span>
            {lastToast}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Shown when NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY are missing. */
function SetupNeeded() {
  return (
    <main className="min-h-dvh px-6 py-10 flex flex-col gap-3 justify-center">
      <h1 className="m-0 text-[24px] font-extrabold">Connect Supabase</h1>
      <p className="m-0 text-[15px] text-muted leading-normal">
        This build has no database settings yet. Copy <code>.env.example</code> to <code>.env.local</code>, fill in <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
        <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> from your Supabase project (Project Settings → API), then restart <code>npm run dev</code>. On Vercel, add the same two
        variables and redeploy.
      </p>
      <p className="m-0 text-[13px] text-muted">See &ldquo;Set up Supabase&rdquo; in the README.</p>
    </main>
  );
}
