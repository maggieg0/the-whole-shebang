"use client";
import { useActionState } from "react";
import { connectICloud } from "@/app/(app)/connections/actions";

export function ICloudForm() {
  const [state, action, pending] = useActionState<{ error?: string } | undefined, FormData>(connectICloud, undefined);
  return (
    <form action={action} className="space-y-3">
      <label className="block"><span className="label">iCloud email</span><input className="input" type="email" name="email" required placeholder="you@icloud.com" autoComplete="off" /></label>
      <label className="block"><span className="label">App-specific password</span><input className="input num tracking-wider" type="password" name="appPassword" required placeholder="abcd-efgh-ijkl-mnop" autoComplete="off" /></label>
      {state?.error && <p className="text-sm text-rosewood">{state.error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Checking with iCloud…" : "Connect iCloud"}</button>
    </form>
  );
}
