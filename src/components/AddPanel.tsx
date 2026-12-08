"use client";
import { useState } from "react";

/** A collapsible "Add …" panel. Remembers whether you opened it while you add several things in a row. */
export function AddPanel({ label, children, open }: { label: string; children: React.ReactNode; open?: boolean }) {
  const [isOpen, setOpen] = useState(!!open);
  return (
    <details className="card group mb-6" open={isOpen} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium text-brand-700">
        <span className="text-lg leading-none transition group-open:rotate-45">＋</span> {label}
      </summary>
      <div className="border-t border-stone-100 p-4">{children}</div>
    </details>
  );
}
