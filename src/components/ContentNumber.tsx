import { contentNumber } from "@/lib/content";

/** A content item's permanent number, in front of its title. Plain takes the color of the text around it; ownLine puts it above the title on a phone. */
export function ContentNumber({ n, plain, ownLine }: { n: number | null | undefined; plain?: boolean; ownLine?: boolean }) {
  return n ? <span className={`num mr-1.5 text-[0.85em] font-semibold not-italic ${plain ? "" : "text-rosewood"} ${ownLine ? "max-sm:block" : ""}`}>{contentNumber(n)}</span> : null;
}
