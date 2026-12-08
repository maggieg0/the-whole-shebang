"use client";
import { useState } from "react";
import { ALL_SYMPTOMS, SYMPTOMS, scaleFor } from "@/lib/symptoms";
import { logSymptom } from "@/app/(app)/symptoms/actions";

const QUICK = ["Headache", "Bowel movement", "Diarrhea", "Bruising", "Bloating", "Fatigue", "Nausea", "Menstrual cramps"];

export function SymptomForm({ date, time }: { date: string; time: string }) {
  const [symptom, setSymptom] = useState("Headache");
  const meta = ALL_SYMPTOMS.find((s) => s.name === symptom);
  const scale = scaleFor(symptom);
  return (
    <form action={logSymptom} className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {QUICK.map((q) => <button type="button" key={q} onClick={() => setSymptom(q)} className={`pill py-1.5 ${symptom === q ? "bg-eucalyptus text-linen" : "bg-champagne/60 text-mocha hover:bg-champagne"}`}>{q}</button>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-6">
        <label className="block sm:col-span-3"><span className="label">Symptom</span>
          <select className="input" name="symptom" value={symptom} onChange={(e) => setSymptom(e.target.value)}>
            {SYMPTOMS.map((g) => <optgroup key={g.group} label={g.group}>{g.items.map((i) => <option key={i.name}>{i.name}</option>)}</optgroup>)}
          </select>
        </label>
        <label className="block sm:col-span-3"><span className="label">{symptom === "Something else" ? "What is it?" : "Severity"}</span>
          {symptom === "Something else" ? <input className="input" name="custom" required /> : (
            <div className="flex flex-wrap gap-1">
              {scale.map((s, i) => (
                <label key={`${symptom}-${s}`} className="cursor-pointer"><input type="radio" name="severity" value={s} defaultChecked={i === 0} className="peer sr-only" /><span className="pill bg-linen py-1.5 text-mocha peer-checked:bg-rosewood peer-checked:text-linen">{s}</span></label>
              ))}
            </div>
          )}
        </label>
        <label className="block sm:col-span-2"><span className="label">Date</span><input className="input" type="date" name="date" defaultValue={date} /></label>
        <label className="block sm:col-span-1"><span className="label">Time</span><input className="input" type="time" name="time" defaultValue={time} /></label>
        <label className="block sm:col-span-3"><span className="label">{meta?.askLocation ? "Where on your body" : "Where (optional)"}</span><input className="input" name="location" placeholder={symptom === "Bruising" ? "e.g. left shin" : ""} /></label>
        <label className="block sm:col-span-2"><span className="label">How long</span><input className="input" name="duration" placeholder="e.g. 3 hours" /></label>
        <label className="block sm:col-span-2"><span className="label">Possible triggers</span><input className="input" name="triggers" placeholder="Food, sleep, stress, weather…" /></label>
        <label className="block sm:col-span-2"><span className="label">What helped</span><input className="input" name="relief" placeholder="Meds, rest, water…" /></label>
        <label className="block sm:col-span-6"><span className="label">Notes</span><input className="input" name="notes" /></label>
      </div>
      <button className="btn">Log it</button>
    </form>
  );
}
