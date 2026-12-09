"use client";
import { useRef, useState } from "react";
import { uploadFiles } from "@/app/files-actions";
import { ACCEPT, MAX_FILE } from "@/lib/files-shared";

/** Pick a screenshot, photo or PDF and it uploads right away. Works with the phone camera roll. */
export function FilePicker({ kind, ownerId, label = "Attach file" }: { kind: string; ownerId: string; label?: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <form ref={form} action={async (fd) => { setBusy(true); await uploadFiles(fd); setBusy(false); form.current?.reset(); }} className="inline-flex items-center gap-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="ownerId" value={ownerId} />
      <label className={`btn-ghost cursor-pointer text-xs ${busy ? "opacity-60" : ""}`}>
        {busy ? "Uploading…" : `+ ${label}`}
        <input type="file" name="file" multiple accept={ACCEPT} className="sr-only" disabled={busy}
          onChange={(e) => {
            const files = [...(e.currentTarget.files ?? [])];
            if (files.some((f) => f.size > MAX_FILE)) { setErr("Files can be up to 10 MB each."); e.currentTarget.value = ""; return; }
            setErr("");
            if (files.length) form.current?.requestSubmit();
          }} />
      </label>
      {err && <span className="text-[11px] text-burgundy">{err}</span>}
    </form>
  );
}
