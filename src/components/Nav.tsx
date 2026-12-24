"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ADMIN, AREAS, HUBS, areaForPath } from "@/lib/registry";
import { Icon } from "./Icon";
import { QuickAdd } from "./QuickAdd";

function Item({ href, label, icon, active, small }: { href: string; label: string; icon?: string; active: boolean; small?: boolean }) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-2.5 rounded-lg px-3 ${small ? "py-1 text-[13px]" : "py-1.5 text-sm"} transition ${
        active ? "bg-blush/70 font-medium text-burgundy" : "text-mocha hover:bg-champagne/50 hover:text-espresso"
      }`}
    >
      {icon && <Icon name={icon} size={16} />}
      <span className="truncate">{label}</span>
    </Link>
  );
}

function NavBody({ name }: { name: string }) {
  const path = usePathname();
  const current = areaForPath(path);
  const is = (href: string) => path === href || path.startsWith(href + "/");
  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto">
      <Link href="/" className="px-3 pt-1">
        <div className="serif text-2xl leading-none text-espresso">The Whole Shebang</div>
        <div className="eyebrow mt-1.5">Life command center</div>
      </Link>

      <nav className="space-y-0.5">
        <Item href="/" label="Home" icon="home" active={path === "/"} />
        {HUBS.map((h) => <Item key={h.href} href={h.href} label={h.title} icon={h.icon} active={is(h.href)} />)}
      </nav>

      <div>
        <div className="eyebrow mb-1.5 px-3">Areas</div>
        <nav className="space-y-0.5">
          {AREAS.map((a) => {
            const open = current?.slug === a.slug;
            return (
              <div key={a.slug}>
                <Item href={`/a/${a.slug}`} label={a.title} icon={a.icon} active={path === `/a/${a.slug}`} />
                {open && (
                  <div className="my-1 ml-[22px] space-y-0.5 border-l border-oat pl-2">
                    {a.groups.flatMap((g) => g.modules).filter((m, i, arr) => m.href && arr.findIndex((x) => x.href === m.href) === i).map((m, _, live) => (
                      <Item key={m.href} href={m.href!} label={m.title} active={is(m.href!) && !live.some((o) => o.href?.startsWith(m.href + "/") && is(o.href))} small />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      <div>
        <div className="eyebrow mb-1.5 px-3">Admin</div>
        <nav className="space-y-0.5">
          {ADMIN.map((h) => <Item key={h.href} href={h.href} label={h.title} icon={h.icon} active={is(h.href)} />)}
        </nav>
      </div>

      <div className="mt-auto border-t border-line px-3 pt-3 text-xs text-taupe">Signed in as <span className="text-mocha">{name}</span></div>
    </div>
  );
}

export function Shell({ name, alertCount, inboxCount, logout, quickAdd, children }: { name: string; alertCount: number; inboxCount: number; logout: () => Promise<void>; quickAdd: (f: FormData) => Promise<void>; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const router = useRouter();
  useEffect(() => setOpen(false), [path]);
  const initials = name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-line bg-paper/70 px-3 py-5 lg:block">
        <NavBody name={name} />
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-espresso/30" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 bg-paper px-3 py-5 pt-[max(1.25rem,env(safe-area-inset-top))] shadow-xl">
            <button aria-label="Close menu" className="btn-ghost absolute right-3 top-[max(1rem,env(safe-area-inset-top))]" onClick={() => setOpen(false)}><Icon name="close" size={18} /></button>
            <NavBody name={name} />
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-linen/85 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur lg:px-6">
          <button aria-label="Menu" className="btn-ghost lg:hidden" onClick={() => setOpen(true)}><Icon name="menu" size={20} /></button>
          <button className="btn-ghost hidden sm:inline-flex" onClick={() => router.back()}><Icon name="back" size={16} /> Back</button>
          <Link href="/executive" className="btn-ghost hidden sm:inline-flex"><Icon name="layout" size={15} /> Executive Dashboard</Link>
          <Link href="/" className="serif text-lg text-espresso sm:hidden">The Whole Shebang</Link>
          <div className="ml-auto flex items-center gap-1.5">
            <Link href="/search" aria-label="Search" title="Search everything" className="btn-ghost"><Icon name="search" size={18} /></Link>
            <QuickAdd action={quickAdd} count={inboxCount} />
            <Link href="/notifications" aria-label="Notifications" className="btn-ghost relative">
              <Icon name="bell" size={18} />
              {alertCount > 0 && <span className="num absolute -right-0.5 -top-0.5 rounded-full bg-rosewood px-1.5 text-[10px] leading-4 text-white">{alertCount}</span>}
            </Link>
            <Link href="/executive" className="flex items-center gap-2 rounded-full py-0.5 pl-0.5 pr-3 hover:bg-champagne/50" title="Executive Dashboard">
              <span className="num flex h-8 w-8 items-center justify-center rounded-full bg-sage text-xs font-semibold text-linen">{initials}</span>
              <span className="hidden text-sm text-espresso sm:inline">{name}</span>
            </Link>
            <form action={logout}><button className="btn-ghost text-xs text-taupe">Sign out</button></form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))] lg:px-8">{children}</main>
      </div>
    </div>
  );
}
