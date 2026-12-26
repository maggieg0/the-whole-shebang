// Search across everything in the app. Questions like "where are my winter coats?" are
// trimmed to their key words first.
import { db } from "./db";
import { AREAS, HUBS, ADMIN, areaByTask } from "./registry";
import { listByKey } from "./lists";
import { numberedTitle } from "./content";
import { money, shortDate } from "./format";

export type Hit = { group: string; title: string; detail?: string; href: string };

const STOP = new Set("a an the my me i is are was were do did does where when what which who how much many have has had i've to of for in on at and or with about any all show find tell last ago get".split(" "));

export function keywords(q: string) {
  const words = q.toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, " ").split(/\s+/).filter((w) => w && !STOP.has(w));
  return words.map((w) => w.replace(/'s$/, "").replace(/(?<=..)s$/, "")).filter((w) => w.length > 1);
}

export async function searchAll(userId: string, q: string): Promise<Hit[]> {
  const words = keywords(q);
  // "#12" or "012" is a content number.
  const no = /^(?:#\s*|0+)(\d{1,6})$|^(\d{3,6})$/.exec(q.trim());
  const number = no ? Number(no[1] ?? no[2]) : null;
  if (!words.length && !number) return [];
  if (!words.length) words.push(String(number).padStart(3, "0"));
  const like = (fields: string[]) => ({ AND: words.map((w) => ({ OR: fields.map((f) => ({ [f]: { contains: w, mode: "insensitive" as const } })) })) });
  const take = 12;
  const [tasks, notes, items, inventory, contacts, clients, content, bills, txns, journal, symptoms, gifts, policies, inbox, outfits, accounts, brandGifts, errands, sales, series, codes] = await Promise.all([
    db.task.findMany({ where: { userId, ...like(["title", "notes"]) }, take, orderBy: { done: "asc" } }),
    db.note.findMany({ where: { userId, ...like(["title", "body"]) }, take }),
    db.listItem.findMany({ where: { userId, ...like(["title", "category", "notes", "extra"]) }, take: 20 }),
    db.inventoryItem.findMany({ where: { userId, ...like(["name", "location", "category", "notes"]) }, take }),
    db.contact.findMany({ where: { userId, ...like(["name", "relation", "company", "email", "phone", "notes", "giftIdeas"]) }, take }),
    db.client.findMany({ where: { userId, ...like(["name", "contactName", "email", "notes"]) }, take }),
    db.contentItem.findMany({ where: { userId, OR: [like(["title", "platform", "notes"]), ...(number ? [{ number }] : [])] }, take, orderBy: { number: "asc" } }),
    db.bill.findMany({ where: { userId, ...like(["name", "purpose", "notes"]) }, take }),
    db.transaction.findMany({ where: { userId, ...like(["description"]) }, take, orderBy: { date: "desc" } }),
    db.journalEntry.findMany({ where: { userId, ...like(["high", "low", "note", "answer", "prompt"]) }, take, orderBy: { date: "desc" } }),
    db.symptomLog.findMany({ where: { userId, ...like(["symptom", "severity", "notes", "triggers", "location"]) }, take, orderBy: { date: "desc" } }),
    db.gift.findMany({ where: { userId, ...like(["item", "recipient", "occasion", "reaction"]) }, take }),
    db.insurancePolicy.findMany({ where: { userId, ...like(["carrier", "planName", "kind", "notes"]) }, take }),
    db.inboxItem.findMany({ where: { userId, ...like(["text"]) }, take }),
    db.outfit.findMany({ where: { userId, ...like(["name", "occasion", "notes"]) }, take }),
    db.moneyAccount.findMany({ where: { userId, ...like(["name"]) }, take }),
    db.brandGift.findMany({ where: { userId, ...like(["brand", "items", "tracking", "notes"]) }, take }),
    db.errand.findMany({ where: { userId, ...like(["title", "place", "notes"]) }, take, orderBy: { done: "asc" } }),
    db.sale.findMany({ where: { userId, ...like(["item", "platform", "buyer", "notes", "ref", "brand"]) }, take }),
    db.series.findMany({ where: { userId, ...like(["title", "outline", "goal", "platform", "notes"]) }, take }),
    db.shopMyCode.findMany({ where: { userId, ...like(["code", "brand", "site"]) }, take, orderBy: { active: "desc" } }),
  ]);
  const pages = [...AREAS.flatMap((a) => a.groups.flatMap((g) => g.modules.filter((m) => m.href).map((m) => ({ title: m.title, blurb: m.blurb, href: m.href! })))), ...HUBS.map((h) => ({ title: h.title, blurb: "", href: h.href })), ...ADMIN.map((h) => ({ title: h.title, blurb: "", href: h.href }))]
    .filter((p, i, arr) => arr.findIndex((x) => x.href === p.href) === i)
    .filter((p) => words.every((w) => `${p.title} ${p.blurb}`.toLowerCase().includes(w)));

  const hits: Hit[] = [
    ...pages.map((p) => ({ group: "Pages", title: p.title, detail: p.blurb, href: p.href })),
    ...inventory.map((i) => ({ group: "Inventory", title: i.name, detail: `${i.location}${i.category ? ` · ${i.category}` : ""}`, href: `/inventory?q=${encodeURIComponent(i.name)}` })),
    ...tasks.map((t) => ({ group: "To-dos", title: t.title, detail: `${areaByTask(t.area).title}${t.done ? " · done" : t.dueDate ? ` · due ${shortDate(t.dueDate)}` : ""}`, href: `/tasks/${areaByTask(t.area).slug}` })),
    ...notes.map((n) => ({ group: "Notes", title: n.title, detail: n.body?.slice(0, 100) ?? undefined, href: `/notes?q=${encodeURIComponent(n.title)}` })),
    ...items.map((i) => ({ group: listByKey(i.list)?.title ?? "Lists", title: i.title, detail: [i.category, i.extra, i.date && shortDate(i.date), i.done && (listByKey(i.list)?.doneLabel ?? "done")].filter(Boolean).join(" · "), href: `/lists/${i.list}` })),
    ...contacts.map((c) => ({ group: c.group === "Brands" ? "Brand contacts" : "People", title: c.name, detail: [c.company ?? c.relation, c.phone, c.email].filter(Boolean).join(" · "), href: c.group === "Brands" ? `/brand-contacts?q=${encodeURIComponent(c.name)}` : `/people?q=${encodeURIComponent(c.name)}` })),
    ...clients.map((c) => ({ group: "Clients", title: c.name, detail: c.status.toLowerCase(), href: `/clients/${c.id}` })),
    ...content.map((c) => ({ group: "Content", title: numberedTitle(c), detail: [c.platform, c.status.toLowerCase(), c.publishDate && shortDate(c.publishDate)].filter(Boolean).join(" · "), href: `/content?item=${c.id}` })),
    ...series.map((s) => ({ group: "Series & projects", title: s.title, detail: s.outline?.slice(0, 100) ?? undefined, href: `/content/series/${s.id}` })),
    ...bills.map((b) => ({ group: b.subscription ? "Subscriptions" : "Bills", title: b.name, detail: `${money(b.amountCents)} · next ${shortDate(b.dueDate)}${b.active ? "" : " · cancelled"}`, href: b.subscription ? "/subscriptions" : "/bills" })),
    ...txns.map((t) => ({ group: "Spending", title: t.description, detail: `${money(t.amountCents)} · ${shortDate(t.date)}`, href: "/money" })),
    ...journal.map((j) => ({ group: "Journal", title: j.high ?? j.note ?? j.low ?? j.answer ?? "Entry", detail: shortDate(j.date), href: `/journal?d=${j.date.toISOString().slice(0, 10)}` })),
    ...symptoms.map((s) => ({ group: "Symptoms", title: s.symptom, detail: `${s.severity ?? ""} · ${shortDate(s.date)}`, href: `/symptoms?s=${encodeURIComponent(s.symptom)}` })),
    ...gifts.map((g) => ({ group: "Gifts", title: g.item, detail: `${g.recipient}${g.occasion ? ` · ${g.occasion}` : ""}`, href: g.contactId ? `/gifts?p=${g.contactId}` : "/gifts" })),
    ...policies.map((p) => ({ group: "Insurance", title: p.carrier, detail: p.planName ?? p.kind, href: `/insurance/${p.id}` })),
    ...inbox.map((i) => ({ group: "Inbox", title: i.text, href: "/inbox" })),
    ...outfits.map((o) => ({ group: "Outfits", title: o.name, detail: o.occasion ?? undefined, href: "/closet" })),
    ...brandGifts.map((g) => ({ group: "Brand gifting", title: g.brand, detail: [g.items ?? (g.itemsUnknown ? "items unknown" : null), g.stage.toLowerCase()].filter(Boolean).join(" · "), href: `/brand-gifts?v=all&q=${encodeURIComponent(g.brand)}` })),
    ...codes.map((c) => ({ group: "Discount codes", title: `${c.brand}: ${c.code}`, detail: c.active ? c.offer ?? undefined : "ended", href: "/shopmy" })),
    ...errands.map((e) => ({ group: "Errands", title: e.title, detail: [e.place, e.done ? "done" : e.dueDate && `by ${shortDate(e.dueDate)}`].filter(Boolean).join(" · "), href: "/errands" })),
    ...sales.map((x) => ({ group: "Resale", title: x.item, detail: [x.platform, x.status.toLowerCase()].filter(Boolean).join(" · "), href: `/resale?q=${encodeURIComponent(x.ref ?? x.item)}` })),
    ...accounts.map((a) => ({ group: "Accounts", title: a.name, href: a.kind === "CARD" ? "/cards" : "/net-worth" })),
  ];
  return hits;
}


