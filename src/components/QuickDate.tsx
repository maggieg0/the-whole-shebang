"use client";
import { useState } from "react";

// Her days run on Chicago time, wherever the phone thinks it is.
const TZ = "America/Chicago";
function dayInTz(offsetDays: number) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const d = new Date(`${parts}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

/** A date field with one-tap Today and Tomorrow buttons. Tap again to clear. */
export function QuickDate({ name = "dueDate", defaultValue = "", required, compact, label = "Due date" }: { name?: string; defaultValue?: string; required?: boolean; compact?: boolean; label?: string }) {
  const [value, setValue] = useState(defaultValue);
  const chip = (offset: number, text: string) => {
    const v = dayInTz(offset);
    const on = value === v;
    return (
      <button type="button" onClick={() => setValue(on && !required ? "" : v)} aria-pressed={on}
        className={`shrink-0 rounded-lg border px-2.5 py-2 text-xs transition ${on ? "border-eucalyptus bg-eucalyptus text-white" : "border-oat bg-paper text-mocha hover:border-taupe hover:text-espresso"}`}>
        {text}
      </button>
    );
  };
  return (
    <div className={`flex items-center gap-1.5 ${compact ? "" : "w-full"}`}>
      {chip(0, "Today")}
      {chip(1, "Tomorrow")}
      <input className={`input ${compact ? "w-36" : "min-w-0 flex-1"}`} type="date" name={name} value={value} required={required} aria-label={label} onChange={(e) => setValue(e.target.value)} />
    </div>
  );
}
