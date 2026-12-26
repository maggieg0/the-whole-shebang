"use client";
import Link from "next/link";
import { startTransition, useEffect, useOptimistic, useRef, useState } from "react";
import type { ContentStatus } from "@prisma/client";
import { placeContent } from "@/app/(app)/content/actions";
import { CONTENT_STAGES, contentStage, GIFTED_LABEL, isPenciled, numberedTitle } from "@/lib/content";
import type { BoardItem } from "@/lib/content-board";
import { addDays, addMonths, dateInput, longDate, monthLabel, parseDate, shortDate, startOfMonth } from "@/lib/format";
import { ContentNumber } from "./ContentNumber";
import { Icon } from "./Icon";
import { PageHeader } from "./ui";

const TRAY = "tray"; // the drop target that takes something off the calendar
const HOLD_MS = 250; // on a touch screen, hold this long to pick something up, so a swipe still scrolls
const EDGE = 70; // dragging this close to the top or bottom of the screen scrolls it

/** Penciled in while it's an idea or only filmed; solid once it's edited. */
const look = (status: ContentStatus) =>
  status === "IDEA" ? "border-dashed border-taupe bg-paper italic text-mocha"
  : status === "VIDEOED" ? "border-dashed border-gold bg-champagne/50 italic text-mocha"
  : `border-transparent ${contentStage(status).tone}`;

/** The pipeline, opened to this item. */
const pipelineLink = (item: BoardItem) => (item.contentId ? `/content?item=${item.contentId}` : "/content");

const day = (iso: string) => parseDate(iso)!;

type Drag = { item: BoardItem; startX: number; startY: number; x: number; y: number; active: boolean; hold?: number; flip?: number; flipAt?: string; frame?: number; stop: () => void };

