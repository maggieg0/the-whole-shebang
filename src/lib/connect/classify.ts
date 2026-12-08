// Decides what in an inbox deserves a place in the daily brief:
// promos and newsletters are dropped, deadlines are pulled out of the text,
// and mail from real people that needs a fast reply is marked urgent.
import type { RawMessage } from "./types";

export type Kind = "promo" | "automated" | "person";
export type Verdict = { kind: Kind; urgent: boolean; urgentWhy?: string; dueDate?: Date; duePhrase?: string };

const AUTOMATED_SENDER = /^(no-?reply|do-?not-?reply|donotreply|notifications?|alerts?|mailer(-daemon)?|bounce|auto(mated)?|system|support|billing|statements?|receipts?|orders?|shipping|account(s)?|service|info|updates?|news(letter)?s?|hello|hi|team|marketing|promo(tions)?|offers|deals|rewards|digest|community)([.+_-].*)?@/i;
const PROMO_SUBJECT = /(\d+\s?% off|\bsale\b|\bdeals?\b|free shipping|limited[- ]time|exclusive|last chance|flash|\bsave\b|\bshop\b|new arrivals|just dropped|webinar|newsletter|digest|\bcoupon\b|\bpromo\b|black friday|cyber monday|gift guide|you('ll)? love|don't miss|recommended for you|members only)/i;
const TRANSACTIONAL = /(payment|bill\b|statement|invoice|balance|autopay|renew|renewal|expir|appointment|reservation|check-?in|registration|tax|application|enroll|deadline|subscription|policy|premium|tuition|jury|dmv|license|passport|registration|lease|rent\b|due)/i;

export function kindOf(m: RawMessage): Kind {
  const h = m.headers;
  const bulkHeader = !!(h["list-unsubscribe"] || h["list-id"] || h["x-mailchimp-campaign-id"] || h["x-campaign"] || /bulk|list|junk/i.test(h["precedence"] ?? ""));
  if (PROMO_SUBJECT.test(m.subject) && (bulkHeader || m.bulkHint || AUTOMATED_SENDER.test(m.fromEmail))) return "promo";
  if (bulkHeader && !TRANSACTIONAL.test(m.subject)) return "promo";
  if (bulkHeader || m.bulkHint || AUTOMATED_SENDER.test(m.fromEmail) || /auto-(generated|replied)/i.test(h["auto-submitted"] ?? "")) return "automated";
  return "person";
}

// ---------- dates ----------

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const TZ = () => process.env.APP_TIMEZONE || "America/Chicago";

/** A moment -> that calendar day in the app time zone, as midnight UTC. */
export function localDay(d: Date) {
  const s = new Intl.DateTimeFormat("en-CA", { timeZone: TZ(), year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return new Date(`${s}T00:00:00.000Z`);
}
const plus = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const ymd = (y: number, m: number, d: number) => {
  const r = new Date(Date.UTC(y, m, d));
  return r.getUTCMonth() === m && r.getUTCDate() === d ? r : null;
};
/** No year given: pick the one that puts the date nearest after (or just before) the email. */
function withYear(base: Date, m: number, d: number) {
  const y = base.getUTCFullYear();
  for (const yy of [y, y + 1]) { const r = ymd(yy, m, d); if (r && r >= plus(base, -45)) return r; }
  return ymd(y, m, d);
}

const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const DAY_RE = "(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?";
const DATE_PATTERNS: { re: RegExp; get: (m: RegExpExecArray, base: Date) => Date | null }[] = [
  { re: /^(today|tonight|eod|cob|end of (?:the )?(?:business )?day|close of business)\b/i, get: (_, b) => b },
  { re: /^tomorrow\b/i, get: (_, b) => plus(b, 1) },
  { re: /^end of (?:the |this )?week\b/i, get: (_, b) => plus(b, (5 - b.getUTCDay() + 7) % 7) },
  { re: /^end of (?:the |this )?month\b/i, get: (_, b) => new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + 1, 0)) },
  { re: /^(\d{4})-(\d{2})-(\d{2})\b/, get: (m) => ymd(+m[1], +m[2] - 1, +m[3]) },
  { re: new RegExp(`^(?:${DAY_RE},?\\s+)?${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, "i"), get: (m, b) => {
    const mo = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()); const d = +m[3];
    return m[4] ? ymd(+m[4], mo, d) : withYear(b, mo, d);
  } },
  { re: new RegExp(`^(?:${DAY_RE},?\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}(?:,?\\s+(\\d{4}))?\\b`, "i"), get: (m, b) => {
    const mo = MONTHS.indexOf(m[3].slice(0, 3).toLowerCase()); const d = +m[2];
    return m[4] ? ymd(+m[4], mo, d) : withYear(b, mo, d);
  } },
  { re: new RegExp(`^(?:${DAY_RE},?\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?(?![\\d/])`, "i"), get: (m, b) => {
    const mo = +m[2] - 1; const d = +m[3]; if (mo < 0 || mo > 11) return null;
    if (!m[4]) return withYear(b, mo, d);
    const y = m[4].length === 2 ? 2000 + +m[4] : +m[4];
    return ymd(y, mo, d);
  } },
  { re: new RegExp(`^(?:(this|next)\\s+)?${DAY_RE}\\b`, "i"), get: (m, b) => {
    const target = DAYS.indexOf(m[2].slice(0, 3).toLowerCase());
    let diff = (target - b.getUTCDay() + 7) % 7;
    if (m[1]?.toLowerCase() === "next" && diff === 0) diff = 7;
    return plus(b, diff);
  } },
];

const TRIGGER = /\b(due(?: date)?(?: on| by)?|deadline(?: is| of)?|no later than|submit(?:ted)? by|turn(?:ed)? in by|rsvp(?: by)?|register by|sign up by|respond by|reply by|response needed by|needed by|need (?:it|this|these|them) by|expires?(?: on)?|expiring(?: on)?|renew(?:al)? by|pay by|last day(?: to [a-z ]{1,20})?(?: is)?|before|by|until|ends?|closes?)\b[\s:,-]*(?:the\s|on\s|at\s)?/gi;
const WEAK_TRIGGERS = /^(by|before|until|ends?|closes?)\b/i;

/** Drop quoted replies and signatures so old threads don't produce stale deadlines. */
function freshText(t: string) {
  const cut = t.search(/(\bOn .{5,80} wrote:|-----Original Message-----|\bFrom: .{3,80} Sent: |________________________________)/);
  return (cut > 0 ? t.slice(0, cut) : t).slice(0, 2500);
}

export function findDeadline(subject: string, body: string, receivedAt: Date, opts: { strict?: boolean } = {}): { date: Date; phrase: string } | null {
  const base = localDay(receivedAt);
  const text = `${subject}. ${freshText(body)}`;
  TRIGGER.lastIndex = 0;
  for (let t = TRIGGER.exec(text); t; t = TRIGGER.exec(text)) {
    if (opts.strict && WEAK_TRIGGERS.test(t[1])) continue;
    const rest = text.slice(t.index + t[0].length, t.index + t[0].length + 50);
    for (const p of DATE_PATTERNS) {
      const m = p.re.exec(rest);
      if (!m) continue;
      // "by 5" or "before the meeting" etc. won't match a pattern; plain weekday after "by" needs care: "by Friday" is fine.
      const date = p.get(m, base);
      if (!date) break;
      if (date < plus(base, -1) || date > plus(base, 120)) break;
      const phrase = text.slice(t.index, t.index + t[0].length + m[0].length).trim();
      return { date, phrase };
    }
  }
  return null;
}

// ---------- urgency ----------

const URGENT_WORDS = /\b(urgent|asap|a\.s\.a\.p|time[- ]sensitive|immediately|emergency|action (?:required|needed)|response (?:required|needed)|need(?:ed)? (?:today|asap|by eod)|eod|end of (?:the )?day|right away|high priority|critical|important)\b/i;
const ASKS = /\b(please (?:reply|respond|confirm|let me know|advise|review|approve|sign|call)|can you|could you|would you|let me know|need (?:you|your)|waiting (?:on|for) (?:you|your)|following up|follow(?:ing)? up|checking in|any update|thoughts\?|call me)\b/i;

export function classify(m: RawMessage, now = new Date()): Verdict | null {
  const kind = kindOf(m);
  const strict = kind !== "person";
  let due = findDeadline(m.subject, m.text, m.receivedAt, { strict });
  if (due && kind !== "person" && !TRANSACTIONAL.test(`${m.subject} ${due.phrase}`)) due = null;
  if (kind === "promo" && due && PROMO_SUBJECT.test(m.subject)) due = null;

  let urgent = false;
  let why: string | undefined;
  const ageDays = (now.getTime() - m.receivedAt.getTime()) / 86_400_000;
  if (kind === "person" && !m.answered && ageDays <= 5) {
    const h = m.headers;
    const headerHigh = /high|urgent/i.test(h["importance"] ?? "") || /^[12]\b/.test(h["x-priority"] ?? "") || /urgent/i.test(h["priority"] ?? "");
    if (m.highPriority || headerHigh) { urgent = true; why = "Marked high priority"; }
    else if (URGENT_WORDS.test(m.subject)) { urgent = true; why = "Says it's urgent"; }
    else if (m.flagged) { urgent = true; why = "You flagged it"; }
    else if (due && due.date <= plus(localDay(now), 2)) { urgent = true; why = "Due very soon"; }
    else if (URGENT_WORDS.test(freshText(m.text).slice(0, 600))) { urgent = true; why = "Says it's urgent"; }
    else if (m.unread && ageDays <= 3 && (m.importantHint || m.highPriority) && ASKS.test(`${m.subject} ${freshText(m.text).slice(0, 800)}`)) { urgent = true; why = "Asks you for something"; }
  }
  if (!urgent && !due) return null;
  return { kind, urgent, urgentWhy: why, dueDate: due?.date, duePhrase: due?.phrase };
}
