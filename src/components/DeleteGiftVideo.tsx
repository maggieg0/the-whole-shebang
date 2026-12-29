"use client";
import { useState } from "react";
import type { GiftVideo } from "@prisma/client";
import { skipGiftVideo } from "@/app/(app)/content/actions";

/** Deletes a gifted video she's decided not to make, after one "are you sure". The package's other video stays. */
export function DeleteGiftVideo({ giftId, video, label = "Delete", then }: { giftId: string; video: GiftVideo; label?: string; then: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" onClick={() => setAsking(true)} className="btn-danger">{label}</button>;
  return (
    <form action={skipGiftVideo} className="w-full rounded-lg bg-blush/50 p-2">
      <input type="hidden" name="giftId" value={giftId} />
      <input type="hidden" name="video" value={video} />
      <p role="alert" className="mb-2 text-xs text-burgundy">Delete the {video === "UNBOXING" ? "unboxing" : "using / wearing"} video? {then}</p>
      <div className="flex gap-2">
        <button className="btn py-1 text-xs">Delete it</button>
        <button type="button" onClick={() => setAsking(false)} className="btn-soft py-1 text-xs">Keep it</button>
      </div>
    </form>
  );
}
