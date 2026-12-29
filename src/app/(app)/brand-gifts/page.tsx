import Link from "next/link";
import type { BrandGift, GiftVideo, Prisma, VideoStage } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { contentNumber } from "@/lib/content";
import { centsToInput, dateInput, money, shortDate, today } from "@/lib/format";
import { CARRIERS, OFFER_STAGES, SHIP_STAGES, VIDEO_STAGES, afterDeleting, isDone, isOver, offerOf, phaseOf, shipOf, trackingUrl } from "@/lib/brandgifts";
import { DeleteGiftVideo } from "@/components/DeleteGiftVideo";
import { AddPanel, Empty, Field, Kpi, PageHeader } from "@/components/ui";
import { addBrandGift, deleteBrandGift, importBrandGifts, stepBrandGift, updateBrandGift } from "./actions";

export const metadata = { title: "Brand Gifting" };

type ClientOpt = { id: string; name: string };
const TABS = [
  { key: "", label: "In progress" },
  { key: "offer", label: "Offered" },
  { key: "shipping", label: "Shipping" },
  { key: "videos", label: "Videos to make" },
  { key: "done", label: "All done" },
  { key: "all", label: "Everything" },
];

function GiftFields({ g, clients }: { g?: BrandGift; clients: ClientOpt[] }) {
  return (
    <div className="space-y-4">
      <fieldset className="grid gap-3 sm:grid-cols-6">
        <legend className="label mb-2">1 · The offer</legend>
        <Field label="Brand" className="sm:col-span-2"><input className="input" name="brand" required defaultValue={g?.brand} list="gift-brands" /></Field>
        <Field label="In Clients" className="sm:col-span-2">
          <select className="input" name="clientId" defaultValue={g?.clientId ?? ""}><option value="">Not linked</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </Field>
        <Field label="Offered or selected" className="sm:col-span-1">
          <select className="input" name="offer" defaultValue={g ? offerOf(g) : "OFFERED"}>{OFFER_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
        </Field>
        <Field label="Offered on" className="sm:col-span-1"><input className="input" type="date" name="offeredDate" defaultValue={dateInput(g?.offeredDate ?? (g ? null : today()))} /></Field>
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-6">
        <legend className="label mb-2">2 · What's coming</legend>
        <Field label="Items you chose or they're sending" className="sm:col-span-4"><input className="input" name="items" defaultValue={g?.items ?? ""} placeholder="e.g. Linen set in sage, size S" /></Field>
        <Field label="Value" className="sm:col-span-1"><input className="input" name="value" inputMode="decimal" defaultValue={centsToInput(g?.valueCents)} /></Field>
        <label className="flex items-end gap-2 pb-2 text-sm sm:col-span-1"><input type="checkbox" name="itemsUnknown" defaultChecked={g?.itemsUnknown} className="h-4 w-4 accent-[#6f8571]" />Unknown</label>
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-6">
        <legend className="label mb-2">3 · Shipped, tracking, delivered</legend>
        <Field label="Shipping" className="sm:col-span-1">
          <select className="input" name="ship" defaultValue={g ? shipOf(g) : "NONE"}>{SHIP_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
        </Field>
        <Field label="Tracking number" className="sm:col-span-2"><input className="input" name="tracking" defaultValue={g?.tracking ?? ""} /></Field>
        <Field label="Carrier" className="sm:col-span-1">
          <select className="input" name="carrier" defaultValue={g?.carrier ?? ""}><option value="">Auto</option>{[...CARRIERS, ...(g?.carrier && !CARRIERS.includes(g.carrier) ? [g.carrier] : [])].map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
        <Field label="Shipped" className="sm:col-span-1"><input className="input" type="date" name="shippedDate" defaultValue={dateInput(g?.shippedDate)} /></Field>
        <Field label="Delivered" className="sm:col-span-1"><input className="input" type="date" name="deliveredDate" defaultValue={dateInput(g?.deliveredDate)} /></Field>
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-6">
        <legend className="label mb-2">4 · Videos</legend>
        <Field label="Unboxing video" className="sm:col-span-1">
          <select className="input" name="unboxing" defaultValue={g?.unboxing ?? "NOT_STARTED"}>{VIDEO_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
        </Field>
        <Field label="Unboxing post link" className="sm:col-span-2"><input className="input" type="url" name="unboxingLink" defaultValue={g?.unboxingLink ?? ""} placeholder="https://" /></Field>
        <Field label="Using / wearing video" className="sm:col-span-1">
          <select className="input" name="usingVideo" defaultValue={g?.usingVideo ?? "NOT_STARTED"}>{VIDEO_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
        </Field>
        <Field label="Using post link" className="sm:col-span-2"><input className="input" type="url" name="usingLink" defaultValue={g?.usingLink ?? ""} placeholder="https://" /></Field>
        <Field label="Post by" className="sm:col-span-2"><input className="input" type="date" name="postBy" defaultValue={dateInput(g?.postBy)} /></Field>
        <Field label="Product link" className="sm:col-span-4"><input className="input" type="url" name="link" defaultValue={g?.link ?? ""} placeholder="https://" /></Field>
        <Field label="Notes (codes, talking points, contact)" className="sm:col-span-6"><textarea className="input" name="notes" rows={2} defaultValue={g?.notes ?? ""} /></Field>
      </fieldset>
    </div>
  );
}

function Step({ label, state, children }: { label: string; state: "done" | "now" | "todo"; children: React.ReactNode }) {
  const tone = state === "done" ? "border-sage bg-mist/60" : state === "now" ? "border-rosewood/50 bg-blush/50" : "border-line bg-white";
  return (
    <div className={`min-w-0 rounded-lg border px-3 py-2 ${tone}`}>
      <div className="label text-[10px]">{label}</div>
      <div className="mt-0.5 text-sm">{children}</div>
    </div>
  );
}

function VideoDots({ v }: { v: VideoStage }) {
  if (v === "SKIPPED") return <span className="text-taupe">Not making this one</span>;
  const i = VIDEO_STAGES.findIndex((s) => s.value === v);
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {VIDEO_STAGES.slice(1, 4).map((s, n) => (
        <span key={s.value} className={n + 1 <= i ? "text-olive" : "text-taupe"}>{n + 1 <= i ? "✓" : "○"} {s.label}</span>
      ))}
    </span>
  );
}

function StepButton({ id, what, label }: { id: string; what: string; label: string }) {
  return (
    <form action={stepBrandGift}><input type="hidden" name="id" value={id} /><input type="hidden" name="what" value={what} /><button className="btn-soft text-xs">{label}</button></form>
  );
}

type GiftWithNumbers = Prisma.BrandGiftGetPayload<{ include: { content: { select: { giftVideo: true; number: true } }; bundle: { select: { number: true } } } }>;

function GiftCard({ g, clients, t }: { g: GiftWithNumbers; clients: ClientOpt[]; t: Date }) {
  const ship = shipOf(g);
  const number = (v: GiftVideo) => contentNumber((v === "UNBOXING" ? g.bundle?.number : null) ?? g.content.find((c) => c.giftVideo === v)?.number);
  const url = trackingUrl(g.carrier, g.tracking);
  const vi = (v: VideoStage) => VIDEO_STAGES.findIndex((s) => s.value === v);
  const nextVideo = (v: VideoStage) => VIDEO_STAGES[Math.min(vi(v) + 1, 3)].label;
  const late = g.postBy && g.postBy < t && !isDone(g);
  const client = clients.find((c) => c.id === g.clientId);
  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-xl text-espresso">{g.brand}</h3>
          <div className="text-xs text-mocha">
            {client && <><Link className="hover:text-rosewood" href={`/clients/${client.id}`}>Client page</Link> · </>}
            {g.offeredDate ? `Offered ${shortDate(g.offeredDate)}` : "Offer date not set"}
            {g.valueCents ? ` · ${money(g.valueCents)} value` : ""}
            {g.postBy && <span className={late ? "text-burgundy" : ""}> · {late ? "Overdue, post by" : "Post by"} {shortDate(g.postBy)}</span>}
          </div>
        </div>
        {isDone(g) && <span className="rounded-full bg-mist px-2 py-0.5 text-xs text-olive">{g.unboxing === "POSTED" && g.usingVideo === "POSTED" ? "All posted" : "All done"}</span>}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <Step label="Offer" state={g.stage === "OFFERED" ? "now" : "done"}>{g.stage === "OFFERED" ? "Offered" : "Selected"}</Step>
        <Step label="Items" state={g.items ? "done" : g.itemsUnknown ? "now" : "todo"}>{g.items ?? (g.itemsUnknown ? "Unknown for now" : "Not set")}</Step>
        <Step label="Shipping" state={ship === "DELIVERED" ? "done" : ship === "SHIPPED" ? "now" : "todo"}>
          {ship === "NONE" ? "Not shipped yet" : ship === "SHIPPED" ? `Shipped${g.shippedDate ? ` ${shortDate(g.shippedDate)}` : ""}` : `Delivered${g.deliveredDate ? ` ${shortDate(g.deliveredDate)}` : ""}`}
          {g.tracking && url && <div className="truncate text-xs"><a className="link" href={url} target="_blank" rel="noreferrer">{g.carrier ? `${g.carrier} ` : ""}{g.tracking}</a></div>}
        </Step>
        <Step label={`Unboxing video ${number("UNBOXING")}`} state={g.unboxing === "POSTED" ? "done" : g.unboxing === "NOT_STARTED" || g.unboxing === "SKIPPED" ? "todo" : "now"}>
          <VideoDots v={g.unboxing} />{g.unboxingLink && <a className="link text-xs" href={g.unboxingLink} target="_blank" rel="noreferrer">View post</a>}
        </Step>
        <Step label={`Using / wearing video ${number("USING")}`} state={g.usingVideo === "POSTED" ? "done" : g.usingVideo === "NOT_STARTED" || g.usingVideo === "SKIPPED" ? "todo" : "now"}>
          <VideoDots v={g.usingVideo} />{g.usingLink && <a className="link text-xs" href={g.usingLink} target="_blank" rel="noreferrer">View post</a>}
        </Step>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {g.stage === "OFFERED" && <StepButton id={g.id} what="stage" label="Mark selected" />}
        {g.stage === "SELECTED" && <StepButton id={g.id} what="stage" label="Mark shipped" />}
        {g.stage === "SHIPPED" && <StepButton id={g.id} what="stage" label="Mark delivered" />}
        {g.stage === "DELIVERED" && !isOver(g.unboxing) && <StepButton id={g.id} what="unboxing" label={`Unboxing: ${nextVideo(g.unboxing).toLowerCase()}`} />}
        {g.stage === "DELIVERED" && !isOver(g.usingVideo) && <StepButton id={g.id} what="usingVideo" label={`Using video: ${nextVideo(g.usingVideo).toLowerCase()}`} />}
        {g.unboxing === "SKIPPED" && <StepButton id={g.id} what="unboxing" label="Bring back unboxing" />}
        {g.usingVideo === "SKIPPED" && <StepButton id={g.id} what="usingVideo" label="Bring back using video" />}
        {!isOver(g.unboxing) && <DeleteGiftVideo giftId={g.id} video="UNBOXING" label="Delete unboxing" then={afterDeleting(g, "UNBOXING")} />}
        {!isOver(g.usingVideo) && <DeleteGiftVideo giftId={g.id} video="USING" label="Delete using video" then={afterDeleting(g, "USING")} />}
        {g.link && <a className="btn-ghost text-xs" href={g.link} target="_blank" rel="noreferrer">Product</a>}
        <details className="w-full">
          <summary className="cursor-pointer text-xs text-rosewood">Edit everything{g.notes ? " · has notes" : ""}</summary>
          <form key={`${g.stage}-${g.unboxing}-${g.usingVideo}-${g.postBy?.getTime() ?? ""}`} action={updateBrandGift} className="mt-3 space-y-3">
            <input type="hidden" name="id" value={g.id} />
            <GiftFields g={g} clients={clients} />
            <button className="btn">Save</button>
          </form>
          <form action={deleteBrandGift} className="mt-2"><input type="hidden" name="id" value={g.id} /><button className="btn-danger text-xs">Delete this gift</button></form>
        </details>
      </div>
    </li>
  );
}

export default async function BrandGiftsPage({ searchParams }: { searchParams: Promise<{ v?: string; q?: string }> }) {
  const user = await requireUser();
  const { v = "", q } = await searchParams;
  const [all, clients] = await Promise.all([
    db.brandGift.findMany({ where: { userId: user.id }, include: { content: { select: { giftVideo: true, number: true } }, bundle: { select: { number: true } } }, orderBy: [{ postBy: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }] }),
    db.client.findMany({ where: { userId: user.id }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const t = today();
  const match = (g: BrandGift) => !q || [g.brand, g.items, g.tracking, g.notes].some((x) => x?.toLowerCase().includes(q.toLowerCase()));
  const gifts = all.filter(match).filter((g) => (v === "all" ? true : v === "" ? !isDone(g) : phaseOf(g) === v));
  const count = (p: string) => all.filter((g) => phaseOf(g) === p).length;
  const year = t.getUTCFullYear();
  const sum = (list: BrandGift[]) => list.reduce((s, g) => s + (g.valueCents ?? 0), 0);
  const received = all.filter((g) => g.stage === "DELIVERED");
  const coming = all.filter((g) => g.stage !== "DELIVERED" && g.stage !== "OFFERED");
  const value = sum(all.filter((g) => (g.deliveredDate ?? g.createdAt).getUTCFullYear() === year));
  const unpriced = all.filter((g) => g.stage !== "OFFERED" && !g.valueCents).length;

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="Brand Gifting" subtitle="Every PR package from the offer to delivery to the unboxing and wear videos" />
      <section className="card mb-4 flex flex-wrap items-end justify-between gap-4 p-5">
        <div>
          <div className="eyebrow">Value of gifts received</div>
          <div className="num serif text-4xl text-olive">{money(sum(received))}</div>
          <div className="text-xs text-mocha">{received.length} {received.length === 1 ? "gift" : "gifts"} delivered{unpriced ? ` · ${unpriced} without a value yet` : ""}</div>
        </div>
        <div className="text-right">
          <div className="num text-lg text-espresso">{money(sum(coming))}</div>
          <div className="text-xs text-mocha">more on the way ({coming.length})</div>
        </div>
      </section>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Waiting on the offer" value={String(count("offer"))} />
        <Kpi label="Shipping" value={String(count("shipping"))} sub="selected, shipped or on the way" />
        <Kpi label="Videos to make" value={String(count("videos"))} tone={all.some((g) => g.postBy && g.postBy < t && !isDone(g)) ? "bad" : undefined} />
        <Kpi label={`Gifted value ${year}`} value={money(value)} tone="good" />
      </div>
      <datalist id="gift-brands">{clients.map((c) => <option key={c.id} value={c.name} />)}</datalist>
      <AddPanel label="Add a gift" open={all.length === 0}>
        <form action={addBrandGift} className="space-y-3"><GiftFields clients={clients} /><button className="btn">Save</button></form>
      </AddPanel>
      <AddPanel label="Paste a list of gifts">
        <form action={importBrandGifts} className="space-y-3">
          <p className="text-sm text-mocha">One gift per line: brand, then what's coming, then the tracking number if you have it. Copying rows straight out of a spreadsheet or Notes works too. Write &quot;unknown&quot; when you don't know the items yet. A list that starts with a header row (Brand | Items | Status | Carrier | Tracking | Value | Notes) is read column by column, and each row's status is used. Pasting the same list again updates those gifts instead of adding them twice.</p>
          <textarea className="input font-mono text-xs" name="rows" rows={6} placeholder={"Brand, items, tracking\nSkims, Soft lounge dress in sage, 1Z999AA10123456784\nTatcha, unknown\nAbercrombie, Linen set, 12/2"} required />
          <Field label="They're all…" className="max-w-xs">
            <select className="input" name="stage" defaultValue="">
              <option value="">Work it out (tracking means shipped)</option>
              <option value="OFFERED">Offered</option>
              <option value="SELECTED">Selected</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
            </select>
          </Field>
          <button className="btn">Add them</button>
        </form>
      </AddPanel>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TABS.map((tab) => (
          <Link key={tab.key} href={tab.key ? `/brand-gifts?v=${tab.key}` : "/brand-gifts"} className={v === tab.key ? "btn text-xs" : "btn-ghost text-xs"}>{tab.label}</Link>
        ))}
        <form className="ml-auto flex gap-2"><input type="hidden" name="v" value={v} /><input className="input max-w-xs" name="q" defaultValue={q} placeholder="Search brand, item, tracking…" /></form>
      </div>
      {gifts.length === 0 ? <Empty>{all.length ? "Nothing here." : "No gifts yet. Add one, or paste a list."}</Empty> : (
        <ul className="space-y-4">{gifts.map((g) => <GiftCard key={g.id} g={g} clients={clients} t={t} />)}</ul>
      )}
    </>
  );
}
