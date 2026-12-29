"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import type { ContentItem, GiftVideo } from "@prisma/client";
import { deleteContent, moveToBundle, skipGiftVideo, updateContent } from "@/app/(app)/content/actions";
import { stagesFor } from "@/lib/content";
import { shortDate } from "@/lib/format";
import { ContentFields } from "./ContentFields";
import { ContentNumber } from "./ContentNumber";
import { Icon } from "./Icon";
import { PostedChecklist } from "./PostedChecklist";

export type PopupItem = ContentItem & { gift: { brand: string; items: string | null; deliveredDate: Date | null; postBy: Date | null } | null };
type Choice = { id: string; title: string };

const VIDEO: Record<GiftVideo, string> = { UNBOXING: "Unboxing video", USING: "Using / wearing video" };
const Open = createContext<(id: string) => void>(() => {});

/** Anything on the pipeline that opens an item's popup when it's tapped. */
export function OpenItem({ id, className = "", children }: { id: string; className?: string; children: React.ReactNode }) {
  const open = useContext(Open);
  return <button type="button" aria-haspopup="dialog" onClick={() => open(id)} className={`block w-full cursor-pointer text-left ${className}`}>{children}</button>;
}

/** Wrap the pipeline in this. Tapping an item shows all its details over the page, and /content?item=<id> opens straight to one. */
export function ContentPopups({ items, series, bundles, children }: { items: PopupItem[]; series: Choice[]; bundles: Choice[]; children: React.ReactNode }) {
  const [openId, setOpenId] = useState(useSearchParams().get("item"));
  const item = items.find((i) => i.id === openId);
  function close() {
    setOpenId(null);
    // So a refresh doesn't bring it back.
    if (new URLSearchParams(window.location.search).has("item")) window.history.replaceState(null, "", "/content");
  }
  return (
    <Open.Provider value={setOpenId}>
      {children}
      {item && <Popup key={item.id} item={item} series={series} bundles={bundles} close={close} />}
    </Open.Provider>
  );
}

