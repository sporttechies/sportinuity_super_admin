const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const TOKEN_KEY = "sportinuity_owner_token";

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const getToken = () => (typeof window === "undefined" ? null : sessionStorage.getItem(TOKEN_KEY));
export const saveToken = (t: string) => sessionStorage.setItem(TOKEN_KEY, t);
export function signOut() {
  sessionStorage.removeItem(TOKEN_KEY);
  window.location.replace("/login");
}

async function request<T = any>(path: string, options: RequestInit = {}, base = "/api/owner"): Promise<T> {
  const token = getToken();
  let response: Response;
  try {
    response = await fetch(`${API_URL}${base}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith("/login")) signOut();
    throw new ApiError(data.message || "Something went wrong. Please try again.", response.status, data.code);
  }
  return data as T;
}
const send = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });
const qs = (p: Record<string, string | number | undefined | null | false>) => {
  const u = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && v !== false && u.set(k, String(v)));
  return u.toString() ? `?${u}` : "";
};

// ---- types
export type Role = "manager" | "shop_manager" | "owner";
export type Owner = { id: string; email: string; name: string; role: "owner" };
export type Staff = { id: string; name: string; email: string; role: Role; status: "active" | "disabled"; lastLoginAt: string | null; createdAt: string; invitePending: boolean };
export type RoleInfo = { key: Role; label: string; description: string };

export type Overview = {
  accounts: Record<string, { total: number; active: number; unverified: number }>;
  signups: { day: string; count: number }[];
  needsAttention: Record<string, number>;
  pipelines: Record<string, Record<string, number>>;
  money: { source: string; currency: string; paid: number; owed: number }[];
  recentActivity: { id: number; at: string; actorName: string | null; actorRole: string | null; summary: string | null; action: string }[];
  security: { failedOwnerLogins24h: number; staffChanges7d: number };
  system: { database: string; mail: boolean; googleSignIn: boolean; imageStorage: boolean; version: string; uptimeSeconds: number };
};

export type AccountType = "team_admin" | "vendor" | "customer" | "organiser";
export type DirectoryAccount = {
  id: string; email: string; name: string; type: AccountType; typeLabel: string; status: "active" | "disabled";
  emailVerified: boolean; lastLoginAt: string | null; createdAt: string; organisation: string | null;
};

export type AuditEntry = {
  id: number; at: string; actorId: string | null; actorName: string | null; actorEmail: string | null; actorRole: string | null; action: string;
  summary: string | null; entityType: string | null; entityId: string | null; method: string | null; path: string | null; status: number | null;
  meta: Record<string, unknown> | null; ip: string | null;
};
export type AuditFilters = { q?: string; role?: string; from?: string; to?: string; security?: boolean };

export type Settings = {
  announcement: { enabled: boolean; level: "info" | "warning" | "critical"; message: string };
  registrations: { teams: boolean; vendors: boolean; customers: boolean; organisers: boolean };
  notifications: { managerEmails: string[] };
};

export const ownerApi = {
  login: (email: string, password: string) => request<{ token: string; user: Owner }>("/login", send("POST", { email, password })),
  me: async () => (await request<{ user: Owner }>("/me")).user,
  changePassword: (currentPassword: string, newPassword: string) => request<{ token: string }>("/password", send("POST", { currentPassword, newPassword })),
  overview: async () => (await request<{ data: Overview }>("/overview")).data,

  roles: async () => (await request<{ data: RoleInfo[] }>("/roles")).data,
  staff: async () => (await request<{ data: Staff[] }>("/staff")).data,
  createStaff: async (b: { name: string; email: string; role: Role; confirmPassword?: string }) => (await request<{ data: Staff }>("/staff", send("POST", b))).data,
  updateStaff: async (id: string, b: { name?: string; role?: Role; confirmPassword?: string }) => (await request<{ data: Staff }>(`/staff/${id}`, send("PATCH", b))).data,
  setStaffStatus: async (id: string, status: "active" | "disabled") => (await request<{ data: Staff }>(`/staff/${id}/status`, send("POST", { status }))).data,
  signOutStaff: (id: string) => request(`/staff/${id}/sign-out`, send("POST", {})),
  sendStaffLink: (id: string) => request<{ kind: "invite" | "reset" }>(`/staff/${id}/send-link`, send("POST", {})),

  accounts: (p: { type?: string; status?: string; q?: string; unverified?: boolean; limit?: number; offset?: number } = {}) =>
    request<{ data: DirectoryAccount[]; total: number; counts: Partial<Record<AccountType, number>> }>(`/accounts${qs({ ...p, unverified: p.unverified ? "1" : "" })}`),
  setAccountStatus: (id: string, status: "active" | "disabled") => request(`/accounts/${id}/status`, send("POST", { status })),
  sendAccountReset: (id: string) => request(`/accounts/${id}/send-reset`, send("POST", {})),

  audit: (f: AuditFilters & { limit?: number; offset?: number }) =>
    request<{ data: AuditEntry[]; total: number }>(`/audit${qs({ ...f, security: f.security ? "1" : "" })}`),
  auditCsv: async (f: AuditFilters) => {
    const token = getToken();
    const r = await fetch(`${API_URL}/api/owner/audit/export${qs({ ...f, security: f.security ? "1" : "" })}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!r.ok) throw new ApiError((await r.json().catch(() => ({}))).message || "Couldn't export the log", r.status);
    return r.blob();
  },

  settings: async () => (await request<{ data: Settings }>("/settings")).data,
  saveSetting: async <K extends keyof Settings>(key: K, value: Settings[K]) => (await request<{ data: Settings[K] }>(`/settings/${key}`, send("PUT", value))).data,

  // Shared account endpoints (same API, outside /api/owner)
  forgot: (email: string) => request("/password/forgot", send("POST", { email, audience: "staff" }), "/api/auth"),
  reset: (token: string, newPassword: string) => request("/password/reset", send("POST", { token, newPassword }), "/api/auth"),
};
