"use client";

import { FormEvent, useState } from "react";
import { ownerApi, saveToken } from "@/lib/api";
import { ErrorNote, Notice, errMsg, inputCls, primaryBtn } from "@/components/modal";

export default function AccountPage() {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const next = String(f.get("next")), again = String(f.get("again"));
    setError("");
    setNotice("");
    if (next.length < 10) return setError("Use at least 10 characters.");
    if (next !== again) return setError("The two new passwords don't match.");
    setBusy(true);
    try {
      const r = await ownerApi.changePassword(String(f.get("current")), next);
      saveToken(r.token);
      form.reset();
      setNotice("Password changed. Your other sessions have been signed out.");
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md space-y-5">
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold">Change your password</h2>
        <label className="block text-sm font-semibold">Current password<input name="current" type="password" required autoComplete="current-password" className={inputCls} /></label>
        <label className="block text-sm font-semibold">New password<input name="next" type="password" required autoComplete="new-password" className={inputCls} /></label>
        <label className="block text-sm font-semibold">Repeat the new password<input name="again" type="password" required autoComplete="new-password" className={inputCls} /></label>
        <ErrorNote message={error} />
        <Notice message={notice} />
        <button disabled={busy} className={primaryBtn}>{busy ? "Saving…" : "Change password"}</button>
      </form>
      <p className="text-sm text-slate-500">Sessions last 4 hours and end when you close the tab.</p>
    </div>
  );
}
