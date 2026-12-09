import "server-only";
// Gmail + Google Calendar, read-only.
import type { FetchResult, RawEvent, RawMessage } from "./types";
import { findJoinLink } from "./joinlink";
import { MAX_MESSAGES, MAIL_DAYS_BACK, dateOnly, parseFrom, pool, syncWindow } from "./window";

type Part = { mimeType?: string; body?: { data?: string }; parts?: Part[] };
type GMessage = { id: string; threadId: string; labelIds?: string[]; snippet?: string; internalDate: string; payload: Part & { headers: { name: string; value: string }[] } };

async function g<T>(token: string, url: string): Promise<T> {
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Google ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<T>;
}

function textOf(p: Part): string {
  if (p.mimeType === "text/plain" && p.body?.data) return Buffer.from(p.body.data, "base64url").toString("utf8");
  for (const c of p.parts ?? []) { const t = textOf(c); if (t) return t; }
  if (p.mimeType === "text/html" && p.body?.data) return Buffer.from(p.body.data, "base64url").toString("utf8").replace(/<style[\s\S]*?<\/style>|<[^>]+>/g, " ").replace(/&nbsp;/g, " ");
  return "";
}

export async function fetchGoogle(token: string, email: string): Promise<FetchResult> {
  const warnings: string[] = [];
  const w = syncWindow();
  // Gmail's own tabs already sort out promos and social; skip them at the source.
  const q = `in:inbox newer_than:${MAIL_DAYS_BACK}d -category:promotions -category:social -category:forums`;
  const list = await g<{ messages?: { id: string }[] }>(token, `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${MAX_MESSAGES}&q=${encodeURIComponent(q)}`);
  const full = await pool(list.messages ?? [], 8, (m) => g<GMessage>(token, `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=full`).catch(() => null));
  const messages: RawMessage[] = [];
  for (const m of full) {
    if (!m) continue;
    const headers: Record<string, string> = {};
    for (const h of m.payload.headers) headers[h.name.toLowerCase()] = h.value;
    const from = parseFrom(headers.from ?? "");
    const labels = m.labelIds ?? [];
    messages.push({
      externalId: m.id,
      url: `https://mail.google.com/mail/u/${encodeURIComponent(email)}/#all/${m.threadId}`,
      fromName: from.name, fromEmail: from.email,
      subject: headers.subject ?? "(no subject)",
      text: (textOf(m.payload) || m.snippet || "").replace(/\s+/g, " ").slice(0, 4000),
      receivedAt: new Date(Number(m.internalDate)),
      unread: labels.includes("UNREAD"),
      flagged: labels.includes("STARRED"),
      importantHint: labels.includes("IMPORTANT"),
      bulkHint: labels.includes("CATEGORY_UPDATES"),
      headers,
    });
  }

  const events: RawEvent[] = [];
  try {
    const cals = await g<{ items: { id: string; summary: string; selected?: boolean; hidden?: boolean }[] }>(token, "https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader");
    const keep = cals.items.filter((c) => !c.hidden && c.selected !== false && !/#(holiday|contacts)@group\.v\.calendar\.google\.com$/.test(c.id));
    await pool(keep, 4, async (c) => {
      const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(c.id)}/events?singleEvents=true&orderBy=startTime&maxResults=250&timeMin=${w.eventsFrom.toISOString()}&timeMax=${w.eventsTo.toISOString()}`;
      type GE = { id: string; status?: string; summary?: string; location?: string; description?: string; hangoutLink?: string; conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] }; htmlLink?: string; start: { date?: string; dateTime?: string }; end: { date?: string; dateTime?: string }; attendees?: { self?: boolean; responseStatus?: string }[] };
      const r = await g<{ items: GE[] }>(token, url);
      for (const e of r.items) {
        if (e.status === "cancelled") continue;
        if (e.attendees?.some((a) => a.self && a.responseStatus === "declined")) continue;
        const allDay = !!e.start.date;
        const video = e.conferenceData?.entryPoints?.find((p) => p.entryPointType === "video")?.uri;
        const join = findJoinLink(video, e.hangoutLink, e.location, e.description);
        events.push({
          externalId: `${c.id}:${e.id}`, calendar: c.summary, title: e.summary || "(busy)", location: e.location || undefined,
          start: allDay ? dateOnly(e.start.date!) : new Date(e.start.dateTime!),
          end: allDay ? dateOnly(e.end.date!) : new Date(e.end.dateTime!),
          allDay, url: e.htmlLink, joinUrl: join?.url, joinLabel: join?.label,
        });
      }
    });
  } catch (e) {
    warnings.push(`Calendar: ${(e as Error).message}`);
  }
  return { messages, events, warnings };
}
