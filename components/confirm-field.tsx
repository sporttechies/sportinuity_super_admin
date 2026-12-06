"use client";

import { inputCls } from "@/components/modal";

/** Asks the signed-in owner for their own password before a sensitive change. */
export function ConfirmField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold">
      Confirm with your own password
      <input type="password" autoComplete="current-password" value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} />
      <span className="mt-1 block text-xs font-normal text-amber-900">Owner access is the most powerful role, so changes to it need your password.</span>
    </label>
  );
}
