import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { isConfigured } from "@/lib/connect/oauth";
import { HOME_CITY } from "@/lib/connect/travel";
import { Card, Dot, PageHeader } from "@/components/ui";
import { ICloudForm } from "@/components/connect/ICloudForm";
import { PROVIDER_LABEL, ago } from "@/components/connect/labels";
import { disconnect, syncNow } from "./actions";

export const metadata = { title: "Email & Calendars" };

export default async function ConnectionsPage({ searchParams }: { searchParams: Promise<{ connected?: string; error?: string }> }) {
  const user = await requireUser();
  const q = await searchParams;
  const accounts = await db.mailAccount.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, include: { _count: { select: { events: true, messages: true } } } });
  const google = isConfigured("google");
  const microsoft = isConfigured("microsoft");

  return (
    <>
      <PageHeader eyebrow="Admin" title="Email & Calendars" subtitle="Connect your inboxes and calendars so My Day can brief you each morning">
        {accounts.length > 0 && <form action={syncNow}><button className="btn-soft">Check for new mail now</button></form>}
      </PageHeader>

      {q.connected && <p className="mb-5 rounded-xl border border-sage/60 bg-mist/60 px-4 py-3 text-sm text-olive">Connected {q.connected}. Your brief on My Day is filling in now.</p>}
      {q.error && <p className="mb-5 rounded-xl border border-dusty bg-blush/60 px-4 py-3 text-sm text-burgundy">{q.error}</p>}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card title="Connected">
            {accounts.length === 0 ? <p className="text-sm text-mocha">Nothing connected yet. Pick an account to start.</p> : (
              <ul className="-mx-4 divide-y divide-line">
                {accounts.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <Dot level={a.status === "error" ? "urgent" : a.status === "warn" ? "soon" : "ok"} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] text-espresso">{a.email}</div>
                      <div className="text-xs text-mocha">
                        <span className="eyebrow mr-2 text-[10px]">{PROVIDER_LABEL[a.provider]}</span>
                        Checked {ago(a.lastSyncAt)} · <span className="num">{a._count.events}</span> calendar {a._count.events === 1 ? "event" : "events"} · <span className="num">{a._count.messages}</span> {a._count.messages === 1 ? "email" : "emails"} in your brief
                      </div>
                      {a.lastError && <div className="mt-1 text-xs text-rosewood">{a.lastError}</div>}
                    </div>
                    {a.provider !== "ICLOUD" && a.status === "error" && <a className="btn-soft" href={`/api/connect/${a.provider === "GOOGLE" ? "google" : "microsoft"}/start`}>Reconnect</a>}
                    <form action={disconnect}><input type="hidden" name="id" value={a.id} /><button className="btn-danger">Disconnect</button></form>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="What the app reads">
            <ul className="space-y-2 text-sm text-mocha">
              <li>Read-only access. The app can never send, delete or change your email or calendar.</li>
              <li>It looks at the last 10 days of your inbox and the next 3 weeks of your calendar, about every 15 minutes while you use the app.</li>
              <li>Promotions, newsletters and social notifications are skipped. Only emails with a due date or that need a fast reply are kept, plus your calendar events.</li>
              <li>Passwords and sign-in keys are stored encrypted. Disconnecting deletes everything the app copied from that account.</li>
              <li>Weather uses {HOME_CITY} unless your calendar shows you're traveling.</li>
            </ul>
          </Card>
        </div>

        {/* On a phone these come first, so adding an account never needs a long scroll. */}
        <div id="add" className="order-first space-y-5 lg:order-none">
          <Card title="Gmail & Google Calendar">
            <p className="mb-3 text-sm text-mocha">Sign in with Google. You can add more than one Gmail account.</p>
            {google ? <a className="btn" href="/api/connect/google/start">{accounts.some((a) => a.provider === "GOOGLE") ? "Connect another Gmail account" : "Connect a Gmail account"}</a> : <p className="text-xs text-rosewood">Gmail sign-in isn't switched on: the app can't find its Google keys (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Railway).</p>}
            <p className="mt-3 text-xs text-taupe">Google may say the app is unverified. That's expected for a private app; choose Advanced, then Go to The Whole Shebang.</p>
          </Card>
          <Card title="Outlook (work)">
            <p className="mb-3 text-sm text-mocha">Sign in with your MedWorks or ThrIV Microsoft account. Connect each one.</p>
            {microsoft ? <a className="btn" href="/api/connect/microsoft/start">{accounts.some((a) => a.provider === "MICROSOFT") ? "Connect another Outlook account" : "Connect an Outlook account"}</a> : <p className="text-xs text-rosewood">Outlook sign-in isn't switched on: the app can't find its Microsoft keys (MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET in Railway).</p>}
            <p className="mt-3 text-xs text-taupe">If Microsoft says you need admin approval, your company's IT admin has to approve the app once for that company.</p>
          </Card>
          <Card title="iCloud Mail & Calendar">
            <p className="mb-3 text-sm text-mocha">
              Make an app-specific password at <a className="link" href="https://account.apple.com/account/manage" target="_blank" rel="noreferrer">account.apple.com</a> (Sign-In and Security, then App-Specific Passwords), then paste it here.
            </p>
            <ICloudForm />
          </Card>
        </div>
      </div>
    </>
  );
}
