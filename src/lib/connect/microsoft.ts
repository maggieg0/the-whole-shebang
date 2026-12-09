import "server-only";
// Outlook mail + calendar through Microsoft Graph, read-only.
import type { FetchResult, RawEvent, RawMessage } from "./types";
import { findJoinLink } from "./joinlink";
import { MAX_MESSAGES, allDayDate, pool, syncWindow } from "./window";

const GRAPH = "https://graph.microsoft.com/v1.0";

async function ms<T>(token: string, url: string, prefer?: string): Promise<T> {
  const res = await fetch(url.startsWith("http") ? url : GRAPH + url, { headers: { authorization: `Bearer ${token}`, ...(prefer ? { prefer } : {}) } });
  if (!res.ok) throw new Error(`Microsoft ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<T>;
}

type MMsg = {
  id: string; subject?: string; bodyPreview?: string; body?: { content?: string }; receivedDateTime: string; importance?: string; isRead?: boolean;
  inferenceClassification?: "focused" | "other"; webLink?: string; flag?: { flagStatus?: string };
  from?: { emailAddress?: { name?: string; address?: string } }; internetMessageHeaders?: { name: string; value: string }[];
};

type MEvent = {
  id: string; subject?: string; isAllDay?: boolean; isCancelled?: boolean; showAs?: string; webLink?: string;
  start: { dateTime: string }; end: { dateTime: string }; location?: { displayName?: string; address?: { city?: string; state?: string } };
  responseStatus?: { response?: string };
  onlineMeeting?: { joinUrl?: string } | null; onlineMeetingUrl?: string | null; body?: { content?: string };
};

export async function fetchMicrosoft(token: string): Promise<FetchResult> {
  const warnings: string[] = [];
  const w = syncWindow();
  const select = "id,subject,bodyPreview,body,receivedDateTime,importance,isRead,inferenceClassification,webLink,flag,from,internetMessageHeaders";
  const url = `/me/mailFolders/inbox/messages?$top=${MAX_MESSAGES}&$orderby=receivedDateTime desc&$filter=receivedDateTime ge ${w.mailSince.toISOString()}&$select=${select}`;
  let raw: MMsg[] = [];
  try {
    raw = (await ms<{ value: MMsg[] }>(token, url, 'outlook.body-content-type="text"')).value;
  } catch {
    // Some tenants refuse internetMessageHeaders in a list; try without them.
    raw = (await ms<{ value: MMsg[] }>(token, url.replace(",internetMessageHeaders", ""), 'outlook.body-content-type="text"')).value;
  }
  const messages: RawMessage[] = raw.map((m) => {
    const headers: Record<string, string> = {};
    for (const h of m.internetMessageHeaders ?? []) headers[h.name.toLowerCase()] = h.value;
    return {
      externalId: m.id, url: m.webLink,
      fromName: m.from?.emailAddress?.name || m.from?.emailAddress?.address || "Unknown",
      fromEmail: (m.from?.emailAddress?.address || "").toLowerCase(),
      subject: m.subject || "(no subject)",
      text: (m.body?.content || m.bodyPreview || "").replace(/\s+/g, " ").slice(0, 4000),
      receivedAt: new Date(m.receivedDateTime),
      unread: !m.isRead,
      flagged: m.flag?.flagStatus === "flagged",
      highPriority: m.importance === "high",
      bulkHint: m.inferenceClassification === "other",
      headers,
    };
  });

  const events: RawEvent[] = [];
  try {
    const cals = (await ms<{ value: { id: string; name: string }[] }>(token, "/me/calendars?$select=id,name")).value;
    await pool(cals, 3, async (c) => {
      let next: string | undefined = `/me/calendars/${c.id}/calendarView?startDateTime=${w.eventsFrom.toISOString()}&endDateTime=${w.eventsTo.toISOString()}&$top=200&$select=id,subject,isAllDay,isCancelled,showAs,webLink,start,end,location,responseStatus,onlineMeeting,onlineMeetingUrl,body`;
      while (next) {
        const r: { value: MEvent[]; "@odata.nextLink"?: string } = await ms(token, next, 'outlook.timezone="UTC", outlook.body-content-type="text"');
        for (const e of r.value) {
          if (e.isCancelled || e.responseStatus?.response === "declined") continue;
          const join = findJoinLink(e.onlineMeeting?.joinUrl, e.onlineMeetingUrl, e.location?.displayName, e.body?.content);
          const loc = e.location?.address?.city ? [e.location.displayName, `${e.location.address.city}${e.location.address.state ? ", " + e.location.address.state : ""}`].filter(Boolean).join(", ") : e.location?.displayName;
          events.push({
            externalId: `${c.id}:${e.id}`, calendar: c.name, title: e.subject || "(busy)", location: loc || undefined,
            start: e.isAllDay ? allDayDate(new Date(e.start.dateTime + "Z")) : new Date(e.start.dateTime + "Z"), end: e.isAllDay ? allDayDate(new Date(e.end.dateTime + "Z")) : new Date(e.end.dateTime + "Z"), allDay: !!e.isAllDay, url: e.webLink, joinUrl: join?.url, joinLabel: join?.label,
          });
        }
        next = r["@odata.nextLink"];
      }
    });
  } catch (e) {
    warnings.push(`Calendar: ${(e as Error).message}`);
  }
  return { messages, events, warnings };
}
