"use client";
import { Fragment, useState, useTransition } from "react";

/** Mark sold in two quick steps: what it actually sold for, then which label (SpeedX or USPS). */
export function SoldPrompt({ id, listPrice, action }: { id: string; listPrice?: string; action: (f: FormData) => Promise<void> }) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [price, setPrice] = useState("");
  const [pending, start] = useTransition();
  const finish = (carrier: string) => {
    const fd = new FormData();
    fd.set("id", id); fd.set("soldPrice", price); fd.set("carrier", carrier);
    start(async () => { await action(fd); setStep(0); setPrice(""); });
  };
  if (step === 0) return <button type="button" className="btn-soft text-xs" onClick={() => setStep(1)}>Mark sold</button>;
  return (
    <form onSubmit={(e) => e.preventDefault()} className="flex flex-wrap items-center gap-2 rounded-xl bg-blush/50 p-2">
      {/* Keyed so the Next button is never reused as a submit button mid-click. */}
      {step === 1 ? (
        <Fragment key="price">
          <label className="text-xs text-mocha" htmlFor={`sp-${id}`}>What did it sell for?</label>
          <input id={`sp-${id}`} autoFocus className="input w-24 py-1 text-xs" inputMode="decimal" value={price} placeholder={listPrice ?? "0.00"}
            onChange={(e) => setPrice(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (price.trim()) setStep(2); } }} />
          <button type="button" className="btn text-xs" disabled={!price.trim()} onClick={() => setStep(2)}>Next</button>
        </Fragment>
      ) : (
        <Fragment key="label">
          <span className="text-xs text-mocha">Sold for ${price.replace(/^\$/, "")}. Which label?</span>
          <button type="button" disabled={pending} onClick={() => finish("SpeedX")} className="btn text-xs">SpeedX</button>
          <button type="button" disabled={pending} onClick={() => finish("USPS")} className="btn text-xs">USPS</button>
          <button type="button" className="btn-ghost text-xs" onClick={() => setStep(1)}>Back</button>
        </Fragment>
      )}
      <button type="button" className="btn-ghost text-xs text-taupe" onClick={() => { setStep(0); setPrice(""); }}>Cancel</button>
    </form>
  );
}
