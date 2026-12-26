import { contentNumber } from "@/lib/content";

/** A content item's permanent number, in front of its title. Plain takes the color of the text around it. */
export function ContentNumber({ n, plain }: { n: number | null | undefined; plain?: boolean }) {
  return n ? <span className={`num mr-1.5 text-[0.85em] font-semibold not-italic ${plain ? "" : "text-rosewood"}`}>{contentNumber(n)}</span> : null;
}
