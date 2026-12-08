"use client";
import { useActionState } from "react";
import { changePassword, type PwState } from "@/app/(app)/admin/actions";

export function PasswordForm() {
  const [state, action, pending] = useActionState<PwState, FormData>(changePassword, undefined);
  return (
    <form action={action} className="space-y-3">
      <label className="block"><span className="label">Current password</span><input className="input" type="password" name="current" required autoComplete="current-password" /></label>
      <label className="block"><span className="label">New password</span><input className="input" type="password" name="next" required minLength={10} autoComplete="new-password" /></label>
      {state?.error && <p className="text-sm text-rosewood">{state.error}</p>}
      {state?.ok && <p className="text-sm text-eucalyptus">{state.ok}</p>}
      <button className="btn" disabled={pending}>Change password</button>
    </form>
  );
}
