import Link from "next/link";
import { after } from "next/server";
import type { ShopMyEmail } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { dateInput, money, shortDate, today } from "@/lib/format";
import { contentStage } from "@/lib/content";
import { getCard } from "@/lib/infocard";
import { isExpired, localDay, SHOPMY_LINKS, shopMyAlerts, spotlightRuns } from "@/lib/shopmy";
import { SHOPMY_CARD } from "@/lib/connect/shopmy";
import { syncUser } from "@/lib/connect/sync";
import { AddPanel, Card, Dot, Empty, Field, Kpi, PageHeader } from "@/components/ui";
import { addCode, dismiss, logSpotlight, makeIdea, markEnded, pasteCodes } from "./actions";

export const metadata = { title: "ShopMy" };

const EVENTS: Record<string, string> = { SPOTLIGHT: "Spotlight request", GIFT_OFFER: "Gift offer", GIFT_SHIPPED: "Gift shipped" };
const count = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

const SHOWN = 6;

function EventRow({ e }: { e: ShopMyEmail }) {
  return (
    <li className="flex items-baseline gap-3 px-4 py-2.5 text-sm">
      <span className="min-w-0 flex-1"><span className="block text-espresso">{EVENTS[e.kind]}{e.brand ? `: ${e.brand}` : ""}</span>{e.detail && <span className="block text-xs text-mocha">{e.detail}</span>}</span>
      <span className="text-xs text-mocha">{shortDate(localDay(e.at))}</span>
    </li>
  );
}

