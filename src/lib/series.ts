import type { Prisma, Series, SeriesKind, SeriesStatus } from "@prisma/client";
import { db } from "./db";
import { str } from "./format";

export const SERIES_KIND: Record<SeriesKind, string> = { SERIES: "Series", PROJECT: "Long-term project" };

/** In the order they're listed: what you're working on first, finished last. */
export const SERIES_STATUS: { status: SeriesStatus; label: string; tone: string }[] = [
  { status: "ACTIVE", label: "In progress", tone: "bg-eucalyptus text-linen" },
  { status: "PLANNING", label: "Planning", tone: "bg-champagne text-mocha" },
  { status: "PAUSED", label: "Paused", tone: "bg-linen text-mocha" },
  { status: "DONE", label: "Finished", tone: "bg-mist text-olive" },
];
export const seriesStatus = (status: SeriesStatus) => SERIES_STATUS.find((s) => s.status === status)!;

/** Everything a series page needs: its content, and its prep to-dos with the next one due first. */
const include = {
  content: { orderBy: [{ publishDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }] },
  tasks: { orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }, { createdAt: "asc" }] },
} satisfies Prisma.SeriesInclude;

const rank = (s: Series) => SERIES_STATUS.findIndex((x) => x.status === s.status);

export async function loadSeries(userId: string) {
  const all = await db.series.findMany({ where: { userId }, include, orderBy: [{ targetDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }] });
  return all.sort((a, b) => rank(a) - rank(b));
}
export type FullSeries = Awaited<ReturnType<typeof loadSeries>>[number];

export const loadOneSeries = (userId: string, id: string) => db.series.findFirst({ where: { id, userId }, include });

/** Splits a series into what's still to prepare and what's been done. */
export function seriesProgress(s: FullSeries) {
  return {
    toPrepare: s.tasks.filter((t) => !t.done),
    prepared: s.tasks.filter((t) => t.done).sort((a, b) => (b.doneAt?.getTime() ?? 0) - (a.doneAt?.getTime() ?? 0)),
    ideas: s.content.filter((c) => c.status === "IDEA"),
    inWork: s.content.filter((c) => c.status !== "IDEA" && c.status !== "POSTED"),
    posted: s.content.filter((c) => c.status === "POSTED"),
  };
}

/** The series picked in a form, or null when it's blank or not hers. */
export async function ownSeriesId(userId: string, value: FormDataEntryValue | null) {
  const id = str(value);
  if (!id) return null;
  return (await db.series.findFirst({ where: { id, userId }, select: { id: true } }))?.id ?? null;
}
