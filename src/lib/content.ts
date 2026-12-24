import type { ContentItem, ContentStatus } from "@prisma/client";

/** The content pipeline, in order. Every page that shows a stage reads its name from here. */
export const CONTENT_STAGES: { status: ContentStatus; label: string; tone: string }[] = [
  { status: "IDEA", label: "Ideas", tone: "bg-linen text-mocha" },
  { status: "VIDEOED", label: "Videoed", tone: "bg-champagne text-mocha" },
  { status: "READY", label: "Edited & ready", tone: "bg-mist text-olive" },
  { status: "SCHEDULED", label: "Scheduled", tone: "bg-blush text-burgundy" },
  { status: "POSTED", label: "Posted", tone: "bg-eucalyptus text-linen" },
];

export const contentStage = (status: ContentStatus) => CONTENT_STAGES.find((s) => s.status === status)!;

/** Where a posted video should end up. Each posted item has these to check off. */
export const POST_TO = ["TikTok", "Instagram", "Facebook", "YouTube", "Pinterest"];

/** Posted, with every platform checked off: it leaves the pipeline and lives in The Archive. */
export const inArchive = (i: Pick<ContentItem, "status" | "postedTo">) => i.status === "POSTED" && POST_TO.every((p) => i.postedTo.includes(p));
