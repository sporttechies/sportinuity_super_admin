"use client";

import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { ownerApi, signOut, type Owner } from "@/lib/api";

const NAV: { label: string; href: string; icon: LucideIcon; title: string }[] =
  [
    {
      label: "Overview",
      href: "/",
      icon: LayoutDashboard,
      title: "Platform overview",
    },
    {
      label: "Staff",
      href: "/staff",
      icon: ShieldCheck,
      title: "Staff and roles",
    },
    {
      label: "Accounts",
      href: "/accounts",
      icon: Users,
      title: "All accounts",
    },
    {
      label: "Audit log",
      href: "/audit",
      icon: ScrollText,
      title: "Audit log",
    },
    {
      label: "Settings",
      href: "/settings",
      icon: Settings,
      title: "System settings",
    },
    {
      label: "My account",
      href: "/account",
      icon: KeyRound,
      title: "My account",
    },
  ];

const isActive = (pathname: string, href: string) =>
  href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<Owner | null>(null);
  useEffect(() => {
    ownerApi
      .me()
      .then(setUser)
      .catch(() => {});
  }, []);
  useEffect(() => setOpen(false), [pathname]);
  const title =
    NAV.find((n) => isActive(pathname, n.href))?.title ?? "Owner console";

  return (
    <div className="min-h-dvh bg-[#f7f9fb] text-[#0a0b0d]">
      <div
        onClick={() => setOpen(false)}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-[#0a0b0d]/40 transition-opacity lg:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[250px] max-w-[85vw] flex-col border-r border-slate-200 bg-[#102331] text-white transition-transform duration-200 lg:translate-x-0 ${open ? "translate-x-0 shadow-2xl" : "-translate-x-full"}`}
      >
        <div className="flex h-[72px] items-center justify-between border-b border-white/10 px-6">
          <Link href="/" className="leading-tight">
            <span className="block text-lg font-extrabold tracking-tight">
              Sportinuity
            </span>
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#d0ee27]">
              Admin console
            </span>
          </Link>
          <button
            onClick={() => setOpen(false)}
            className="rounded-lg p-2 text-white/60 hover:bg-white/10 lg:hidden"
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
        </div>
        <nav
          aria-label="Main navigation"
          className="flex-1 space-y-1 overflow-y-auto px-4 py-6"
        >
          {NAV.map(({ label, href, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-white/10 text-[#d0ee27]" : "text-white/70 hover:bg-white/5"}`}
              >
                <Icon className="size-[18px]" />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-4">
          <p className="truncate px-3 text-sm font-semibold">{user?.name}</p>
          <p className="truncate px-3 text-xs text-white/50">{user?.email}</p>
          <button
            onClick={signOut}
            className="mt-3 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-white/70 hover:bg-white/5"
          >
            <LogOut className="size-4" />
            Sign out
          </button>
        </div>
      </aside>

      <header className="fixed inset-x-0 top-0 z-30 flex h-[72px] items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-8 lg:left-[250px]">
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-50 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
        <h1 className="truncate text-lg font-bold tracking-tight sm:text-xl">
          {title}
        </h1>
      </header>

      <main className="px-4 pb-16 pt-[96px] sm:px-8 lg:pl-[282px]">
        {children}
      </main>
    </div>
  );
}
