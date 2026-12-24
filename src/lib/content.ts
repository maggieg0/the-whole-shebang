import type { ContentItem, ContentStatus } from "@prisma/client";
import { today } from "./format";

/** The content pipeline, in order. Every page that shows a stage reads its name from here. */
export const CONTENT_STAGES: { status: ContentStatus; label: string; tone: string }[] = [
  { status: "IDEA", label: "Ideas", tone: "bg-linen text-mocha" },
  { status: "VIDEOED", label: "Videoed", tone: "bg-champagne text-mocha" },
  { status: "READY", label: "Edited & ready", tone: "bg-mist text-olive" },
  { status: "SCHEDULED", label: "Scheduled", tone: "bg-blush text-burgundy" },
  { status: "POSTED", label: "Posted", tone: "bg-eucalyptus text-linen" },
];

/** A gifted package's video waits under Brand Gifting until it's filmed, not under Ideas. */
export const GIFTED_LABEL = "Brand Gifting";
export const stagesFor = (item?: Pick<ContentItem, "giftId">) => (item?.giftId ? CONTENT_STAGES.map((s) => (s.status === "IDEA" ? { ...s, label: GIFTED_LABEL } : s)) : CONTENT_STAGES);
export const isIdea = (i: Pick<ContentItem, "status" | "giftId">) => i.status === "IDEA" && !i.giftId;

export const contentStage = (status: ContentStatus) => CONTENT_STAGES.find((s) => s.status === status)!;

/** Not edited yet, so its day on the calendar is only a plan. */
export const isPenciled = (status: ContentStatus) => status === "IDEA" || status === "VIDEOED";

/** Where a posted video should end up. Each posted item has these to check off. */
export const POST_TO = ["TikTok", "Instagram", "Facebook", "YouTube", "Pinterest"];

/** Posted items need a real date for The Archive: today, unless an earlier one is already set. */
export function postDate(status: ContentStatus, date: Date | null) {
  return status === "POSTED" && (!date || date > today()) ? today() : date;
}

/** Posted, with every platform checked off: it leaves the pipeline and lives in The Archive. */
export const inArchive = (i: Pick<ContentItem, "status" | "postedTo">) => i.status === "POSTED" && POST_TO.every((p) => i.postedTo.includes(p));
