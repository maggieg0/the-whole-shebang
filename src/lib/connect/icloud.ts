import "server-only";
// iCloud Mail (IMAP) and iCloud Calendar (CalDAV), using an app-specific password.
import { ImapFlow, type MessageStructureObject } from "imapflow";
import { createDAVClient } from "tsdav";
import ICAL from "ical.js";
import type { FetchResult, RawEvent, RawMessage } from "./types";
import { findJoinLink } from "./joinlink";
import { MAX_MESSAGES, dateOnly, syncWindow } from "./window";

const HEADER_NAMES = ["list-unsubscribe", "list-id", "precedence", "importance", "x-priority", "priority", "auto-submitted", "x-mailchimp-campaign-id", "x-campaign"];

function imap(email: string, appPassword: string) {
  return new ImapFlow({
    host: "imap.mail.me.com", port: 993, secure: true,
    auth: { user: email, pass: appPassword },
    logger: false, socketTimeout: 30_000,
  });
}

/** Checks the password works before we save it. Throws a friendly error if not. */
export async function testICloud(email: string, appPassword: string) {
  const c = imap(email, appPassword);
  try {
    await c.connect();
  } catch {
    throw new Error("iCloud didn't accept that. Check the email is your @icloud.com (or @me.com) address and the password is an app-specific password (it looks like abcd-efgh-ijkl-mnop).");
  } finally {
    await c.logout().catch(() => {});
  }
}

function findText(node: MessageStructureObject | undefined, type: string): string | undefined {
  if (!node) return;
  if (node.type === type && node.disposition !== "attachment") return node.part || "1";
  for (const c of node.childNodes ?? []) { const p = findText(c, type); if (p) return p; }
}

async function readStream(s: NodeJS.ReadableStream, max = 20_000) {
  let out = "";
  for await (const chunk of s) { out += chunk.toString(); if (out.length > max) break; }
  return out;
}

