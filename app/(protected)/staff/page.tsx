"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { ownerApi, type Role, type RoleInfo, type Staff } from "@/lib/api";
import { ErrorNote, Modal, Notice, errMsg, ghostBtn, inputCls, primaryBtn } from "@/components/modal";
import { ConfirmField } from "@/components/confirm-field";
import { formatDateTime, timeAgo } from "@/lib/format";

const ROLE_STYLE: Record<Role, string> = {
  owner: "bg-[#102331] text-white",
  manager: "bg-[#e8f4fb] text-[#007cc2]",
  shop_manager: "bg-[#eaf5ee] text-[#1c673e]",
};

export default function StaffPage() {
  const [rows, setRows] = useState<Staff[] | null>(null);
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(() => ownerApi.staff().then(setRows).catch((e) => setError(errMsg(e))), []);
  useEffect(() => {
    load();
    ownerApi.roles().then(setRoles).catch(() => {});
  }, [load]);

  async function act(s: Staff, msg: string, fn: () => Promise<unknown>) {
    if (busyId) return;
    setBusyId(s.id);
    setError("");
    setNotice("");
    try {
      await fn();
      setNotice(msg);
      await load();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusyId("");
    }
  }

  const roleLabel = (r: Role) => roles.find((x) => x.key === r)?.label ?? r;

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-slate-600">People who run the platform. New staff get an email with a link to choose their own password (valid for 7 days).</p>
        <button onClick={() => setAdding(true)} className={`${primaryBtn} inline-flex items-center gap-2`}><Plus className="size-4" />Add staff</button>
      </div>
      <ErrorNote message={error} />
      <Notice message={notice} />

      <div className="grid gap-3 sm:grid-cols-3">
        {roles.map((r) => (
          <div key={r.key} className="rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${ROLE_STYLE[r.key]}`}>{r.label}</span>
            <p className="mt-2 text-xs leading-5 text-slate-600">{r.description}</p>
          </div>
        ))}
      </div>

      {rows === null ? <p className="text-sm text-slate-500" aria-busy="true">Loading…</p> : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {rows.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1 basis-60">
                <p className="font-semibold">
                  {s.name}
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-bold ${ROLE_STYLE[s.role]}`}>{roleLabel(s.role)}</span>
                  {s.status === "disabled" && <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">Disabled</span>}
                  {s.invitePending && s.status === "active" && <span className="ml-2 rounded-full bg-[#fff4dc] px-2 py-0.5 text-xs font-medium text-[#a36a00]">Invite pending</span>}
                </p>
                <p className="text-sm text-slate-500">{s.email} · {s.lastLoginAt ? `last sign-in ${timeAgo(s.lastLoginAt)}` : "never signed in"} · added {formatDateTime(s.createdAt)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className={ghostBtn} disabled={!!busyId} onClick={() => setEditing(s)}>Edit</button>
                {s.status === "active" && (
                  <button className={ghostBtn} disabled={!!busyId}
                    onClick={() => act(s, s.invitePending ? "Invite sent again." : "Password reset link sent.", () => ownerApi.sendStaffLink(s.id))}>
                    {s.invitePending ? "Resend invite" : "Send reset link"}
                  </button>
                )}
                {s.status === "active" && !s.invitePending && (
                  <button className={ghostBtn} disabled={!!busyId}
                    onClick={() => { if (confirm(`Sign ${s.name} out of every session?`)) act(s, `${s.name} was signed out everywhere.`, () => ownerApi.signOutStaff(s.id)); }}>Sign out everywhere</button>
                )}
                <button className={ghostBtn} disabled={!!busyId}
                  onClick={() => {
                    if (s.status === "active" && !confirm(`Disable ${s.name}? They are signed out immediately.`)) return;
                    act(s, s.status === "active" ? `${s.name} was disabled.` : `${s.name} was re-enabled.`, () => ownerApi.setStaffStatus(s.id, s.status === "active" ? "disabled" : "active"));
                  }}>{s.status === "active" ? "Disable" : "Enable"}</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {adding && <AddModal roles={roles} onClose={() => setAdding(false)} onDone={(m) => { setAdding(false); setNotice(m); load(); }} />}
      {editing && <EditModal staff={editing} roles={roles} onClose={() => setEditing(null)} onDone={(m) => { setEditing(null); setNotice(m); load(); }} />}
    </div>
  );
}

function RoleSelect({ roles, value, onChange }: { roles: RoleInfo[]; value: Role; onChange: (r: Role) => void }) {
  return (
    <label className="block text-sm font-semibold">Role
      <select value={value} onChange={(e) => onChange(e.target.value as Role)} className={inputCls}>
        {roles.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
      </select>
      <span className="mt-1 block text-xs font-normal text-slate-500">{roles.find((r) => r.key === value)?.description}</span>
    </label>
  );
}

function AddModal({ roles, onClose, onDone }: { roles: RoleInfo[]; onClose: () => void; onDone: (msg: string) => void }) {
  const [role, setRole] = useState<Role>("manager");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const s = await ownerApi.createStaff({ name: String(f.get("name")).trim(), email: String(f.get("email")).trim(), role, confirmPassword: role === "owner" ? confirm : undefined });
      onDone(`Invite sent to ${s.email}.`);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="Add staff" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold">Name<input name="name" required minLength={2} maxLength={120} className={inputCls} /></label>
        <label className="block text-sm font-semibold">Email<input name="email" type="email" required className={inputCls} /></label>
        <RoleSelect roles={roles} value={role} onChange={setRole} />
        {role === "owner" && <ConfirmField value={confirm} onChange={setConfirm} />}
        <ErrorNote message={error} />
        <div className="flex gap-2">
          <button disabled={busy} className={primaryBtn}>{busy ? "Sending…" : "Create and send invite"}</button>
          <button type="button" onClick={onClose} className={ghostBtn}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

function EditModal({ staff, roles, onClose, onDone }: { staff: Staff; roles: RoleInfo[]; onClose: () => void; onDone: (msg: string) => void }) {
  const [name, setName] = useState(staff.name);
  const [role, setRole] = useState<Role>(staff.role);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const roleChanged = role !== staff.role;
  const needsConfirm = roleChanged && (role === "owner" || staff.role === "owner");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await ownerApi.updateStaff(staff.id, { name: name.trim() !== staff.name ? name.trim() : undefined, role: roleChanged ? role : undefined, confirmPassword: needsConfirm ? confirm : undefined });
      onDone(roleChanged ? `${name.trim()} is now ${roles.find((r) => r.key === role)?.label}. They were signed out and must sign in again.` : "Saved.");
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={`Edit ${staff.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold">Name<input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} className={inputCls} /></label>
        <RoleSelect roles={roles} value={role} onChange={setRole} />
        {roleChanged && <p className="text-xs text-slate-600">Changing the role signs this person out. They sign in again to the right app.</p>}
        {needsConfirm && <ConfirmField value={confirm} onChange={setConfirm} />}
        <ErrorNote message={error} />
        <div className="flex gap-2">
          <button disabled={busy || (name.trim() === staff.name && !roleChanged)} className={primaryBtn}>{busy ? "Saving…" : "Save"}</button>
          <button type="button" onClick={onClose} className={ghostBtn}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}
