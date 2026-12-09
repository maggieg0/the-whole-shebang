import { FileText, Image as ImageIcon, Paperclip } from "lucide-react";
import { deleteFile } from "@/app/files-actions";
import { filesFor, sizeLabel, type FileKind, type FileMeta } from "@/lib/files";
import { getUser } from "@/lib/auth";
import { FilePicker } from "./FilePicker";

function FileLink({ f }: { f: FileMeta }) {
  const Icon = f.mime === "application/pdf" ? FileText : f.mime.startsWith("image/") ? ImageIcon : Paperclip;
  return (
    <a href={`/api/files/${f.id}`} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 rounded-md bg-champagne/50 px-1.5 py-0.5 text-[11px] text-mocha hover:text-rosewood">
      <Icon className="h-3 w-3 shrink-0" /><span className="truncate">{f.name}</span>
    </a>
  );
}

/** Inline chips to open attached files (e.g. a shipping label at the drop-off counter). */
export async function FileChips({ owners }: { owners: { kind: FileKind; id: string | null | undefined }[] }) {
  const user = await getUser();
  if (!user) return null;
  const files = await filesFor(user.id, owners);
  if (!files.length) return null;
  return <span className="mt-1 flex flex-wrap gap-1">{files.map((f) => <FileLink key={f.id} f={f} />)}</span>;
}

/** Full file manager for one thing: list, open, remove, and add more. */
export async function Files({ kind, ownerId, also = [], label }: { kind: FileKind; ownerId: string; also?: { kind: FileKind; id: string | null | undefined }[]; label?: string }) {
  const user = await getUser();
  if (!user) return null;
  const files = await filesFor(user.id, [{ kind, id: ownerId }, ...also]);
  return (
    <div className="space-y-1.5">
      <span className="label">Reference files</span>
      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-2">
              <FileLink f={f} /><span className="text-[11px] text-taupe">{sizeLabel(f.size)}</span>
              <form action={deleteFile}><input type="hidden" name="id" value={f.id} /><button className="btn-danger text-[11px]" aria-label={`Remove ${f.name}`}>Remove</button></form>
            </li>
          ))}
        </ul>
      )}
      <FilePicker kind={kind} ownerId={ownerId} label={label} />
      <p className="text-[11px] text-taupe">Screenshots, photos or PDFs, up to 10 MB each. Only you can open them.</p>
    </div>
  );
}
