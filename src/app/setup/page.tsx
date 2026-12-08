import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { setup } from "@/app/auth-actions";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set up" };

export default async function SetupPage() {
  if ((await db.user.count()) > 0) redirect("/login");
  return (
    <AuthShell title="Welcome!" subtitle="Create the one account for this app">
      <AuthForm action={setup} submit="Create account" withName />
      <p className="mt-4 text-xs text-stone-500">
        Once this account exists, sign-up turns off, so nobody else can make one.
      </p>
    </AuthShell>
  );
}
