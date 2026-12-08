"use client";
import { useActionState } from "react";
import type { FormState } from "@/app/auth-actions";

export function AuthForm({
  action,
  submit,
  withName,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  withName?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-3">
      {withName && (
        <div>
          <label className="label" htmlFor="name">Your name</label>
          <input className="input" id="name" name="name" required autoComplete="given-name" />
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input className="input" id="email" name="email" type="email" required autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input
          className="input"
          id="password"
          name="password"
          type="password"
          required
          minLength={withName ? 10 : undefined}
          autoComplete={withName ? "new-password" : "current-password"}
        />
      </div>
      {state?.error && <p className="text-sm text-rosewood">{state.error}</p>}
      <button className="btn w-full py-2.5" disabled={pending}>{pending ? "One sec…" : submit}</button>
    </form>
  );
}