function Popup({ item, series, bundles, close }: { item: PopupItem; series: Choice[]; bundles: Choice[]; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [changed, setChanged] = useState(false);
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    dialog.current?.showModal();
    // The page behind stays put while the popup scrolls.
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = ""; };
  }, []);

  const tryClose = () => (changed ? setAsking(true) : close());

  /** Runs an action, then closes. If it doesn't go through, the popup stays open with everything still typed in. */
  const run = (action: (form: FormData) => Promise<void>, form: FormData) => {
    setFailed(false);
    startSaving(async () => {
      try {
        await action(form);
      } catch (e) {
        if (String((e as { digest?: string })?.digest).startsWith("NEXT_REDIRECT")) { close(); throw e; } // off to "Where is it posted?"
        setFailed(true);
        return;
      }
      close();
    });
  };
  // Not the form's action prop: React empties a form's boxes after that, even when saving failed.
  const onSubmit = (action: (form: FormData) => Promise<void>) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const stage = (e.nativeEvent as SubmitEvent).submitter?.dataset.stage;
    if (stage) form.set("status", stage);
    run(action, form);
  };
  function remove() {
    const form = new FormData();
    form.set("id", item.id);
    run(deleteContent, form);
  }
  function skip() {
    const form = new FormData();
    form.set("giftId", item.giftId!);
    form.set("video", item.giftVideo!);
    run(skipGiftVideo, form);
  }
  // Deleting a gifted video can mean two things once it's filmed, so ask which.
  const gifted = !!item.giftId && !!item.giftVideo && item.status !== "POSTED";

  const formId = `content-${item.id}`;
  return (
    <dialog
      ref={dialog} aria-label={item.title}
      onCancel={(e) => { e.preventDefault(); tryClose(); }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) tryClose(); }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-paper p-0 text-ink shadow-xl backdrop:bg-espresso/40 open:flex"
    >
      <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-lg font-medium leading-snug text-espresso"><ContentNumber n={item.number} />{item.title}</h2>
          {item.gift && (
            <p className="mt-1 text-xs text-mocha">
              {[item.giftVideo && VIDEO[item.giftVideo], item.gift.deliveredDate && `Delivered ${shortDate(item.gift.deliveredDate)}`, item.gift.postBy && `Post by ${shortDate(item.gift.postBy)}`].filter(Boolean).join(" · ")}
              {" · "}<Link href={`/brand-gifts?v=all&q=${encodeURIComponent(item.gift.brand)}`} className="link">Open in Brand Gifting</Link>
            </p>
          )}
        </div>
        <button type="button" aria-label="Close" onClick={tryClose} className="btn-ghost -mr-2 -mt-1 shrink-0 p-2"><Icon name="close" size={18} /></button>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {item.gift?.items && <p className="rounded-xl bg-linen px-3 py-2 text-sm text-mocha">{item.gift.items}</p>}
        {item.status === "POSTED" && <div><div className="label">Posted to</div><PostedChecklist item={item} wide /></div>}
        <form id={formId} onSubmit={onSubmit(updateContent)} onChange={() => { setChanged(true); setAsking(false); }} className="space-y-4">
          <input type="hidden" name="id" value={item.id} />
          <ContentFields item={item} series={series} />
          <div>
            <div className="label">Save and move to</div>
            <div className="flex flex-wrap gap-1.5">
              {stagesFor(item).filter((s) => s.status !== item.status).map((s) => (
                <button key={s.status} data-stage={s.status} disabled={saving} className="pill bg-champagne/60 py-1 hover:bg-champagne">{s.label}</button>
              ))}
            </div>
          </div>
        </form>
        {item.giftVideo === "UNBOXING" && item.status !== "POSTED" && item.status !== "IDEA" && bundles.length > 0 && (
          <form onSubmit={onSubmit(moveToBundle)} className="flex gap-2">
            <input type="hidden" name="id" value={item.id} />
            <select className="input min-w-0 flex-1" name="bundleId" required defaultValue="" aria-label="Bundle it was unboxed in">
              <option value="" disabled>In a bundle?</option>
              {bundles.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            </select>
            <button disabled={saving} className="btn-soft shrink-0">Move in</button>
          </form>
        )}
        {item.link && <a href={item.link} target="_blank" rel="noreferrer" className="block truncate text-sm text-rosewood underline">{item.link}</a>}
      </div>

      <footer className="border-t border-line px-5 py-3">
        {failed && <p role="alert" className="mb-2 text-sm text-burgundy">That didn&apos;t save. Check your connection and try again.</p>}
        {asking && (
          <div role="alert" className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm text-burgundy">
            You have changes that aren&apos;t saved.
            <button type="button" onClick={close} className="btn-soft py-1 text-xs">Close without saving</button>
          </div>
        )}
        {deleting && (
          <div role="alert" className="mb-3 rounded-lg bg-blush/50 p-3 text-sm text-burgundy">
            <p className="mb-2">{item.status === "IDEA" ? "Delete this video?" : "Are you filming it again, or not making it at all?"} The package and its other video aren&apos;t touched.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={skip} disabled={saving} className="btn py-1 text-xs">{item.status === "IDEA" ? "Delete it" : "Not making it, delete"}</button>
              {item.status !== "IDEA" && <button type="button" onClick={remove} disabled={saving} className="btn-soft py-1 text-xs">Film it again</button>}
              <button type="button" onClick={() => setDeleting(false)} className="btn-soft py-1 text-xs">Keep it</button>
            </div>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          {deleting ? <span /> : <button type="button" onClick={gifted ? () => setDeleting(true) : remove} disabled={saving} className="btn-danger">Delete</button>}
          <button form={formId} disabled={saving} className="btn px-6">{saving ? "Saving…" : "Save"}</button>
        </div>
      </footer>
    </dialog>
  );
}
