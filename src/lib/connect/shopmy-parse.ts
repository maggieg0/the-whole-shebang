// Finds the week and its totals in a ShopMy weekly email. Returns null rather than guess.

export type ShopMyWeek = { start: Date; end: Date; clicks: number; orders: number; salesCents: number | null; commissionCents: number; bonusCents: number };

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const DAY = 86_400_000;

function toText(html: string) {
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