export default async function ShopMyPage() {
  const user = await requireUser();
  const userId = user.id;
  const [codes, rows, weeks, events, alerts, status, google] = await Promise.all([
    db.shopMyCode.findMany({ where: { userId }, orderBy: [{ earnedCents: "desc" }, { changedAt: "desc" }] }),
    db.shopMySpotlight.findMany({ where: { userId } }),
    db.creatorWeek.findMany({ where: { userId, source: "ShopMy" }, orderBy: { end: "desc" }, take: 1 }),
    db.shopMyEmail.findMany({ where: { userId, kind: { in: Object.keys(EVENTS) } }, orderBy: { at: "desc" } }),
    shopMyAlerts(userId),
    getCard(userId, SHOPMY_CARD),
    db.mailAccount.count({ where: { userId, provider: "GOOGLE" } }),
  ]);
  after(() => syncUser(userId, { onlyStale: true }).catch((e) => console.error("[shopmy] mail sync", e)));
  const ideas = await db.contentItem.findMany({ where: { userId, id: { in: codes.flatMap((c) => c.contentId ?? []) } }, select: { id: true, status: true } });
  const week = weeks[0];
  const runs = spotlightRuns(rows, week?.end ?? null);
  const live = runs.filter((r) => r.live), past = runs.filter((r) => !r.live);
  const newest = events[0];
  const active = codes.filter((c) => c.active && !isExpired(c)), ended = codes.filter((c) => !c.active || isExpired(c));

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="ShopMy" subtitle="Your Spotlights and discount codes, kept current from ShopMy's emails">
        <Link href="/growth" className="btn-ghost">Clicks & earnings</Link>
      </PageHeader>
      {!google && <Empty>Connect the Gmail that gets your ShopMy emails on <Link href="/connections" className="link">Email & Calendars</Link> and this page fills itself in.</Empty>}
      {status.problem && <p className="mb-4 rounded-xl bg-blush/60 px-4 py-3 text-sm text-burgundy">{status.problem}</p>}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-6">
        <a href="#requests" className="card col-span-2 block p-4 transition hover:border-dusty">
          <div className="eyebrow">Latest request or gift</div>
          <div className="serif mt-1 truncate text-2xl font-medium text-espresso">{newest ? newest.brand ?? EVENTS[newest.kind] : "None yet"}</div>
          {newest && <div className="mt-0.5 truncate text-xs text-mocha">{[newest.brand && EVENTS[newest.kind], newest.detail, shortDate(localDay(newest.at))].filter(Boolean).join(" · ")}</div>}
        </a>
        <Kpi label="Spotlights live" value={String(live.length)} sub={runs.length ? `${runs.length} so far` : undefined} />
        <Kpi label="Codes to share" value={String(active.length)} />
        <Kpi label="Earned from codes" value={money(codes.reduce((s, c) => s + c.earnedCents, 0))} sub="in the emails read" />
        <Kpi label="Latest week" value={week ? money(week.commissionCents + (week.bonusCents ?? 0)) : "—"} sub={week ? `through ${shortDate(week.end)}` : undefined} />
      </div>

      {alerts.length > 0 && (
        <Card title="What's new" className="mb-6">
          <ul className="-mx-4 divide-y divide-line">
            {alerts.map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-4 py-2.5">
                <span className="mt-1.5"><Dot level={a.level} /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm text-espresso">{a.title}</span><span className="block text-xs text-mocha">{a.detail}</span></span>
                {!a.id.startsWith("ends-") && <form action={dismiss}><input type="hidden" name="id" value={a.id.replace(/^[a-z]+-/, "")} /><button className="btn-ghost py-1 text-xs">Got it</button></form>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mb-6 grid items-start gap-5 lg:grid-cols-2">
        <Card title="Spotlights" action={<a href={SHOPMY_LINKS.spotlights} target="_blank" rel="noreferrer" className="link text-xs">Open in ShopMy</a>}>
          {runs.length === 0 ? <p className="text-sm text-mocha">None yet. When a brand runs one of your posts as an ad, it shows here.</p> : (
            <ul className="-mx-4 divide-y divide-line">
              {[...live, ...past].map((r) => (
                <li key={r.latest.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-espresso">{r.brand}{r.live ? <span className="pill bg-mist text-olive">Live</span> : <span className="pill bg-linen text-mocha">Not in the latest email</span>}</span>
                    <span className="block text-xs text-mocha">Since {shortDate(r.latest.liveSince)} · {r.latest.daysLive === 0 ? "numbers come with the weekly email" : `${count(r.latest.clicks, "click")} · ${count(r.latest.orders, "order")} in the week to ${shortDate(r.latest.weekEnd)}`}</span>
                  </span>
                  <span className="text-right"><span className="num block text-sm">{money(r.earnedCents)}</span><span className="text-[11px] text-taupe">earned</span></span>
                </li>
              ))}
            </ul>
          )}
          <form action={logSpotlight} className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-3">
            <Field label="Add a Spotlight" className="min-w-0 flex-1 basis-36"><input className="input" name="brand" required placeholder="Brand" /></Field>
            <Field label="Live since"><input className="input" type="date" name="liveSince" defaultValue={dateInput(today())} /></Field>
            <button className="btn">Add</button>
          </form>
          <p className="mt-3 text-[11px] text-taupe">Numbers update with ShopMy's weekly email.</p>
        </Card>

        <div id="requests" className="scroll-mt-24"><Card title="Requests and gifts" action={<a href={SHOPMY_LINKS.gifting} target="_blank" rel="noreferrer" className="link text-xs">Gifting in ShopMy</a>}>
          {events.length === 0 ? <p className="text-sm text-mocha">Spotlight requests, gift offers and shipped gifts show here as ShopMy emails you.</p> : (
            <ul className="-mx-4 divide-y divide-line">
              {events.slice(0, SHOWN).map((e) => <EventRow key={e.id} e={e} />)}
            </ul>
          )}
          {events.length > SHOWN && (
            <details className="border-t border-line pt-2 text-sm">
              <summary className="cursor-pointer text-mocha">Older · {events.length - SHOWN}</summary>
              <ul className="-mx-4 divide-y divide-line">{events.slice(SHOWN).map((e) => <EventRow key={e.id} e={e} />)}</ul>
            </details>
          )}
          <p className="mt-3 text-[11px] text-taupe">New gifts are added to <Link href="/brand-gifts" className="link">Brand Gifting</Link> for you.</p>
        </Card></div>
      </div>

      <h2 className="serif mb-3 text-2xl text-espresso">Discount codes</h2>
      <AddPanel label="Add a code ShopMy hasn't emailed about">
        <form action={addCode} className="grid gap-3 sm:grid-cols-4">
          <Field label="Brand"><input className="input" name="brand" required /></Field>
          <Field label="Code"><input className="input" name="code" required autoCapitalize="characters" /></Field>
          <Field label="Discount"><input className="input" name="offer" placeholder="15% off" /></Field>
          <Field label="Last day, if it ends"><input className="input" type="date" name="endsAt" /></Field>
          <div className="sm:col-span-4"><button className="btn">Add code</button> <span className="text-xs text-taupe">It also goes in your content ideas.</span></div>
        </form>
      </AddPanel>
      <AddPanel label="Paste a list of codes you already have">
        <form action={pasteCodes} className="space-y-3">
          <Field label="One per line: Brand | Code | Discount | Website | Last day"><textarea className="input" name="list" rows={6} required placeholder="Brand Name | MYCODE15 | 15% off | brandname.com | 12/31/2027" /></Field>
          <button className="btn">Add codes</button> <span className="text-xs text-taupe">No notifications or content ideas for these. A code that's already listed is updated.</span>
        </form>
      </AddPanel>
      {active.length === 0 ? <Empty>No codes yet.</Empty> : (
        <ul className="card divide-y divide-line">
          {active.map((c) => {
            const idea = ideas.find((i) => i.id === c.contentId);
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <span className="min-w-0 flex-1 basis-56">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-espresso">{c.brand}{c.change === "NEW" && <span className="pill bg-blush text-burgundy">New</span>}{c.change === "CHANGED" && <span className="pill bg-champagne text-mocha">Changed</span>}</span>
                  <span className="block text-xs text-mocha"><span className="num select-all font-semibold text-espresso">{c.code}</span>{c.offer ? ` · ${c.offer}` : ""}{c.previousOffer ? ` (was ${c.previousOffer})` : ""}{c.endsAt ? ` · last day ${shortDate(c.endsAt)}` : ""}{c.weekEnd ? ` · ${count(c.orders, "order")} · ${money(c.earnedCents)} earned` : ""}</span>
                </span>
                {idea ? <Link href="/content" className={`pill ${contentStage(idea.status).tone}`}>{contentStage(idea.status).label}</Link>
                  : <form action={makeIdea}><input type="hidden" name="id" value={c.id} /><button className="btn-soft py-1 text-xs">Add to content ideas</button></form>}
                <form action={markEnded}><input type="hidden" name="id" value={c.id} /><button className="btn-ghost py-1 text-xs">Mark ended</button></form>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-2 text-[11px] text-taupe">ShopMy's weekly email lists codes that had orders, so a quiet code can be missing here. It doesn't reliably show a code's discount either, so when one changes, add the code again with the new discount. <a href={SHOPMY_LINKS.codes} target="_blank" rel="noreferrer" className="link">See them all in ShopMy</a>.</p>
      {ended.length > 0 && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-mocha">Ended codes · {ended.length}</summary>
          <ul className="card mt-2 divide-y divide-line">
            {ended.map((c) => <li key={c.id} className="flex items-baseline gap-3 px-4 py-2 text-mocha"><span className="flex-1">{c.brand} · <span className="line-through">{c.code}</span></span><span className="text-xs">{shortDate(c.active && c.endsAt ? c.endsAt : localDay(c.changedAt))}</span></li>)}
          </ul>
        </details>
      )}
    </>
  );
}
