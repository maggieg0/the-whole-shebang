"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Icon } from "./Icon";

/** The + button in the top bar: jot anything, it lands in the Inbox to sort later. */
export function QuickAdd({ action, count }: { action: (f: FormData) => Promise<void>; count: number }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { if (open) ref.current?.focus(); }, [open]);

  return (
    <div className="relative">
      <button aria-label="Quick add" title="Quick add" onClick={() => { setOpen(!open); setSaved(false); }} className="flex h-8 w-8 items-center justify-center rounded-full bg-eucalyptus text-linen hover:bg-olive">
        <Icon name="plus" size={18} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <form
            action={async (f) => { await action(f); setSaved(true); if (ref.current) ref.current.value = ""; ref.current?.focus(); }}
            className="card fixed inset-x-3 top-14 z-50 p-3 sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96"
          >
            <div className="label">Quick add to Inbox</div>
            <div className="flex gap-2">
              <input ref={ref} name="text" className="input" placeholder="Anything: a to-do, idea, thing to buy…" autoComplete="off" onChange={() => setSaved(false)} />
              <button className="btn shrink-0">Add</button>
            </div>
            <div className="mt-2 flex justify-between text-xs text-mocha">
              <span>{saved ? "Saved to your Inbox." : "Sort it later into a to-do, note or list."}</span>
              <Link href="/inbox" className="link">Inbox{count ? ` (${count})` : ""}</Link>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
