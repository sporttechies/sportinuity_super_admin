"use client";

import { FormEvent, useState } from "react";
import { ownerApi } from "@/lib/api";
import { ErrorNote, Notice, errMsg, inputCls, primaryBtn } from "@/components/modal";
import { AuthCard } from "@/components/auth-card";

export default function ForgotPasswordPage() {
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await ownerApi.forgot(String(f.get("email") || "").trim());
      setSent("If there's an account for that email, we've sent a link to reset the password. It works for 1 hour.");
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Reset your password" subtitle="Enter your email and we'll send you a link." back>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold">Email<input name="email" type="email" required autoComplete="email" className={inputCls} /></label>
        <ErrorNote message={error} />
        <Notice message={sent} />
        <button disabled={busy} className={`${primaryBtn} w-full`}>{busy ? "Sending…" : "Send reset link"}</button>
      </form>
    </AuthCard>
  );
}
