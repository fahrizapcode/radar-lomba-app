"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { BackButton, Field, FormAlert, PasswordInput, PrimaryArrowButton, inputCls, useFormError, useSubmitState } from "@/components/ui";

export default function Login() {
  const { signIn, showToast } = useStore();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const { error, nonce, setError, clear, invalid } = useFormError();
  const sending = useSubmitState();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return setError("Enter your email.", "email");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("That email doesn't look right.", "email");
    if (password.length < 6) return setError("Password needs at least 6 characters.", "password");
    clear();
    let admin = false;
    const ok = await sending.run(async () => {
      const res = await signIn(email.trim(), password);
      if (res.ok) admin = !!res.admin;
      return res;
    }, setError);
    if (!ok) return;
    showToast("Signed in");
    router.push(admin ? "/admin" : "/competitions");
  }

  return (
    <main className="min-h-dvh px-5 pt-7 pb-8 flex flex-col gap-6">
      <BackButton href="/" />
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-[28px] font-extrabold">Welcome back</h1>
        <p className="m-0 text-[15px] text-muted">Sign in with your campus email.</p>
      </div>
      <form onSubmit={submit} noValidate onInput={clear} className="flex flex-col gap-4 flex-1">
        <Field label="Email">
          <input type="email" name="email" maxLength={80} aria-invalid={invalid("email")} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@student.uinsgd.ac.id" className={inputCls} />
        </Field>
        <Field label="Password">
          <PasswordInput name="password" invalid={!!invalid("password")} value={password} onChange={setPassword} />
        </Field>
        <FormAlert message={error} nonce={nonce} />
        <div className="mt-auto flex flex-col gap-3">
          <Link href="/forgot-password" className="text-center text-sm underline">Forgot password?</Link>
          <PrimaryArrowButton type="submit" state={sending.state} doneLabel="Signed in">
            Sign in
          </PrimaryArrowButton>
          <Link href="/onboarding" className="text-center text-sm underline">
            New here? Create my profile
          </Link>
        </div>
      </form>
    </main>
  );
}
