import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCard } from "@/lib/infocard";
import { Card, Field, PageHeader } from "@/components/ui";
import { saveInfoCard } from "../info-actions";

export const metadata = { title: "Emergency Info" };

const FIELDS: [string, string, string?][] = [
  ["name", "Full legal name"],
  ["dob", "Date of birth"],
  ["bloodType", "Blood type", "e.g. O+"],
  ["allergies", "Allergies", "Medications, foods, latex, bees…"],
  ["conditions", "Medical conditions", "Asthma, migraines…"],
  ["medications", "Medications & doses", "Leave blank to use your prescriptions list"],
  ["contacts", "Emergency contacts", "Name · relationship · phone, one per line"],
  ["doctor", "Primary doctor & phone"],
  ["pharmacy", "Pharmacy & phone"],
  ["hospital", "Preferred hospital"],
  ["organDonor", "Organ donor", "Yes / No"],
  ["notes", "Anything else responders should know", "Contacts, glasses, implants, advance directive location…"],
];

export default async function EmergencyPage() {
  const user = await requireUser();
  const [d, rx, health] = await Promise.all([
    getCard(user.id, "emergency"),
    db.listItem.findMany({ where: { userId: user.id, list: "supplements", category: { in: ["Prescription", "As needed"] } } }),
    db.insurancePolicy.findMany({ where: { userId: user.id, active: true, kind: { in: ["HEALTH", "DENTAL", "VISION", "GAP"] } } }),
  ]);
  const meds = d.medications || rx.map((r) => `${r.title}${r.notes ? ` (${r.notes})` : ""}`).join(", ");
  const row = (label: string, v?: string | null) => v ? <div className="border-t border-line py-2 first:border-0"><div className="eyebrow">{label}</div><div className="whitespace-pre-line text-sm text-espresso">{v}</div></div> : null;

  return (
    <>
      <PageHeader eyebrow="Health & Wellness" title="Emergency Info" subtitle="Everything someone would need if you couldn't speak for yourself. Keep a copy on your phone's lock screen too." />
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card border-2 border-dusty p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="serif text-2xl text-burgundy">In case of emergency</h2>
            <span className="pill bg-blush text-burgundy">ICE</span>
          </div>
          {Object.keys(d).length === 0 && !meds && !health.length ? <p className="text-sm text-mocha">Fill in the form to build your card.</p> : (
            <div>
              {row("Name", [d.name, d.dob && `born ${d.dob}`].filter(Boolean).join(" · "))}
              {row("Blood type", d.bloodType)}
              {row("Allergies", d.allergies)}
              {row("Conditions", d.conditions)}
              {row("Medications", meds)}
              {row("Emergency contacts", d.contacts)}
              {row("Doctor", d.doctor)}
              {row("Pharmacy", d.pharmacy)}
              {row("Hospital", d.hospital)}
              {health.length > 0 && row("Insurance", health.map((p) => `${p.kind[0] + p.kind.slice(1).toLowerCase()}: ${p.carrier}${p.memberId ? ` · member ${p.memberId}` : ""}${p.groupNumber ? ` · group ${p.groupNumber}` : ""}`).join("\n"))}
              {row("Organ donor", d.organDonor)}
              {row("Notes", d.notes)}
            </div>
          )}
          <p className="mt-3 text-[11px] text-taupe">iPhone tip: also fill in Medical ID in the Health app so it shows on your lock screen. Insurance comes from the <Link href="/insurance" className="link">Insurance Hub</Link>.</p>
        </section>
        <Card title="Edit">
          <form action={saveInfoCard} className="space-y-3">
            <input type="hidden" name="key" value="emergency" />
            {FIELDS.map(([k, label, ph]) => (
              <Field key={k} label={label}>
                {["contacts", "notes", "allergies", "conditions", "medications"].includes(k)
                  ? <textarea className="input" name={`f_${k}`} rows={k === "contacts" ? 3 : 2} placeholder={ph} defaultValue={d[k] ?? ""} />
                  : <input className="input" name={`f_${k}`} placeholder={ph} defaultValue={d[k] ?? ""} />}
              </Field>
            ))}
            <button className="btn">Save emergency info</button>
          </form>
        </Card>
      </div>
    </>
  );
}
