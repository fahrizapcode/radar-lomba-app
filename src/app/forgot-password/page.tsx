"use client";

import Link from "next/link";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { BackButton, Field, FormAlert, PrimaryArrowButton, inputCls, useFormError, useSubmitState } from "@/components/ui";
import { IconCheck } from "@/components/Icons";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const { requestPasswordReset } = useStore();
  const { error, nonce, setError, clear, invalid } = useFormError();
  const sending = useSubmitState();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter the email you signed up with.", "email");
    clear();
    if (await sending.run(() => requestPasswordReset(email.trim()), setError)) setSent(true);
  }

  return (
    <main className="min-h-dvh px-5 pt-7 pb-8 flex flex-col gap-6">
      <BackButton href="/login" />
      {!sent ? (
        <form onSubmit={submit} noValidate onInput={clear} className="flex flex-col gap-4 flex-1">
          <div className="flex flex-col gap-1.5">
            <h1 className="m-0 text-[28px] font-extrabold">Forgot password?</h1>
            <p className="m-0 text-[15px] text-muted leading-normal">Enter your email and we&apos;ll send a link to set a new password.</p>
          </div>
          <Field label="Email">
            <input type="email" name="email" aria-invalid={invalid("email")} autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@student.uinsgd.ac.id" className={inputCls} />
          </Field>
          <FormAlert message={error} nonce={nonce} />
          <div className="mt-auto">
            <PrimaryArrowButton type="submit" state={sending.state} doneLabel="Sent">
              Send reset link
            </PrimaryArrowButton>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-4 flex-1 items-center text-center pt-10">
          <span className="w-20 h-20 rounded-[28px] bg-lime flex items-center justify-center">
            <IconCheck size={36} color="#1E1E1E" />
          </span>
          <h1 className="m-0 text-[26px] font-extrabold">Reset link sent</h1>
          <p className="m-0 text-[15px] text-muted leading-normal">If {email} has an account, a link is on its way. Open it on this device to set a new password.</p>
          <Link href="/login" className="mt-auto w-full h-14 rounded-[18px] bg-ink text-white no-underline flex items-center justify-center font-bold">
            Back to sign in
          </Link>
        </div>
      )}
    </main>
  );
}
