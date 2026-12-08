export const PROVIDER_LABEL = { GOOGLE: "Gmail", MICROSOFT: "Outlook", ICLOUD: "iCloud" } as const;

export function ago(d: Date | null | undefined) {
  if (!d) return "never";
  const m = Math.round((Date.now() - d.getTime()) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} hr ago` : `${Math.round(h / 24)} days ago`;
}
