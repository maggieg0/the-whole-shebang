"use client";
import { useActionState } from "react";
import { setCity, type CityState } from "@/app/(app)/my-day/actions";

/** Home city form, or (mode="travel") a trip city with the day you'll be back. */
export function CityForm({ current, mode = "home" }: { current?: string | null; mode?: "home" | "travel" }) {
  const [state, action, pending] = useActionState<CityState, FormData>(setCity, undefined);
  const travel = mode === "travel";
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="mode" value={mode} />
      {travel ? (
        <>
          <input className="input" name="city" placeholder="Traveling? City, e.g. Nashville, TN" />
          <div className="flex items-center gap-2">
            <label className="shrink-0 text-xs text-mocha" htmlFor="until">Back on</label>
            <input id="until" className="input" type="date" name="until" />
            <button className="btn-soft shrink-0" disabled={pending}>Set trip</button>
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          <input className="input" name="city" placeholder={current ?? "Home city"} />
          <button className="btn-soft shrink-0" disabled={pending}>Change</button>
        </div>
      )}
      {state?.error && <p className="text-xs text-rosewood">{state.error}</p>}
    </form>
  );
}
