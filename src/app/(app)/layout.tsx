import { requireUser } from "@/lib/auth";
import { logout } from "@/app/auth-actions";
import { Sidebar } from "@/components/Nav";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-dvh lg:flex">
      <Sidebar name={user.name} logout={logout} />
      <main className="mx-auto w-full max-w-5xl px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:px-8">
        {children}
      </main>
    </div>
  );
}
