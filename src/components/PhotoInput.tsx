"use client";
import { useState } from "react";

/** Picks a photo, shrinks it to at most 1600px in the browser, and sends it as a hidden data URL. */
export function PhotoInput({ name = "photo", label = "Add a photo" }: { name?: string; label?: string }) {
  const [data, setData] = useState("");
  const [busy, setBusy] = useState(false);
  async function pick(file?: File) {
    if (!file) return setData("");
    setBusy(true);
    try {
      const img = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      setData(c.toDataURL("image/jpeg", 0.82));
    } finally { setBusy(false); }
  }
  return (
    <div className="flex items-center gap-3">
      <label className="btn-soft cursor-pointer text-xs">
        {busy ? "Preparing…" : data ? "Change photo" : label}
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {data && <img src={data} alt="" className="h-12 w-12 rounded-lg object-cover" />}
      {data && <button type="button" className="btn-ghost text-xs" onClick={() => setData("")}>Remove</button>}
      <input type="hidden" name={name} value={data} />
    </div>
  );
}
