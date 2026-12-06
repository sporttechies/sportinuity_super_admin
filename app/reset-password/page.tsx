"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ownerApi } from "@/lib/api";
import { ErrorNote, errMsg, inputCls, primaryBtn } from "@/components/modal";
import { AuthCard } from "@/components/auth-card";

function Form() {
  const token = useSearchParams().get("token") || "";
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pw = String(f.get("pw")), pw2 = String(f.get("pw2"));
    if (pw.length < 10) return setError("Use at least 10 characters.");
    if (pw !== pw2) return setError("The two passwords don't match.");
    setBusy(true);
    setError("");
    try {
      await ownerApi.reset(token, pw);
      setDone(true);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  if (!token) return <AuthCard title="Link not valid" subtitle="This link is incomplete. Open it again from your email." back><span /></AuthCard>;
  if (done)
    return (
      <AuthCard title="Password saved" subtitle="You can sign in with your new password now.">
        <Link href="/login" className={`${primaryBtn} block text-center`}>Go to sign in</Link>
      </AuthCard>
    );
  return (
    <AuthCard title="Choose your password" subtitle="At least 10 characters." back>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold">New password<input name="pw" type="password" required autoComplete="new-password" className={inputCls} /></label>
        <label className="block text-sm font-semibold">Repeat it<input name="pw2" type="password" required autoComplete="new-password" className={inputCls} /></label>
        <ErrorNote message={error} />
        <button disabled={busy} className={`${primaryBtn} w-full`}>{busy ? "Saving…" : "Save password"}</button>
      </form>
    </AuthCard>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <Form />
    </Suspense>
  );
}