function parseHeaders(buf?: Buffer) {
  const out: Record<string, string> = {};
  if (!buf) return out;
  const text = buf.toString("utf8").replace(/\r?\n[ \t]+/g, " ");
  for (const line of text.split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i > 0) out[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  return out;
}

async function fetchMail(email: string, appPassword: string): Promise<RawMessage[]> {
  const c = imap(email, appPassword);
  await c.connect();
  const lock = await c.getMailboxLock("INBOX");
  const out: RawMessage[] = [];
  try {
    const uids = (await c.search({ since: syncWindow().mailSince }, { uid: true })) || [];
    const recent = uids.slice(-MAX_MESSAGES);
    if (!recent.length) return out;
    const rows: { uid: number; env: NonNullable<Awaited<ReturnType<typeof c.fetchOne>>> | false }[] = [];
    for await (const m of c.fetch(recent, { uid: true, envelope: true, flags: true, internalDate: true, bodyStructure: true, headers: HEADER_NAMES }, { uid: true })) {
      rows.push({ uid: m.uid, env: m });
    }
    for (const { uid, env: m } of rows) {
      if (!m) continue;
      let text = "";
      const part = findText(m.bodyStructure, "text/plain") ?? findText(m.bodyStructure, "text/html");
      if (part) {
        try {
          const dl = await c.download(String(uid), part, { uid: true, maxBytes: 20_000 });
          if (dl.content) text = await readStream(dl.content);
          if (!findText(m.bodyStructure, "text/plain")) text = text.replace(/<style[\s\S]*?<\/style>|<[^>]+>/g, " ").replace(/&nbsp;/g, " ");
        } catch { /* body is optional */ }
      }
      const from = m.envelope?.from?.[0];
      const flags = m.flags ?? new Set<string>();
      const received = new Date(m.internalDate ?? m.envelope?.date ?? Date.now());
      out.push({
        externalId: `${uid}:${m.envelope?.messageId ?? ""}`,
        url: "https://www.icloud.com/mail/",
        fromName: from?.name || from?.address || "Unknown",
        fromEmail: (from?.address || "").toLowerCase(),
        subject: m.envelope?.subject || "(no subject)",
        text: text.replace(/\s+/g, " ").slice(0, 4000),
        receivedAt: received,
        unread: !flags.has("\\Seen"),
        answered: flags.has("\\Answered"),
        flagged: flags.has("\\Flagged"),
        headers: parseHeaders(m.headers),
      });
    }
  } finally {
    lock.release();
    await c.logout().catch(() => {});
  }
  return out;
}

function eventsFromIcs(ics: string, calendar: string, from: Date, to: Date, idBase: string): RawEvent[] {
  const out: RawEvent[] = [];
  const comp = new ICAL.Component(ICAL.parse(ics));
  for (const tz of comp.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(tz);
  const vevents = comp.getAllSubcomponents("vevent");
  const exceptions = vevents.filter((v) => v.hasProperty("recurrence-id"));
  for (const v of vevents) {
    if (v.hasProperty("recurrence-id")) continue;
    const ev = new ICAL.Event(v, { strictExceptions: true });
    for (const x of exceptions) if (x.getFirstPropertyValue("uid") === ev.uid) ev.relateException(x);
    if (String(v.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED") continue;
    const join = findJoinLink(String(v.getFirstPropertyValue("url") ?? ""), v.getFirstPropertyValue("location") as string, v.getFirstPropertyValue("description") as string, String(v.getFirstPropertyValue("x-apple-structured-location") ?? ""));
    const push = (start: ICAL.Time, end: ICAL.Time, title: string, location: string | undefined, key: string) => {
      const allDay = start.isDate;
      const s = allDay ? dateOnly(start.toString()) : start.toJSDate();
      const e = allDay ? dateOnly(end.toString()) : end.toJSDate();
      if (e <= from || s >= to) return;
      out.push({ externalId: `${idBase}:${key}`, calendar, title: title || "(busy)", location: location || undefined, start: s, end: e, allDay, joinUrl: join?.url, joinLabel: join?.label });
    };
    if (!ev.isRecurring()) {
      push(ev.startDate, ev.endDate, ev.summary, ev.location, ev.uid);
      continue;
    }
    const it = ev.iterator();
    for (let next = it.next(), n = 0; next && n < 500; next = it.next(), n++) {
      const d = ev.getOccurrenceDetails(next);
      if (d.startDate.toJSDate() >= to) break;
      push(d.startDate, d.endDate, d.item.summary, d.item.location, `${ev.uid}:${next.toString()}`);
    }
  }
  return out;
}

async function fetchCalendar(email: string, appPassword: string): Promise<RawEvent[]> {
  const w = syncWindow();
  const client = await createDAVClient({
    serverUrl: "https://caldav.icloud.com", credentials: { username: email, password: appPassword },
    authMethod: "Basic", defaultAccountType: "caldav",
  });
  const cals = (await client.fetchCalendars()).filter((c) => !c.components || c.components.includes("VEVENT"));
  const out: RawEvent[] = [];
  for (const cal of cals) {
    const name = typeof cal.displayName === "string" ? cal.displayName : "iCloud";
    const objs = await client.fetchCalendarObjects({ calendar: cal, timeRange: { start: w.eventsFrom.toISOString(), end: w.eventsTo.toISOString() } });
    for (const o of objs) {
      if (!o.data) continue;
      try { out.push(...eventsFromIcs(o.data, name, w.eventsFrom, w.eventsTo, `${cal.url}${o.url}`)); } catch { /* skip a broken event */ }
    }
  }
  return out;
}

export async function fetchICloud(email: string, appPassword: string): Promise<FetchResult> {
  const warnings: string[] = [];
  const messages = await fetchMail(email, appPassword);
  let events: RawEvent[] = [];
  try { events = await fetchCalendar(email, appPassword); } catch (e) { warnings.push(`Calendar: ${(e as Error).message}`); }
  return { messages, events, warnings };
}

export { eventsFromIcs as _eventsFromIcs };
