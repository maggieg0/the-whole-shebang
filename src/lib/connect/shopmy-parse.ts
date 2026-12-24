// Finds the week and its totals in a ShopMy weekly email. Returns null rather than guess.

export type ShopMyWeek = { start: Date; end: Date; clicks: number; orders: number; salesCents: number | null; commissionCents: number; bonusCents: number };

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const DAY = 86_400_000;

export function toText(html: string) {
  return html
    .replace(/<(style|script|head|title)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<[^>]+>/gi, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&(ndash|mdash|minus);/gi, "-").replace(/&dollar;/gi, "$").replace(/&plus;/gi, "+").replace(/&percnt;/gi, "%")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[\u200b-\u200f\u2060\ufeff\u00ad\u034f]/g, "")
    .replace(/\s+/g, " ");
}

const cents = (v: string) => Math.round(Number(v.replace(/[$,\s]/g, "")) * 100);

export function parseShopMyEmail(m: { subject: string; html: string; receivedAt: Date }): ShopMyWeek | null {
  const text = toText(m.html);
  const MON = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
  const range = new RegExp(`\\b${MON} (\\d{1,2})(?:, \\d{4})? ?- ?(?:${MON} )?(\\d{1,2})\\b`, "i").exec(text);
  if (!range) return null;
  const month = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase());
  const m1 = month(range[1]), m2 = range[3] ? month(range[3]) : m1;
  // The email has no year. The week is the latest one that had ended when the email was sent.
  let y = m.receivedAt.getUTCFullYear();
  if (Date.UTC(y, m2, +range[4]) > m.receivedAt.getTime() + DAY) y--;
  const end = new Date(Date.UTC(y, m2, +range[4])), start = new Date(Date.UTC(m1 > m2 ? y - 1 : y, m1, +range[2]));
  const length = (end.getTime() - start.getTime()) / DAY + 1;
  if (length < 1 || length > 7) return null;

  // Newer emails put the totals after the dates, older ones ("Your Weekly Performance") before them.
  const at = range.index + range[0].length;
  const near = [text.slice(at, at + 1500), text.slice(Math.max(0, range.index - 1500), range.index)];
  const N = "(\\d[\\d,]*)(?![\\d.,]*[km%])", M = "(-? ?\\$ ?-?\\d[\\d,]*(?:\\.\\d+)?)(?![\\d.,]*[km])", GAP = "(?: ?[+-]? ?[\\d.,]+ ?%)?[^$\\d]{0,60}?";
  const each = (t: string) => new RegExp(`\\bclicks ${N}${GAP}\\borders ${N}${GAP}\\bsales ${M}${GAP}\\bcommissions? ${M}`, "i").exec(t)
    ?? new RegExp(`\\bclicks orders sales commissions? ${N} ${N} ${M} ${M}`, "i").exec(t);
  const rows = each(near[0]) ?? each(near[1]);
  if (!rows) return null;
  const week = { start, end, clicks: Number(rows[1].replace(/,/g, "")), orders: Number(rows[2].replace(/,/g, "")), salesCents: cents(rows[3]), commissionCents: cents(rows[4]), bonusCents: 0 };
  // The headline is everything earned that week. Anything above the commission is a bonus, such as moving up a tier.
  // If it's less, the wrong number was picked up.
  const said = m.subject.match(/earned (\$ ?[\d,]+(?:\.\d+)?)/i) ?? near[1].match(/\bearnings (\$ ?[\d,]+(?:\.\d+)?)(?![\d.,]*[km])/i);
  const extra = said ? cents(said[1]) - week.commissionCents : 0;
  if (extra <= -100) return null;
  if (extra >= 100) week.bonusCents = extra;
  return [week.clicks, week.orders, week.salesCents, week.commissionCents].every(Number.isFinite) ? week : null;
}

export type CodeInWeek = { code: string; offer: string; site: string; orders: number; earnedCents: number };
export type SpotlightInWeek = { brand: string; clicks: number; orders: number; daysLive: number; earnedCents: number };

const OFFER = "(?:(?:up to )?\\$?\\d[\\d,.]*%? off|free shipping)";
const between = (text: string, from: RegExp, to: RegExp) => {
  const a = from.exec(text);
  if (!a) return "";
  const rest = text.slice(a.index + a[0].length), b = to.exec(rest);
  return b ? rest.slice(0, b.index) : rest;
};

