"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { Field, FormAlert, PasswordInput, PrimaryArrowButton, useFormError, useSubmitState } from "@/components/ui";

/** Landing page of the password reset email. Supabase signs the user in from the link first. */
export default function ResetPassword() {
  const { ready, authUser, me, setNewPassword, showToast } = useStore();
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const { error, nonce, setError, clear, invalid } = useFormError();
  const submit = useSubmitState();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 6) return setError("New password needs at least 6 characters.", "pw");
    if (pw !== pw2) return setError("New passwords don't match.", "pw2");
    clear();
    if (await submit.run(() => setNewPassword(pw), setError)) {
      showToast("Password updated");
      router.push(me?.role === "admin" ? "/admin" : "/competitions");
    }
  }

  if (ready && !authUser) {
    return (
      <main className="min-h-dvh px-5 pt-7 pb-8 flex flex-col gap-4 items-center text-center justify-center">
        <h1 className="m-0 text-[26px] font-extrabold">This link has expired</h1>
        <p className="m-0 text-[15px] text-muted leading-normal">Reset links work once and only for a short time. Ask for a new one.</p>
        <Link href="/forgot-password" className="w-full h-14 rounded-[18px] bg-ink text-white no-underline flex items-center justify-center font-bold">
          Send a new link
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-dvh px-5 pt-7 pb-8 flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-[28px] font-extrabold">Set a new password</h1>
        <p className="m-0 text-[15px] text-muted leading-normal">{authUser?.email ? `For ${authUser.email}.` : "Almost done."}</p>
      </div>
      <form onSubmit={save} noValidate onInput={clear} className="flex flex-col gap-4 flex-1">
        <Field label="New password" hint="At least 6 characters.">
          <PasswordInput name="pw" invalid={!!invalid("pw")} value={pw} onChange={setPw} autoComplete="new-password" />
        </Field>
        <Field label="Confirm new password">
          <PasswordInput name="pw2" invalid={!!invalid("pw2")} value={pw2} onChange={setPw2} autoComplete="new-password" />
        </Field>
        <FormAlert message={error} nonce={nonce} />
        <div className="mt-auto">
          <PrimaryArrowButton type="submit" state={submit.state} doneLabel="Saved">
            Save new password
          </PrimaryArrowButton>
        </div>
      </form>
    </main>
  );
}
