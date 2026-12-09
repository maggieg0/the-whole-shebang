// Shared building blocks used across the app.
import Link from "next/link";
import type { Module } from "@/lib/registry";

export { AddPanel } from "./AddPanel";

export function PageHeader({ eyebrow, title, subtitle, children }: { eyebrow?: string; title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
        <h1 className="text-4xl font-medium leading-tight text-espresso">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-mocha">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-oat p-8 text-center text-sm text-mocha">{children}</div>;
}

export function Card({ title, href, children, action, className = "" }: { title: string; href?: string; children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-4 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="serif text-xl font-medium text-espresso">{title}</h2>
        {action ?? (href && <Link href={href} className="font-label text-[11px] font-semibold uppercase tracking-wider text-rosewood hover:underline">Open</Link>)}
      </div>
      {children}
    </section>
  );
}

export function Field({ label, children, className = "", group }: { label: string; children: React.ReactNode; className?: string; group?: boolean }) {
  // group: several controls inside (like Today / Tomorrow / date), so a <label> would hijack clicks.
  if (group) return <div role="group" aria-label={label} className={`block ${className}`}><span className="label">{label}</span>{children}</div>;
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const color = max > 0 && value > max ? "bg-rosewood" : pct > 85 ? "bg-gold" : "bg-sage";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-champagne/70">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${max > 0 ? pct : 0}%` }} />
    </div>
  );
}

export function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "good" | "bad" | "warn" }) {
  const color = tone === "bad" ? "text-rosewood" : tone === "good" ? "text-eucalyptus" : tone === "warn" ? "text-mocha" : "text-espresso";
  return (
    <div className="card p-4">
      <div className="eyebrow">{label}</div>
      <div className={`num mt-1.5 text-2xl font-semibold ${color}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-taupe">{sub}</div>}
    </div>
  );
}

export function ModuleCard({ m }: { m: Module }) {
  const inner = (
    <>
      <div className={`text-[15px] font-medium ${m.href ? "text-espresso" : "text-taupe"}`}>{m.title}</div>
      <div className={`mt-1 text-xs leading-relaxed ${m.href ? "text-mocha" : "text-taupe/80"}`}>{m.blurb}</div>
      {!m.href && <div className="eyebrow mt-2 text-[10px] text-taupe/80">Coming soon</div>}
    </>
  );
  return m.href ? (
    <Link href={m.href} className="card block p-4 transition hover:-translate-y-0.5 hover:border-dusty hover:shadow-md">{inner}</Link>
  ) : (
    <div className="rounded-2xl border border-dashed border-oat/80 bg-paper/40 p-4">{inner}</div>
  );
}

export function Dot({ level }: { level: "urgent" | "soon" | "info" | "ok" }) {
  const c = level === "urgent" ? "bg-rosewood" : level === "soon" ? "bg-gold" : level === "ok" ? "bg-sage" : "bg-taupe";
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${c}`} />;
}
