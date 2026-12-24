import { smsConfigured } from "@/lib/sms";
import { isConfigured } from "@/lib/connect/oauth";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AREAS } from "@/lib/registry";
import { TZ } from "@/lib/format";
import { Card, Dot, PageHeader } from "@/components/ui";
import pkg from "../../../../package.json";

export const metadata = { title: "System Status" };

export default async function StatusPage() {
  const user = await requireUser();
  const me = await db.user.findUnique({ where: { id: user.id }, select: { city: true, latitude: true } });
  const home = me?.city ?? "Birmingham, Alabama";
  const started = Date.now();
  let dbOk = true;
  try { await db.$queryRaw`SELECT 1`; } catch { dbOk = false; }
  const dbMs = Date.now() - started;
  const counts = dbOk ? await Promise.all([
    ["To-dos & routines", db.task.count({ where: { userId: user.id } })],
    ["Content", db.contentItem.count({ where: { userId: user.id } })],
    ["Series & projects", db.series.count({ where: { userId: user.id } })],
    ["Clients", db.client.count({ where: { userId: user.id } })],
    ["Bills", db.bill.count({ where: { userId: user.id } })],
    ["Spending entries", db.transaction.count({ where: { userId: user.id } })],
    ["Receivables", db.receivable.count({ where: { userId: user.id } })],
    ["Creator clicks & commission", db.creatorEarning.count({ where: { userId: user.id } })],
    ["Inventory", db.inventoryItem.count({ where: { userId: user.id } })],
    ["Cars", db.vehicle.count({ where: { userId: user.id } })],
    ["People", db.contact.count({ where: { userId: user.id } })],
    ["List items", db.listItem.count({ where: { userId: user.id } })],
    ["Tracker entries", db.metricLog.count({ where: { userId: user.id } })],
    ["Journal entries", db.journalEntry.count({ where: { userId: user.id } })],
    ["Reviews & resets", db.weeklyReview.count({ where: { userId: user.id } })],
    ["Notes", db.note.count({ where: { userId: user.id } })],
    ["Quick Add Inbox", db.inboxItem.count({ where: { userId: user.id } })],
    ["Subscriptions", db.bill.count({ where: { userId: user.id, subscription: true, active: true } })],
  ].map(async ([label, p]) => [label as string, await (p as Promise<number>)] as const)) : [];
  const modules = AREAS.flatMap((a) => a.groups.flatMap((g) => g.modules));
  const checks = [
    { name: "App", ok: true, detail: `Version ${pkg.version} · running` },
    { name: "Database", ok: dbOk, detail: dbOk ? `Connected · answered in ${dbMs} ms` : "Can't reach the database" },
    { name: "Sign-in", ok: !!process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16, detail: "Session key is set" },
    { name: "Time zone", ok: true, detail: TZ },
    { name: "Gmail sign-in", ok: isConfigured("google"), detail: isConfigured("google") ? "Google keys are set" : "GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET missing in Railway" },
    { name: "Outlook sign-in", ok: isConfigured("microsoft"), detail: isConfigured("microsoft") ? "Microsoft keys are set" : "MICROSOFT_CLIENT_ID / MICROSOFT_CLIENT_SECRET missing in Railway" },
    { name: "Weather", ok: true, detail: `Open-Meteo · ${home}` },
    { name: "Text messages", ok: smsConfigured(), detail: smsConfigured() ? "Twilio connected" : "Add Twilio keys to turn on the morning text" },
  ];
  const integrations = ["Phone push notifications", "Bank & card feeds", "ShopMy", "LTK", "Amazon Storefront", "Instagram", "TikTok", "Pinterest", "YouTube", "Document storage (Vault)"];

  return (
    <>
      <PageHeader eyebrow="Admin" title="System Status" subtitle={`Checked ${new Date().toLocaleString("en-US", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" })}`} />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Health">
          <ul className="space-y-3">
            {checks.map((c) => (
              <li key={c.name} className="flex items-start gap-3 text-sm">
                <span className="mt-1.5"><Dot level={c.ok ? "ok" : "urgent"} /></span>
                <span><span className="block text-espresso">{c.name}</span><span className="block text-xs text-mocha">{c.detail}</span></span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Your data">
          <ul className="space-y-1.5 text-sm">{counts.map(([l, n]) => <li key={l} className="flex justify-between"><span className="text-mocha">{l}</span><span className="num">{n}</span></li>)}</ul>
        </Card>
        <Card title="Modules">
          <div className="mb-3 text-sm text-mocha"><span className="num text-espresso">{modules.filter((m) => m.href).length}</span> switched on · <span className="num">{modules.filter((m) => !m.href).length}</span> coming soon</div>
          <ul className="space-y-1.5 text-sm">
            {AREAS.map((a) => {
              const ms = a.groups.flatMap((g) => g.modules);
              return <li key={a.slug} className="flex justify-between"><span className="text-mocha">{a.title}</span><span className="num">{ms.filter((m) => m.href).length} / {ms.length}</span></li>;
            })}
          </ul>
        </Card>
        <Card title="Connections" className="lg:col-span-3">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {integrations.map((i) => <div key={i} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-mocha"><Dot level="info" /> {i}<span className="ml-auto text-[11px] text-taupe">Not connected</span></div>)}
          </div>
        </Card>
      </div>
    </>
  );
}
