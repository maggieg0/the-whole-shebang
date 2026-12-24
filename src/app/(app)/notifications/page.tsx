import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getAlerts } from "@/lib/alerts";
import { Card, Dot, Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const alerts = await getAlerts(user.id);
  const sections = [
    { level: "urgent" as const, title: "Needs you now" },
    { level: "soon" as const, title: "Coming up" },
    { level: "info" as const, title: "Good to know" },
  ];
  return (
    <>
      <PageHeader title="Notifications" subtitle="Everything important across your life, worked out fresh every time you look" />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {alerts.length === 0 && <Empty>All clear. Nothing needs you right now.</Empty>}
          {sections.map((s) => {
            const list = alerts.filter((a) => a.level === s.level);
            if (!list.length) return null;
            return (
              <section key={s.level}>
                <h2 className="eyebrow mb-2">{s.title} · {list.length}</h2>
                <ul className="card divide-y divide-line">
                  {list.map((a) => (
                    <li key={a.id}>
                      <Link href={a.href} className="flex items-start gap-3 px-4 py-3 hover:bg-linen/60">
                        <span className="mt-1.5"><Dot level={a.level} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm text-espresso">{a.title}</span>
                          <span className="block text-xs text-mocha">{a.detail}</span>
                        </span>
                        <span className="pill bg-champagne/60 text-mocha">{a.kind}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        <div className="space-y-4">
          <Card title="How you're notified">
            <ul className="space-y-3 text-sm">
              <li className="flex items-center justify-between"><span>In the app</span><span className="pill bg-mist text-olive">On</span></li>
              <li className="flex items-center justify-between"><span>Phone push notifications</span><span className="pill bg-champagne/60 text-taupe">Coming soon</span></li>
              <li className="flex items-center justify-between"><span>Morning brief by text</span><Link href="/texts" className="pill bg-champagne/60 text-rosewood">Set up</Link></li>
              <li className="flex items-center justify-between"><span>Sunday digest by text</span><Link href="/texts" className="pill bg-champagne/60 text-rosewood">Set up</Link></li>
            </ul>
          </Card>
          <Card title="What triggers one">
            <p className="text-xs leading-relaxed text-mocha">Overdue and due-today to-dos, bills due within a week (autopay and pay-by-hand), budget categories near or over their limit, big purchases over $500, charges still pending after 5 days, late payments owed to you, posts going up today or tomorrow, car service coming due, birthdays in the next week, food expiring within 3 days, new, changed or ended ShopMy codes, Spotlights and gift offers, and a Sunday nudge for your weekly review.</p>
          </Card>
        </div>
      </div>
    </>
  );
}
