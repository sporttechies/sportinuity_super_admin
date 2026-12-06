"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { ownerApi, type AccountType, type DirectoryAccount } from "@/lib/api";
import { ErrorNote, Notice, errMsg, ghostBtn } from "@/components/modal";
import { formatDateTime, timeAgo } from "@/lib/format";

const PAGE = 25;
const TYPES: { key: AccountType; label: string }[] = [
  { key: "team_admin", label: "Teams" }, { key: "vendor", label: "Sellers" }, { key: "customer", label: "Customers" }, { key: "organiser", label: "Organisers" },
];

function Directory() {
  const router = useRouter();
  const params = useSearchParams();
  const type = params.get("type") || "";
  const status = params.get("status") || "";
  const unverified = params.get("unverified") === "1";
  const q = params.get("q") || "";
  const [search, setSearch] = useState(q);
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<DirectoryAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Partial<Record<AccountType, number>>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const loadId = useRef(0);

  const setFilter = useCallback((patch: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setPage(0);
    router.replace(`/accounts${next.toString() ? `?${next}` : ""}`);
  }, [params, router]);

  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    if (search.trim() === q) return;
    const t = setTimeout(() => setFilter({ q: search.trim() }), 400);
    return () => clearTimeout(t);
  }, [search, q, setFilter]);

  const load = useCallback(() => {
    const id = ++loadId.current;
    setLoading(true);
    ownerApi.accounts({ type, status, q, unverified, limit: PAGE, offset: page * PAGE })
      .then((r) => { if (id === loadId.current) { setRows(r.data); setTotal(r.total); setCounts(r.counts); setError(""); } })
      .catch((e) => id === loadId.current && setError(errMsg(e)))
      .finally(() => id === loadId.current && setLoading(false));
  }, [type, status, q, unverified, page]);
  useEffect(() => { load(); }, [load]);

  async function act(a: DirectoryAccount, msg: string, fn: () => Promise<unknown>) {
    if (busyId) return;
    setBusyId(a.id); setError(""); setNotice("");
    try { await fn(); setNotice(msg); load(); } catch (e) { setError(errMsg(e)); } finally { setBusyId(""); }
  }

  const all = TYPES.reduce((n, t) => n + (counts[t.key] ?? 0), 0);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const pill = (active: boolean) => `shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${active ? "bg-[#007cc2] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`;

  return (
    <div className="space-y-5">
      <div className="app-scroll flex gap-2 overflow-x-auto pb-1">
        <button onClick={() => setFilter({ type: "" })} aria-pressed={type === ""} className={pill(type === "")}>All <span className="opacity-70">{all}</span></button>
        {TYPES.map((t) => <button key={t.key} onClick={() => setFilter({ type: t.key })} aria-pressed={type === t.key} className={pill(type === t.key)}>{t.label} <span className="opacity-70">{counts[t.key] ?? 0}</span></button>)}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search accounts" placeholder="Name, email, team or business"
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#007cc2] focus:ring-4 focus:ring-[#007cc2]/15" />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-4 accent-[#007cc2]" checked={unverified} onChange={(e) => setFilter({ unverified: e.target.checked ? "1" : "" })} />Unverified email only</label>
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-4 accent-[#007cc2]" checked={status === "disabled"} onChange={(e) => setFilter({ status: e.target.checked ? "disabled" : "" })} />Disabled only</label>
      </div>
      <ErrorNote message={error} />
      <Notice message={notice} />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="app-scroll overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Account</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Last sign-in</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3"><span className="block font-semibold">{a.organisation || a.name}</span><span className="text-xs text-slate-500">{a.organisation ? `${a.name} · ` : ""}{a.email}</span></td>
                  <td className="px-4 py-3">{a.typeLabel}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${a.status === "active" ? "bg-[#eaf5ee] text-[#1c673e]" : "bg-red-50 text-red-700"}`}>{a.status === "active" ? "Active" : "Disabled"}</span>
                    {!a.emailVerified && <span className="ml-1.5 rounded-full bg-[#fff4dc] px-2 py-1 text-xs font-semibold text-[#a36a00]">Unverified</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDateTime(a.createdAt)}</td>
                  <td className="px-4 py-3 text-slate-500">{a.lastLoginAt ? timeAgo(a.lastLoginAt) : "Not tracked"}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {a.status === "active" && <button disabled={!!busyId} className={ghostBtn} onClick={() => act(a, `Reset link sent to ${a.email}.`, () => ownerApi.sendAccountReset(a.id))}>Send reset link</button>}
                      <button disabled={!!busyId} className={ghostBtn} onClick={() => {
                        if (a.status === "active" && !confirm(`Disable ${a.email}? They are signed out immediately and can't sign in.`)) return;
                        act(a, a.status === "active" ? `${a.email} was disabled.` : `${a.email} was re-enabled.`, () => ownerApi.setAccountStatus(a.id, a.status === "active" ? "disabled" : "active"));
                      }}>{a.status === "active" ? "Disable" : "Enable"}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && rows.length === 0 && <p className="py-12 text-center text-sm text-slate-500">No accounts match.</p>}
        {loading && <p className="py-6 text-center text-sm text-slate-500" aria-busy="true">Loading…</p>}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-500">Page {page + 1} of {pages} · {total} accounts</span>
          <div className="flex gap-2">
            <button disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page" className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"><ChevronLeft className="size-4" /></button>
            <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} aria-label="Next page" className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"><ChevronRight className="size-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AccountsPage() {
  return <Suspense fallback={null}><Directory /></Suspense>;
}
