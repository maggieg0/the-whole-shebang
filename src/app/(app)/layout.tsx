import { requireUser } from "@/lib/auth";
import { logout } from "@/app/auth-actions";
import { getAlerts } from "@/lib/alerts";
import { Shell } from "@/components/Nav";
import { db } from "@/lib/db";
import { quickAdd } from "./inbox/actions";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [alerts, inboxCount] = await Promise.all([getAlerts(user.id), db.inboxItem.count({ where: { userId: user.id } })]);
  return (
    <Shell name={user.name} alertCount={alerts.filter((a) => a.level !== "info").length} inboxCount={inboxCount} logout={logout} quickAdd={quickAdd}>
      {children}
    </Shell>
  );
}
