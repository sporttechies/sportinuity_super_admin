"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { ownerApi, type AuditEntry, type AuditFilters } from "@/lib/api";
import { ErrorNote, errMsg, ghostBtn, inputCls } from "@/components/modal";
import { formatDateTime } from "@/lib/format";

const PAGE = 50;

function AuditLog() {
  const router = useRouter();
  const params = useSearchParams();
  const f: AuditFilters = {
    q: params.get("q") || "", role: params.get("role") || "", from: params.get("from") || "", to: params.get("to") || "", security: params.get("security") === "1",
  };
  const [search, setSearch] = useState(f.q || "");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const loadId = useRef(0);

  const setFilter = useCallback((patch: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setPage(0);
    router.replace(`/audit${next.toString() ? `?${next}` : ""}`);
  }, [params, router]);

  useEffect(() => setSearch(params.get("q") || ""), [params]);
  useEffect(() => {
    if (search.trim() === (params.get("q") || "")) return;
    const t = setTimeout(() => setFilter({ q: search.trim() }), 400);
    return () => clearTimeout(t);
  }, [search, params, setFilter]);

  const key = JSON.stringify(f);
  useEffect(() => {
    const id = ++loadId.current;
    setLoading(true);
    ownerApi.audit({ ...JSON.parse(key), limit: PAGE, offset: page * PAGE })
      .then((r) => { if (id === loadId.current) { setRows(r.data); setTotal(r.total); setError(""); } })
      .catch((e) => id === loadId.current && setError(errMsg(e)))
      .finally(() => id === loadId.current && setLoading(false));
  }, [key, page]);

  async function exportCsv() {
    setExporting(true);
    setError("");
    try {
      const blob = await ownerApi.auditCsv(f);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setExporting(false);
    }
  }

  const pages = Math.max(1, Math.ceil(total / PAGE));
  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-sm text-slate-600">Every change made by staff and owners is recorded here: who, what, which record and the result. What people typed (such as passwords) is never stored.</p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search the log" placeholder="Person, action or record id"
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#007cc2] focus:ring-4 focus:ring-[#007cc2]/15" />
        </div>
        <label className="text-xs font-semibold text-slate-500">Role
          <select value={f.role} onChange={(e) => setFilter({ role: e.target.value })} className={`${inputCls} mt-1 h-10 w-40`}>
            <option value="">Everyone</option><option value="owner">Owners</option><option value="manager">Managers</option><option value="shop_manager">Shop managers</option>
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-500">From<input type="date" value={f.from} onChange={(e) => setFilter({ from: e.target.value })} className={`${inputCls} mt-1 h-10`} /></label>
        <label className="text-xs font-semibold text-slate-500">To<input type="date" value={f.to} min={f.from || undefined} onChange={(e) => setFilter({ to: e.target.value })} className={`${inputCls} mt-1 h-10`} /></label>
        <label className="flex h-10 items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-4 accent-[#007cc2]" checked={!!f.security} onChange={(e) => setFilter({ security: e.target.checked ? "1" : "" })} />Security events only</label>
        <button onClick={exportCsv} disabled={exporting || total === 0} className={`${ghostBtn} ml-auto inline-flex items-center gap-2`}><Download className="size-4" />{exporting ? "Preparing…" : "Export CSV"}</button>
      </div>
      <ErrorNote message={error} />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="app-scroll overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">When</th><th className="px-4 py-3">Who</th><th className="px-4 py-3">What</th><th className="px-4 py-3">Result</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="align-top hover:bg-slate-50/60">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDateTime(r.at)}</td>
                  <td className="px-4 py-3"><span className="block font-medium">{r.actorName ?? r.actorEmail ?? "Unknown"}</span><span className="text-xs text-slate-500">{r.actorRole?.replace("_", " ")}{r.ip && ` · ${r.ip}`}</span></td>
                  <td className="px-4 py-3">
                    <span className="block font-medium">{r.summary ?? r.action}</span>
                    <span className="break-all text-xs text-slate-500">{r.action}{r.entityId && ` · ${r.entityId}`}</span>
                    {r.meta && (
                      <>
                        <button onClick={() => setOpen(open === r.id ? null : r.id)} className="ml-2 text-xs font-semibold text-[#007cc2] hover:underline">{open === r.id ? "Hide details" : "Details"}</button>
                        {open === r.id && <pre className="app-scroll mt-2 max-h-48 overflow-auto rounded-lg bg-slate-50 p-3 text-xs">{JSON.stringify(r.meta, null, 2)}</pre>}
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3">{r.status ? <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.status < 400 ? "bg-[#eaf5ee] text-[#1c673e]" : "bg-red-50 text-red-700"}`}>{r.status}</span> : <span className="text-slate-400">·</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && rows.length === 0 && <p className="py-12 text-center text-sm text-slate-500">Nothing recorded for these filters.</p>}
        {loading && <p className="py-6 text-center text-sm text-slate-500" aria-busy="true">Loading…</p>}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-500">Page {page + 1} of {pages} · {total} entries</span>
          <div className="flex gap-2">
            <button disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page" className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"><ChevronLeft className="size-4" /></button>
            <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} aria-label="Next page" className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"><ChevronRight className="size-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AuditPage() {
  return <Suspense fallback={null}><AuditLog /></Suspense>;
}
