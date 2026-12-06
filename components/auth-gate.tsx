"use client";

import { ReactNode, useEffect, useState } from "react";
import { getToken, ownerApi, signOut } from "@/lib/api";

/** Renders children only for a signed-in owner; otherwise sends the visitor to /login. */
export function AuthGate({ children }: { children: ReactNode }) {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (!getToken()) {
      window.location.replace("/login");
      return;
    }
    ownerApi.me().then(() => setOk(true)).catch((e) => {
      if (e?.status === 401 || e?.status === 403) signOut();
      else setOk(true);
    });
  }, []);
  return ok ? <>{children}</> : <div className="grid min-h-dvh place-items-center text-sm text-slate-500" aria-busy="true">Loading…</div>;
}
