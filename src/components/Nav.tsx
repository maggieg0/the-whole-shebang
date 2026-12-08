"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SECTIONS } from "@/lib/sections";

const ALL = [{ href: "/", label: "Dashboard", emoji: "🏠" }, ...SECTIONS];

function NavLinks({ onClick }: { onClick?: () => void }) {
  const path = usePathname();
  return (
    <nav className="space-y-0.5">
      {ALL.map((s) => {
        const active = s.href === "/" ? path === "/" : path.startsWith(s.href);
        return (
          <Link
            key={s.href}
            href={s.href}
            onClick={onClick}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
              active ? "bg-brand-50 font-semibold text-brand-700" : "text-stone-700 hover:bg-stone-100"
            }`}
          >
            <span className="text-base">{s.emoji}</span>
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Sidebar({ name, logout }: { name: string; logout: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);

  const brand = (
    <Link href="/" className="flex items-center gap-2 px-3 py-1">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/64" alt="" width={32} height={32} className="rounded-lg" />
      <span className="font-semibold tracking-tight">The Whole Shebang</span>
    </Link>
  );
  const footer = (
    <form action={logout} className="mt-auto border-t border-stone-200 px-3 pt-3 text-sm text-stone-500">
      <div className="mb-1">Hi, {name} 👋</div>
      <button className="text-stone-500 underline-offset-2 hover:underline">Sign out</button>
    </form>
  );

  return (
    <>
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-4 border-r border-stone-200 bg-white p-3 lg:flex">
        {brand}
        <NavLinks />
        {footer}
      </aside>

      {/* Phone / tablet */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-white/90 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur lg:hidden">
        {brand}
        <button aria-label="Menu" className="btn-ghost text-xl" onClick={() => setOpen(true)}>☰</button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-72 flex-col gap-4 bg-white p-3 pt-[max(0.75rem,env(safe-area-inset-top))] shadow-xl">
            <div className="flex items-center justify-between">
              <span className="px-3 font-semibold">Menu</span>
              <button aria-label="Close" className="btn-ghost text-xl" onClick={() => setOpen(false)}>✕</button>
            </div>
            <NavLinks onClick={() => setOpen(false)} />
            {footer}
          </div>
        </div>
      )}
    </>
  );
}