/** The "Your Spotlights" and "Your codes" parts of the weekly email. ShopMy leaves them out when there's nothing to show. */
export function readWeekExtras(html: string): { codes: CodeInWeek[]; spotlights: SpotlightInWeek[] } {
  const text = toText(html);
  const n = (v: string) => Number(v.replace(/,/g, ""));
  const codes = [...between(text, /\byour codes\b/i, /view all my codes|no longer wish/i)
    .matchAll(new RegExp(`(?<=^|\\s)([a-z0-9][\\w-]*) (?:# ?\\d+ )?(${OFFER})(?: \\w+){0,3}? at ([a-z0-9.-]+\\.[a-z]{2,})\\S*(?: # ?\\d+)? (\\d[\\d,]*) orders?\\W+?\\$ ?(\\d[\\d,]*(?:\\.\\d+)?) earned`, "gi"))]
    .map((m) => ({ code: m[1], offer: m[2], site: m[3].toLowerCase().replace(/^www\./, ""), orders: n(m[4]), earnedCents: cents(m[5]) }));
  const part = between(text, /\byour spotlights\b/i, /view all my spotlights|refer a creator|\byour codes\b/i).replace(/^.*?\bview all\b/i, "");
  const spotlights = [...part.matchAll(/\s*(\S.*?) (\d[\d,]*) clicks?\W+(\d[\d,]*) orders?\W+(\d+) days? live(?: \$ ?(\d[\d,]*(?:\.\d+)?)(?: this week)?)?/gi)]
    .map((m) => ({ brand: m[1].trim(), clicks: n(m[2]), orders: n(m[3]), daysLive: n(m[4]), earnedCents: m[5] ? cents(m[5]) : 0 }));
  return { codes, spotlights };
}

export type Notice =
  | { kind: "CODE"; brand: string; code: string; offer: string | null }
  | { kind: "CODE_REMOVED"; brand: string; code: string }
  | { kind: "SPOTLIGHT"; brand: string | null }
  | { kind: "GIFT_OFFER" | "GIFT_SHIPPED"; brand: string; lookbook: string | null };

/** ShopMy's one-off emails: a code was given, changed or removed, a Spotlight request, or a gift. Null for anything else. */
export function readNotice(m: { subject: string; html: string }): Notice | null {
  const text = toText(m.html), subject = m.subject.replace(/\s+/g, " ").trim();
  const merchant = /\bthe merchant, (.{1,80}?), (?:has|have|just|is)\b/i.exec(text)?.[1].trim();

  const gone = /^(.+?) (?:has )?(?:removed|deactivated) your code (\S+)/i.exec(subject);
  const goneCode = gone?.[2] ?? (/\bremoved the custom discount code\b/i.test(text) ? /\bremoved code (\S+)/i.exec(text)?.[1] : undefined);
  if (goneCode && (merchant || gone)) return { kind: "CODE_REMOVED", brand: merchant ?? gone![1], code: goneCode };

  // "The merchant, X, just assigned a custom discount code … YOUR CODE X10 10% off"
  if (merchant && /\bdiscount code\b/i.test(text)) {
    const c = new RegExp(`\\b(?:your|new|updated) (?:(?:new|updated|discount) )?code:? ([a-z0-9][\\w-]*) (${OFFER})`, "i").exec(text);
    if (c) return { kind: "CODE", brand: merchant, code: c[1], offer: c[2] };
  }

  if (/\bspotlight request\b/i.test(subject)) return { kind: "SPOTLIGHT", brand: /\bspotlight request from (.+)$/i.exec(subject)?.[1] ?? null };

  const offer = /^(.+?) gifting$/i.exec(subject);
  if (offer && /\bwould like to gift you\b/i.test(text)) return { kind: "GIFT_OFFER", brand: offer[1], lookbook: /\bfrom their lookbook: (.{1,120}?) ?\. check out\b/i.exec(text)?.[1] ?? null };
  const shipped = /^(.+?) has shipped your products?\b/i.exec(subject);
  if (shipped) return { kind: "GIFT_SHIPPED", brand: shipped[1], lookbook: /\bfrom the lookbook "\s*([^"]{1,120}?)\s*"/i.exec(text)?.[1] ?? null };
  return null;
}
