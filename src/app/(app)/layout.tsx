import { requireUser } from "@/lib/auth";
import { logout } from "@/app/auth-actions";
import { getAlerts } from "@/lib/alerts";
import { Shell } from "@/components/Nav";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const alerts = await getAlerts(user.id);
  return (
    <Shell name={user.name} alertCount={alerts.filter((a) => a.level !== "info").length} logout={logout}>
      {children}
    </Shell>
  );
}
