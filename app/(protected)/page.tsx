"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { ownerApi, type Overview } from "@/lib/api";
import { ErrorNote, errMsg } from "@/components/modal";
import { formatMoney, timeAgo } from "@/lib/format";

const ACCOUNT_LABELS: Record<string, string> = {
  team_admin: "Teams", vendor: "Sellers", customer: "Customers", organiser: "Organisers", manager: "Managers", shop_manager: "Shop managers", owner: "Owners",
};
const ATTENTION: Record<string, { label: string; where: string }> = {
  newLogisticsRequests: { label: "New logistics requests", where: "Manager app" },
  pendingTravelBookings: { label: "Travel bookings to confirm", where: "Manager app" },
  newCustomTripRequests: { label: "Custom trip requests", where: "Manager app" },
  squadsToReview: { label: "Squads to review", where: "Manager app" },
  eventsToReview: { label: "Events to review", where: "Manager app" },
  pendingEventOrders: { label: "Ticket orders to confirm", where: "Manager app" },
  vendorApplications: { label: "Seller applications", where: "Shop manager" },
  productsToReview: { label: "Products to review", where: "Shop manager" },
  pendingShopOrders: { label: "Shop orders to process", where: "Shop manager" },
};
const SOURCES: Record<string, string> = { travel: "Travel", events: "Events", shop: "Shop", logistics: "Team logistics" };
const PIPELINES: Record<string, string> = { logistics: "Logistics requests", travelBookings: "Travel bookings", eventOrders: "Ticket orders", shopOrders: "Shop orders", vendors: "Sellers", customTrips: "Custom trips" };

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-5 ${className}`}>
      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function OverviewPage() {
  const [o, setO] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    ownerApi.overview().then(setO).catch((e) => setError(errMsg(e)));
  }, []);

  if (error) return <ErrorNote message={error} />;
  if (!o) return <p className="text-sm text-slate-500" aria-busy="true">Loading…</p>;

  const attention = Object.entries(ATTENTION).map(([k, v]) => ({ key: k, ...v, n: o.needsAttention[k] ?? 0 })).filter((a) => a.n > 0);
  const max = Math.max(1, ...o.signups.map((s) => s.count));
  const week = o.signups.slice(-7).reduce((a, s) => a + s.count, 0);
  const month = o.signups.reduce((a, s) => a + s.count, 0);
  const sys = o.system;
  const health: [string, boolean][] = [["Database", sys.database === "ok"], ["Email sending", sys.mail], ["Google sign-in", sys.googleSignIn], ["Image storage", sys.imageStorage]];

  return (
    <div className="space-y-6">
      {(o.security.failedOwnerLogins24h > 0) && (
        <p role="alert" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          <AlertTriangle className="size-4 shrink-0" />
          {o.security.failedOwnerLogins24h} failed owner sign-in{o.security.failedOwnerLogins24h === 1 ? "" : "s"} in the last 24 hours.
          <Link href="/audit?security=1" className="ml-1 font-bold underline">Review</Link>
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {["team_admin", "vendor", "customer", "organiser"].map((t) => (
          <div key={t} className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-semibold text-slate-500">{ACCOUNT_LABELS[t]}</p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight">{o.accounts[t]?.total ?? 0}</p>
            <p className="mt-1 text-xs text-slate-500">
              {o.accounts[t]?.active ?? 0} active{(o.accounts[t]?.unverified ?? 0) > 0 && <> · <Link href={`/accounts?type=${t}&unverified=1`} className="font-semibold text-[#007cc2] hover:underline">{o.accounts[t].unverified} unverified</Link></>}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Needs attention" className="lg:col-span-1">
          {attention.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-[#1c673e]"><CheckCircle2 className="size-4" />Nothing is waiting for review.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {attention.map((a) => (
                <li key={a.key} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{a.label}</span><span className="text-xs text-slate-500">{a.where}</span></span>
                  <span className="rounded-full bg-[#fff4dc] px-2.5 py-0.5 text-xs font-bold text-[#a36a00]">{a.n}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="New sign-ups, last 30 days" className="lg:col-span-2">
          <div className="flex items-end gap-[3px]" style={{ height: 120 }} role="img" aria-label={`${month} new accounts in the last 30 days, ${week} in the last 7`}>
            {o.signups.map((s) => (
              <div key={s.day} title={`${s.day}: ${s.count}`} className="flex-1 rounded-t bg-[#007cc2]/80" style={{ height: `${Math.max(s.count ? 6 : 2, (s.count / max) * 100)}%`, opacity: s.count ? 1 : 0.25 }} />
            ))}
          </div>
          <p className="mt-3 text-sm text-slate-600"><strong>{week}</strong> in the last 7 days · <strong>{month}</strong> in the last 30</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Money by area" className="lg:col-span-2">
          {o.money.length === 0 ? <p className="text-sm text-slate-500">No invoices yet.</p> : (
            <div className="app-scroll overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="text-xs font-semibold uppercase tracking-wide text-slate-500"><tr><th className="py-2">Area</th><th className="py-2">Paid</th><th className="py-2">Awaiting payment</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {o.money.map((m) => (
                    <tr key={`${m.source}-${m.currency}`}>
                      <td className="py-2.5 font-medium">{SOURCES[m.source] ?? m.source}</td>
                      <td className="py-2.5">{formatMoney(m.paid, m.currency)}</td>
                      <td className="py-2.5 text-slate-600">{formatMoney(m.owed, m.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-slate-500">Paid means the invoice is marked paid. Cancelled and voided items are left out. Amounts are shown in the currency they were charged in.</p>
        </Card>

        <Card title="System">
          <ul className="space-y-2 text-sm">
            {health.map(([label, up]) => (
              <li key={label} className="flex items-center gap-2">
                {up ? <CheckCircle2 className="size-4 text-[#1c673e]" /> : <XCircle className="size-4 text-slate-400" />}
                <span className="flex-1">{label}</span>
                <span className={up ? "text-[#1c673e]" : "text-slate-500"}>{up ? "On" : "Not set up"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-slate-500">API version {sys.version} · up {Math.floor(sys.uptimeSeconds / 3600)} h {Math.floor((sys.uptimeSeconds % 3600) / 60)} min</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Where things stand">
          <div className="space-y-4">
            {Object.entries(PIPELINES).map(([k, label]) => {
              const entries = Object.entries(o.pipelines[k] ?? {});
              return (
                <div key={k}>
                  <p className="text-sm font-semibold">{label}</p>
                  {entries.length === 0 ? <p className="text-xs text-slate-400">None yet</p> : (
                    <p className="mt-1 flex flex-wrap gap-1.5">
                      {entries.map(([s, n]) => <span key={s} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">{s.replace(/_/g, " ")} {n}</span>)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        <Card title="Recent activity">
          {o.recentActivity.length === 0 ? <p className="text-sm text-slate-500">Nothing recorded yet.</p> : (
            <ul className="divide-y divide-slate-100">
              {o.recentActivity.map((a) => (
                <li key={a.id} className="py-2.5 text-sm">
                  <p className="font-medium">{a.summary ?? a.action}</p>
                  <p className="text-xs text-slate-500">{a.actorName ?? "Someone"}{a.actorRole && ` (${a.actorRole.replace("_", " ")})`} · {timeAgo(a.at)}</p>
                </li>
              ))}
            </ul>
          )}
          <Link href="/audit" className="mt-3 inline-block text-sm font-semibold text-[#007cc2] hover:underline">Open the full audit log</Link>
        </Card>
      </div>
    </div>
  );
}
