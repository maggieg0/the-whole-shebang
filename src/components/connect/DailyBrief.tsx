// The daily brief on My Day: today's meetings and appointments from connected calendars,
// due dates pulled from email, and email that needs a fast reply. Server component.
import Link from "next/link";
import { after } from "next/server";
import { getBrief } from "@/lib/connect/brief";
import { syncUser } from "@/lib/connect/sync";
import { markMailDone, mailToTask } from "@/app/(app)/connections/actions";
import { PROVIDER_LABEL, ago } from "./labels";

const TZ = process.env.APP_TIMEZONE || "America/Chicago";
const time = (d: Date) => d.toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
const day = (d: Date) => d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });

function dueLabel(due: Date, today: Date) {
  const n = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (n < 0) return { text: n === -1 ? "Was due yesterday" : `Was due ${day(due)}`, tone: "text-rosewood" };
  if (n === 0) return { text: "Due today", tone: "text-rosewood" };
  if (n === 1) return { text: "Due tomorrow", tone: "text-burgundy" };
  return { text: `Due ${day(due)}`, tone: n <= 3 ? "text-mocha" : "text-taupe" };
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-baseline justify-between border-b border-line pb-1.5">
        <h3 className="serif text-lg font-medium text-espresso">{title}</h3>
        <span className="num text-xs text-taupe">{count}</span>
      </div>
      {children}
    </div>
  );
}

function MailActions({ id, canTask }: { id: string; canTask?: boolean }) {
  return (
    <div className="mt-1 flex gap-1">
      <form action={markMailDone}><input type="hidden" name="id" value={id} /><button className="btn-ghost px-1.5 py-0.5 text-xs">Done</button></form>
      {canTask && <form action={mailToTask}><input type="hidden" name="id" value={id} /><button className="btn-ghost px-1.5 py-0.5 text-xs">Add to to-dos</button></form>}
    </div>
  );
}

export async function DailyBrief({ userId }: { userId: string }) {
  const b = await getBrief(userId);
  // Refresh quietly after the page is sent if it's been a while.
  after(() => syncUser(userId, { onlyStale: true }).catch((e) => console.error("[connect] background sync", e)));

  if (b.accounts.length === 0) {
    return (
      <section className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="serif text-xl font-medium text-espresso">Daily brief</h2>
          <p className="text-sm text-mocha">Connect Gmail, Outlook and iCloud to see today's meetings, due dates hiding in email, and what needs a fast reply.</p>
        </div>
        <Link href="/connections" className="btn">Connect email & calendars</Link>
      </section>
    );
  }

  const last = b.accounts.reduce<Date | null>((m, a) => (a.lastSyncAt && (!m || a.lastSyncAt > m) ? a.lastSyncAt : m), null);
  const broken = b.accounts.filter((a) => a.status === "error");
  return (
    <section className="card p-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="serif text-2xl font-medium text-espresso">Daily brief</h2>
          <p className="text-xs text-taupe">From {b.accounts.length} {b.accounts.length === 1 ? "account" : "accounts"} · checked {ago(last)} · promos and newsletters left out</p>
        </div>
        <Link href="/connections" className="font-label text-[11px] font-semibold uppercase tracking-wider text-rosewood hover:underline">Manage</Link>
      </div>
      {broken.length > 0 && (
        <p className="mb-4 rounded-lg bg-blush/60 px-3 py-2 text-xs text-burgundy">
          {broken.map((a) => a.email).join(", ")} {broken.length === 1 ? "needs" : "need"} attention. <Link className="underline" href="/connections">Fix it</Link>
        </p>
      )}
      <div className="grid gap-6 md:grid-cols-3">
        <Section title="Today" count={b.events.length}>
          {b.events.length === 0 ? <p className="text-sm text-mocha">No meetings or appointments today.</p> : (
            <ul className="space-y-2.5">
              {b.events.map((e) => (
                <li key={e.id} className="flex gap-3 text-sm">
                  <span className="num w-16 shrink-0 pt-0.5 text-xs text-mocha">{e.allDay ? "All day" : time(e.start)}</span>
                  <span className="min-w-0">
                    {e.url ? <a href={e.url} target="_blank" rel="noreferrer" className="block truncate text-espresso hover:text-rosewood">{e.title}</a> : <span className="block truncate text-espresso">{e.title}</span>}
                    {(e.location || !e.allDay) && <span className="block truncate text-xs text-taupe">{[!e.allDay && `until ${time(e.end)}`, e.location && !/^https?:/.test(e.location) ? e.location : null].filter(Boolean).join(" · ")}</span>}
                    {e.joinUrl && <a href={e.joinUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center rounded-md bg-olive px-2 py-0.5 font-label text-[11px] font-semibold text-linen hover:bg-espresso">Join {e.joinLabel ?? "meeting"}</a>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Due dates in email" count={b.deadlines.length}>
          {b.deadlines.length === 0 ? <p className="text-sm text-mocha">No deadlines found in recent email.</p> : (
            <ul className="space-y-3">
              {b.deadlines.map((m) => {
                const d = dueLabel(m.dueDate!, b.today);
                return (
                  <li key={m.id} className="text-sm">
                    <div className={`num text-[11px] font-semibold uppercase tracking-wider ${d.tone}`}>{d.text}</div>
                    <a href={m.url ?? "#"} target="_blank" rel="noreferrer" className="block truncate text-espresso hover:text-rosewood">{m.subject}</a>
                    <div className="truncate text-xs text-taupe">{m.fromName} · “{m.duePhrase}”</div>
                    <MailActions id={m.id} canTask />
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section title="Needs a fast reply" count={b.urgent.length}>
          {b.urgent.length === 0 ? <p className="text-sm text-mocha">Nothing urgent in your inboxes.</p> : (
            <ul className="space-y-3">
              {b.urgent.map((m) => (
                <li key={m.id} className="text-sm">
                  <div className="flex items-center gap-2 text-[11px] text-rosewood"><span className="num font-semibold uppercase tracking-wider">{m.urgentWhy}</span><span className="text-taupe">{PROVIDER_LABEL[m.account.provider]}</span></div>
                  <a href={m.url ?? "#"} target="_blank" rel="noreferrer" className="block truncate text-espresso hover:text-rosewood">{m.subject}</a>
                  <div className="truncate text-xs text-taupe">{m.fromName} · {ago(m.receivedAt)}</div>
                  <MailActions id={m.id} canTask={!!m.dueDate} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </section>
  );
}