/** The month, with everything that has no day yet beside it. Drag things onto a day, or tap one and then tap the day. */
export function ContentBoard({ items: saved, today, startMonth }: { items: BoardItem[]; today: string; startMonth: string }) {
  const [items, move] = useOptimistic(saved, (all, m: { key: string; date: string | null }) => all.map((i) => (i.key === m.key ? { ...i, date: m.date } : i)));
  const [monthIso, setMonthIso] = useState(startMonth);
  const [picked, setPicked] = useState<string | null>(null);
  const [dragging, setDragging] = useState<BoardItem | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [tab, setTab] = useState(0);
  const [error, setError] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  const calendar = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const justDragged = useRef(false);

  const month = day(monthIso);
  const gridStart = addDays(month, -month.getUTCDay());
  const weeks = Math.ceil((month.getUTCDay() + addDays(addMonths(month, 1), -1).getUTCDate()) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => dateInput(addDays(gridStart, i)));
  const waiting = items.filter((i) => !i.date);
  const groups = [
    { label: "Ideas", list: waiting.filter((i) => i.status === "IDEA" && !i.gifted), empty: "No ideas waiting for a day." },
    { label: GIFTED_LABEL, list: waiting.filter((i) => i.status === "IDEA" && i.gifted), empty: "No gifted videos waiting for a day." },
    { label: "Videoed or edited", list: waiting.filter((i) => i.status !== "IDEA"), empty: "Everything filmed has a day." },
  ];
  const pickedItem = items.find((i) => i.key === picked) ?? null;

  const flip = (by: number) => setMonthIso((m) => dateInput(addMonths(day(m), by)));
  // Keeps the month in the address, so Back and refresh land on the one you were planning.
  useEffect(() => window.history.replaceState(null, "", `/content/calendar?m=${monthIso}`), [monthIso]);

  function place(item: BoardItem, date: string | null) {
    setPicked(null);
    if (item.date === date) return;
    setError(false);
    startTransition(async () => {
      move({ key: item.key, date });
      try {
        await placeContent(item.ref, date);
      } catch {
        setError(true);
      }
    });
  }

  // iPhones only let a page hold off scrolling from a listener that was there before the touch began.
  useEffect(() => {
    const el = board.current!;
    const hold = (e: TouchEvent) => { if (drag.current?.active) e.preventDefault(); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      drag.current?.stop();
      setPicked(null);
    };
    el.addEventListener("touchmove", hold, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("touchmove", hold);
      window.removeEventListener("keydown", onKey);
      drag.current?.stop();
    };
  }, []);

  function startDrag(e: React.PointerEvent<HTMLElement>, item: BoardItem) {
    if (e.button !== 0 || !e.isPrimary || drag.current) return;
    justDragged.current = false;
    const touch = e.pointerType !== "mouse";
    const source = e.currentTarget;
    // The picked-up chip can leave the page when the month flips under it, and its touch goes with it.
    const holdScroll = (ev: TouchEvent) => { if (d.active) ev.preventDefault(); };

    const target = () => document.elementFromPoint(d.x, d.y);
    const dropAt = () => target()?.closest<HTMLElement>("[data-drop]")?.dataset.drop ?? null;
    const paint = () => { if (ghost.current) ghost.current.style.transform = `translate(${d.x + 10}px, ${d.y - (touch ? 44 : 12)}px)`; };
    const track = () => {
      paint();
      setOver(dropAt());
      const at = target()?.closest<HTMLElement>("[data-flip]")?.dataset.flip;
      if (at !== d.flipAt) {
        window.clearInterval(d.flip);
        d.flipAt = at;
        if (at) d.flip = window.setInterval(() => flip(Number(at)), 700);
      }
    };
    const scroll = () => {
      const by = d.y < EDGE ? d.y - EDGE : d.y > window.innerHeight - EDGE ? d.y - window.innerHeight + EDGE : 0;
      if (by) { window.scrollBy(0, by / 6); track(); }
      d.frame = requestAnimationFrame(scroll);
    };
    const begin = () => {
      d.active = true;
      justDragged.current = true;
      setPicked(null);
      setDragging(item);
      track();
      d.frame = requestAnimationFrame(scroll);
    };
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      d.x = ev.clientX;
      d.y = ev.clientY;
      if (d.active) return track();
      if (Math.hypot(d.x - d.startX, d.y - d.startY) < 6) return;
      if (touch) d.stop(); // a swipe, not a hold
      else begin();
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      const drop = d.active ? dropAt() : null;
      d.stop();
      if (drop) place(item, drop === TRAY ? null : drop);
    };
    const onCancel = (ev: PointerEvent) => { if (ev.pointerId === e.pointerId) d.stop(); };

    const d: Drag = {
      item, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, active: false,
      stop: () => {
        window.clearTimeout(d.hold);
        window.clearInterval(d.flip);
        if (d.frame) cancelAnimationFrame(d.frame);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        source.removeEventListener("touchmove", holdScroll);
        drag.current = null;
        setDragging(null);
        setOver(null);
      },
    };
    drag.current = d;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    source.addEventListener("touchmove", holdScroll, { passive: false });
    if (touch) d.hold = window.setTimeout(begin, HOLD_MS);
  }

  function chip(item: BoardItem, inTray: boolean) {
    const text = <><ContentNumber n={item.number} plain={item.status === "POSTED"} ownLine={!inTray} />{item.platform && !inTray ? <span className="hidden not-italic opacity-70 sm:inline">{item.platform.slice(0, 2).toUpperCase()} · </span> : null}{item.title}</>;
    const small = `block w-full rounded border px-1 py-0.5 text-left text-[10px] leading-tight sm:px-1.5 sm:text-[11px] ${look(item.status)}`;
    const clamp = "line-clamp-3 break-words sm:line-clamp-2";
    const title = `${numberedTitle(item)}${item.platform ? ` · ${item.platform}` : ""} · ${contentStage(item.status).label}`;
    if (item.status === "POSTED") {
      return <Link key={item.key} href={item.archived ? "/content/archive" : pipelineLink(item)} title={title} draggable={false} className={small}><span className={clamp}>{text}</span></Link>;
    }
    return (
      <button
        key={item.key} type="button" title={title} aria-pressed={picked === item.key}
        onPointerDown={(e) => startDrag(e, item)}
        onContextMenu={(e) => { if (drag.current) e.preventDefault(); }}
        onClick={(e) => {
          e.stopPropagation();
          if (justDragged.current) { justDragged.current = false; return; }
          setPicked(picked === item.key ? null : item.key);
          if (inTray && picked !== item.key && window.innerWidth < 1024) calendar.current?.scrollIntoView({ behavior: "smooth" });
        }}
        className={`cursor-grab select-none [-webkit-touch-callout:none] ${inTray ? `w-40 shrink-0 rounded-lg border px-2.5 py-2 text-left text-[13px] leading-snug lg:w-full ${look(item.status)}` : small} ${picked === item.key ? "ring-2 ring-rosewood" : ""} ${dragging?.key === item.key ? "opacity-40" : ""}`}
      >
        <span className={inTray ? "line-clamp-3 break-words" : clamp}>{text}</span>
        {inTray && (item.platform || item.postBy || item.status !== "IDEA") && (
          <span className="mt-0.5 block text-[11px] not-italic text-taupe">
            {[item.status !== "IDEA" && contentStage(item.status).label, item.platform, item.postBy && `Post by ${shortDate(day(item.postBy))}`].filter(Boolean).join(" · ")}
          </span>
        )}
      </button>
    );
  }

  const legend = CONTENT_STAGES.map((s) => <span key={s.status} className={`rounded border px-1.5 py-0.5 text-[11px] ${look(s.status)}`}>{s.status === "IDEA" ? "Penciled in" : s.label}</span>);
  const target = (id: string) => (over === id ? "bg-blush/60 ring-2 ring-inset ring-dusty" : "");

  return (
    <div ref={board} className={dragging ? "cursor-grabbing select-none" : ""}>
      <PageHeader eyebrow="Consumer Core" title="Content Calendar">
        <Link className="btn-soft" href="/content">Pipeline</Link>
      </PageHeader>
      {error && <p role="alert" className="mb-3 rounded-lg bg-blush px-3 py-2 text-sm text-burgundy">That didn&apos;t save. Check your connection and try again.</p>}

      <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside data-drop={TRAY} className={`min-w-0 self-start rounded-2xl bg-champagne/40 p-2 lg:sticky lg:top-16 lg:max-h-[calc(100dvh-5rem)] lg:overflow-y-auto ${target(TRAY)}`}>
          <p className="mb-2 px-1 pt-1 text-xs text-mocha">Drag onto a day to pencil it in<span className="lg:hidden"> (press and hold first)</span>, or tap it, then the day.</p>
          <div className="mb-2 flex gap-1 lg:hidden">
            {groups.map((g, i) => (
              <button key={g.label} type="button" aria-pressed={tab === i} onClick={() => setTab(i)} className={`pill whitespace-nowrap py-1 ${tab === i ? "bg-olive text-linen" : "bg-paper text-mocha"}`}>{g.label} {g.list.length}</button>
            ))}
          </div>
          {groups.map((g, i) => (
            <section key={g.label} className={`lg:mb-4 ${tab === i ? "" : "max-lg:hidden"}`}>
              <h2 className="mb-2 hidden justify-between px-1 pt-1 text-xs font-semibold text-mocha lg:flex">{g.label} <span className="text-taupe">{g.list.length}</span></h2>
              {g.list.length === 0 ? <p className="px-1 text-xs text-taupe">{g.empty}</p> : (
                <div className="flex items-start gap-2 overflow-x-auto p-0.5 lg:flex-col lg:overflow-visible">{g.list.map((item) => chip(item, true))}</div>
              )}
            </section>
          ))}
        </aside>

        <div ref={calendar} className="flex min-w-0 scroll-mt-20 flex-col">
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-1">
              <button type="button" data-flip="-1" aria-label="Previous month" className="btn-ghost px-3 text-lg" onClick={() => flip(-1)}>‹</button>
              <h2 className="serif min-w-40 text-center text-xl text-espresso">{monthLabel(month)}</h2>
              <button type="button" data-flip="1" aria-label="Next month" className="btn-ghost px-3 text-lg" onClick={() => flip(1)}>›</button>
              <button type="button" className="btn-soft py-1 text-xs" onClick={() => setMonthIso(dateInput(startOfMonth(day(today))))}>Today</button>
            </div>
            <div className="hidden flex-wrap gap-1.5 sm:flex">{legend}</div>
          </div>
          <div className="card overflow-hidden">
            <div className="grid grid-cols-7">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="eyebrow border-b border-line py-2 text-center text-[10px] sm:text-[11px]">{d}</div>)}
              {days.map((iso) => {
                const date = day(iso);
                const out = date.getUTCMonth() !== month.getUTCMonth();
                return (
                  <div
                    key={iso} data-drop={iso} onClick={() => pickedItem && place(pickedItem, iso)}
                    className={`min-h-20 min-w-0 border-b border-r border-line p-0.5 pb-3 sm:min-h-28 sm:p-1.5 sm:pb-4 ${over === iso ? target(iso) : iso === today ? "bg-mist/40" : out ? "bg-linen/50" : ""} ${pickedItem ? "cursor-pointer hover:bg-blush/40" : ""}`}
                  >
                    {pickedItem
                      ? <button type="button" aria-label={`Place on ${longDate(date)}`} className="num mb-1 block w-full px-0.5 text-left text-xs text-rosewood">{date.getUTCDate()}</button>
                      : <div className={`num mb-1 px-0.5 text-xs ${out ? "text-taupe" : "text-mocha"}`}>{date.getUTCDate()}</div>}
                    <div className="space-y-1">{items.filter((i) => i.date === iso).map((i) => chip(i, false))}</div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5 sm:hidden">{legend}</div>
        </div>
      </div>

      {pickedItem && (
        <div className="sticky bottom-3 z-20 mx-auto mt-4 flex max-w-2xl flex-wrap items-center gap-2 rounded-2xl border border-line bg-paper p-3 shadow-lg" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
          <div className="min-w-0 flex-1 basis-48">
            <div className="text-sm font-medium text-espresso"><ContentNumber n={pickedItem.number} />{pickedItem.title}</div>
            <div className="text-xs text-mocha">
              {pickedItem.date ? `${isPenciled(pickedItem.status) ? "Penciled in for" : `${contentStage(pickedItem.status).label} for`} ${shortDate(day(pickedItem.date))}. Tap another day to move it.` : "Tap a day to pencil it in."}
              {pickedItem.postBy && ` Post by ${shortDate(day(pickedItem.postBy))}.`}
            </div>
          </div>
          {pickedItem.date && <button type="button" className="btn-soft shrink-0 py-1.5 text-xs max-sm:order-2" onClick={() => place(pickedItem, null)}>Take off calendar</button>}
          <Link href={pipelineLink(pickedItem)} className="btn-soft shrink-0 py-1.5 text-xs max-sm:order-2">Open pipeline</Link>
          <button type="button" className="btn-ghost max-sm:order-1 max-sm:self-start" aria-label="Cancel" onClick={() => setPicked(null)}><Icon name="close" size={16} /></button>
        </div>
      )}

      {dragging && (
        <div ref={(el) => { ghost.current = el; if (el && drag.current) el.style.transform = `translate(${drag.current.x + 10}px, ${drag.current.y - 12}px)`; }} className={`pointer-events-none fixed left-0 top-0 z-50 max-w-44 rounded-lg border px-2 py-1 text-xs shadow-lg ${look(dragging.status)}`}>
          <span className="line-clamp-2"><ContentNumber n={dragging.number} />{dragging.title}</span>
        </div>
      )}
    </div>
  );
}
