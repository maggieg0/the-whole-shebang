import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCard } from "@/lib/infocard";
import { shortDate, today } from "@/lib/format";
import { Card, Field, PageHeader } from "@/components/ui";
import { saveInfoCard } from "../info-actions";

export const metadata = { title: "Maisy's Profile" };

const FIELDS: [string, string, string?][] = [
  ["breed", "Breed", "e.g. Maltipoo"],
  ["birthday", "Birthday", "e.g. March 4, 2021"],
  ["gotcha", "Gotcha day", "The day she came home"],
  ["sex", "Sex & spayed", "e.g. Female, spayed"],
  ["color", "Color & markings"],
  ["weight", "Weight", "Latest weigh-in, or use the weight tracker"],
  ["microchip", "Microchip number"],
  ["chipRegistry", "Microchip registry", "Where the chip is registered (AKC Reunite, HomeAgain…)"],
  ["rabiesTag", "Rabies tag / license number"],
  ["food", "Food & how much", "Brand, flavor, cups per meal, times a day"],
  ["allergies", "Allergies & sensitivities", "Foods, meds, shampoos"],
  ["conditions", "Health conditions & meds"],
  ["personality", "Personality & quirks", "What a sitter should know: fears, habits, favorite toy, commands"],
  ["notes", "Anything else"],
];
const LONG = ["food", "allergies", "conditions", "personality", "notes"];

export default async function MaisyPage() {
  const user = await requireUser();
  const t = today();
  const [d, next, due] = await Promise.all([
    getCard(user.id, "maisy"),
    db.task.findMany({ where: { userId: user.id, area: "PET", done: false, dueDate: { gte: t } }, orderBy: { dueDate: "asc" }, take: 3 }),
    db.listItem.findMany({ where: { userId: user.id, list: { in: ["maisy-vet", "maisy-meds"] }, done: false, date: { not: null } }, orderBy: { date: "asc" }, take: 4 }),
  ]);
  const row = (label: string, v?: string | null) => v ? <div className="border-t border-line py-2 first:border-0"><div className="eyebrow">{label}</div><div className="whitespace-pre-line text-sm text-espresso">{v}</div></div> : null;

  return (
    <>
      <PageHeader eyebrow="Maisy" title="Maisy's Profile" subtitle="Everything about her in one place, ready to hand to a sitter, groomer or new vet" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <section className="card p-5">
            <h2 className="serif mb-3 text-2xl text-espresso">Maisy</h2>
            {Object.keys(d).length === 0 ? <p className="text-sm text-mocha">Fill in the form to build her profile.</p> : (
              <div>
                {row("Breed", d.breed)}
                {row("Birthday", [d.birthday, d.gotcha && `home since ${d.gotcha}`].filter(Boolean).join(" · "))}
                {row("Sex", d.sex)}
                {row("Color", d.color)}
                {row("Weight", d.weight)}
                {row("Microchip", [d.microchip, d.chipRegistry].filter(Boolean).join(" · "))}
                {row("Rabies tag / license", d.rabiesTag)}
                {row("Food", d.food)}
                {row("Allergies", d.allergies)}
                {row("Health", d.conditions)}
                {row("Personality & quirks", d.personality)}
                {row("Notes", d.notes)}
              </div>
            )}
          </section>
          <Card title="Coming up" href="/tasks/maisy">
            {next.length === 0 && due.length === 0 ? <p className="text-sm text-taupe">Nothing scheduled. Add appointments as <Link href="/tasks/maisy" className="link">Maisy to-dos</Link>.</p> : (
              <ul className="space-y-1.5 text-sm">
                {next.map((x) => <li key={x.id} className="flex justify-between gap-3"><span className="text-espresso">{x.title}</span><span className="num shrink-0 text-xs text-mocha">{shortDate(x.dueDate)}</span></li>)}
                {due.map((x) => <li key={x.id} className="flex justify-between gap-3"><Link href={`/lists/${x.list}`} className="text-espresso hover:underline">{x.title}</Link><span className={`num shrink-0 text-xs ${x.date! < t ? "text-burgundy" : "text-mocha"}`}>{x.date! < t ? "Overdue" : `Due ${shortDate(x.date)}`}</span></li>)}
              </ul>
            )}
          </Card>
        </div>
        <Card title="Edit">
          <form action={saveInfoCard} className="space-y-3">
            <input type="hidden" name="key" value="maisy" />
            {FIELDS.map(([k, label, ph]) => (
              <Field key={k} label={label}>
                {LONG.includes(k)
                  ? <textarea className="input" name={`f_${k}`} rows={2} placeholder={ph} defaultValue={d[k] ?? ""} />
                  : <input className="input" name={`f_${k}`} placeholder={ph} defaultValue={d[k] ?? ""} />}
              </Field>
            ))}
            <button className="btn">Save profile</button>
          </form>
        </Card>
      </div>
    </>
  );
}
