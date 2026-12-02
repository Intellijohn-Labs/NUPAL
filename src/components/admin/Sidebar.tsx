"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

type Item = { href: string; label: string; area: string };

const ICON = {
  key: "M14 10a4 4 0 1 0-3.9 4H11v2h2v2h2v-2.6l1.4-1.4A4 4 0 0 0 14 10zM15.5 9.5h.01",
  site: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  out: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4M14 12H4",
};
function Icon({ d }: { d: string }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 opacity-80">
      <path d={d} />
    </svg>
  );
}

export function Sidebar({ items, userName, userEmail, roleLabel, logout }: { items: Item[]; userName: string; userEmail: string; roleLabel: string; logout: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

  return (
    <aside className="bg-[#0e2017] text-[#eaf2ec] lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:overflow-y-auto [scrollbar-color:#2e4a3a_transparent] [scrollbar-width:thin]">
      <div className="flex items-center justify-between px-5 py-4 lg:py-6">
        <Link href="/admin" className="flex items-center gap-2">
          <img src="/brand/nupal-logo-light.svg" alt="NUPAL" className="h-9 w-auto" />
          <span className="text-xs text-[#a3b8aa]">Admin</span>
        </Link>
        <button type="button" className="h-10 w-10 lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          ☰
        </button>
      </div>
      <nav aria-label="Admin" className={`${open ? "block" : "hidden"} px-3 pb-4 lg:block`}>
        <ul className="flex flex-col gap-0.5 text-[15px]">
          {items.map((i) => (
            <li key={i.href}>
              <Link
                href={i.href}
                onClick={() => setOpen(false)}
                aria-current={isActive(i.href) ? "page" : undefined}
                className={`flex h-10 items-center rounded-lg px-3 ${isActive(i.href) ? "bg-[#2e6b47] font-semibold text-white" : "text-[#cfe0d4] hover:bg-white/5"}`}
              >
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
        {/* signed-in account */}
        <div className="mt-6 border-t border-white/10 pt-4 text-sm">
          <div className="flex items-center gap-3 rounded-xl bg-white/[.06] p-3">
            <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#2e6b47] text-base font-semibold text-white">
              {(userName.trim()[0] || "A").toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold text-white">{userName}</span>
              <span className="block truncate text-[12.5px] text-[#a3b8aa]" title={userEmail}>{userEmail}</span>
              <span className="mt-1 inline-block rounded-full bg-[#E7C88F]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[.06em] text-[#E7C88F]">{roleLabel}</span>
            </span>
          </div>
          <ul className="mt-2 flex flex-col gap-0.5">
            <li>
              <Link href="/admin/account" onClick={() => setOpen(false)} className={`flex h-10 items-center gap-3 rounded-lg px-3 ${isActive("/admin/account") ? "bg-white/10 text-white" : "text-[#cfe0d4] hover:bg-white/5 hover:text-white"}`}>
                <Icon d={ICON.key} />Change password
              </Link>
            </li>
            <li>
              <a href="/" target="_blank" rel="noopener noreferrer" className="flex h-10 items-center gap-3 rounded-lg px-3 text-[#cfe0d4] hover:bg-white/5 hover:text-white">
                <Icon d={ICON.site} />View website
              </a>
            </li>
          </ul>
          <form action={logout} className="mt-2 border-t border-white/10 pt-2">
            <button className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[#f0b3a3] hover:bg-[#a3361f]/20 hover:text-white">
              <Icon d={ICON.out} />Sign out
            </button>
          </form>
        </div>
      </nav>
    </aside>
  );
}
