"use client";
import { useActionState } from "react";
import { saveTextSettings, sendTest, type TextState } from "@/app/(app)/texts/actions";

const HOURS = Array.from({ length: 24 }, (_, h) => [h, h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`] as const);

export function TextSettings({ s, ready }: { s: Record<string, string>; ready: boolean }) {
  const [state, save, saving] = useActionState<TextState, FormData>(saveTextSettings, undefined);
  const [test, sendIt, sending] = useActionState<TextState, FormData>(sendTest, undefined);
  return (
    <div className="space-y-4">
      <form action={save} className="space-y-3">
        <label className="block"><span className="label">Your mobile number</span><input className="input" name="phone" type="tel" defaultValue={s.phone ?? ""} placeholder="(205) 555-1234" /></label>
        <label className="flex flex-wrap items-center gap-2 text-sm"><input type="checkbox" name="morning" defaultChecked={s.morning === "on"} className="h-4 w-4 accent-[#6f8571]" />Morning brief every day at
          <select name="morningHour" className="input w-28 py-1" defaultValue={s.morningHour ?? "6"}>{HOURS.slice(4, 11).map(([h, l]) => <option key={h} value={h}>{l}</option>)}</select></label>
        <label className="flex flex-wrap items-center gap-2 text-sm"><input type="checkbox" name="sunday" defaultChecked={s.sunday === "on"} className="h-4 w-4 accent-[#6f8571]" />Sunday digest of the week ahead at
          <select name="sundayHour" className="input w-28 py-1" defaultValue={s.sundayHour ?? "17"}>{HOURS.slice(6, 22).map(([h, l]) => <option key={h} value={h}>{l}</option>)}</select></label>
        <button className="btn" disabled={saving}>Save</button>
        {state?.ok && <span className="ml-2 text-sm text-eucalyptus">{state.ok}</span>}
        {state?.error && <p className="text-sm text-rosewood">{state.error}</p>}
      </form>
      <form action={sendIt} className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <button name="which" value="morning" className="btn-soft" disabled={!ready || sending}>Text me today's brief now</button>
        <button name="which" value="sunday" className="btn-soft" disabled={!ready || sending}>Text me a Sunday digest</button>
        {test?.ok && <span className="text-sm text-eucalyptus">{test.ok}</span>}
        {test?.error && <span className="text-sm text-rosewood">{test.error}</span>}
      </form>
    </div>
  );
}
