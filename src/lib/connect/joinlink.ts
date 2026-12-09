// Finds the "join meeting" link (Zoom, Teams, Google Meet, Webex, GoTo) in a calendar invite.
const PATTERNS: [string, RegExp][] = [
  ["Zoom", /https:\/\/[\w.-]*zoom\.us\/(?:j|my|w|s|wc\/join)\/[^\s"'<>)\]]+/i],
  ["Teams", /https:\/\/teams\.(?:microsoft|live)\.com\/(?:l\/meetup-join|meet)\/[^\s"'<>)\]]+/i],
  ["Google Meet", /https:\/\/meet\.google\.com\/[a-z]{3,4}-[a-z]{4}-[a-z]{3,4}(?:\?[^\s"'<>)\]]*)?/i],
  ["Webex", /https:\/\/[\w.-]+\.webex\.com\/[^\s"'<>)\]]+/i],
  ["GoTo", /https:\/\/(?:meet\.goto\.com|global\.gotomeeting\.com\/join)\/[^\s"'<>)\]]+/i],
];

export type JoinLink = { url: string; label: string };

/** First meeting link found in the given texts, checked in order (dedicated fields first). */
export function findJoinLink(...texts: (string | null | undefined)[]): JoinLink | null {
  for (const t of texts) {
    if (!t) continue;
    const clean = t.replace(/&amp;/g, "&");
    for (const [label, re] of PATTERNS) {
      const m = clean.match(re);
      if (m) return { url: m[0].replace(/[.,;]+$/, ""), label };
    }
  }
  return null;
}
