import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { login } from "@/app/auth-actions";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getUser()) redirect("/");
  const hasAccount = (await db.user.count()) > 0;
  return (
    <AuthShell title="The Whole Shebang" subtitle="Sign in to your command center">
      <AuthForm action={login} submit="Sign in" />
      {!hasAccount && (
        <p className="mt-4 text-center text-sm text-stone-500">
          First time here? <Link className="font-medium text-brand-600" href="/setup">Create your account</Link>
        </p>
      )}
    </AuthShell>
  );
}
