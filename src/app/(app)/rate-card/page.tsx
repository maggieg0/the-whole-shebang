import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getRates } from "@/lib/rates";
import { money } from "@/lib/format";
import { Card, Field, PageHeader } from "@/components/ui";
import { addRate, deleteRate, saveTerms } from "./actions";

export const metadata = { title: "Rate Card" };

const SUGGESTED = ["Instagram Reel", "Instagram feed post", "Instagram story set (3 frames)", "TikTok video", "YouTube integration (60–90s)", "Pinterest idea pin", "LTK / ShopMy collection", "UGC video (no posting)", "Usage rights (30 days paid ads)", "Whitelisting / Spark Ads (30 days)", "Exclusivity (30 days)", "Bundle: Reel + 3 stories", "Blog post", "Event appearance"];

export default async function RateCardPage() {
  const user = await requireUser();
  const card = await getRates(user.id);
  const platforms = [...new Set(card.items.map((r) => r.platform || "Other"))];

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="Rate Card" subtitle="What you charge for each kind of post, plus add-ons like usage rights. It shows on your media kit.">
        <Link href="/media-kit" className="btn-soft">Media kit</Link>
      </PageHeader>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Your rates" className="lg:col-span-2">
          {card.items.length === 0 ? <p className="text-sm text-mocha">Add your first rate. Common starting points are listed in the form.</p> : platforms.map((pl) => (
            <div key={pl} className="mb-4">
              <div className="eyebrow mb-1">{pl}</div>
              <ul className="divide-y divide-line">
                {card.items.filter((r) => (r.platform || "Other") === pl).map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                    <div className="flex-1"><div>{r.deliverable}</div>{r.notes && <div className="text-xs text-mocha">{r.notes}</div>}</div>
                    <span className="num font-semibold">{money(r.priceCents).replace(/\.00$/, "")}</span>
                    <form action={deleteRate}><input type="hidden" name="id" value={r.id} /><button aria-label="Remove" className="btn-danger">✕</button></form>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Card>
        <div className="space-y-5">
          <Card title="Add a rate">
            <form action={addRate} className="space-y-3">
              <Field label="Deliverable"><input className="input" name="deliverable" list="deliverables" required /></Field>
              <Field label="Platform"><input className="input" name="platform" list="rate-platforms" placeholder="Instagram, TikTok, Add-on…" /></Field>
              <Field label="Price"><input className="input" name="price" inputMode="decimal" required placeholder="0.00" /></Field>
              <Field label="Notes"><input className="input" name="notes" placeholder="Includes 1 round of edits, raw footage +$100…" /></Field>
              <datalist id="deliverables">{SUGGESTED.map((s) => <option key={s} value={s} />)}</datalist>
              <datalist id="rate-platforms">{["Instagram", "TikTok", "YouTube", "Pinterest", "LTK", "UGC", "Add-ons", "Bundles"].map((s) => <option key={s} value={s} />)}</datalist>
              <button className="btn">Add rate</button>
            </form>
          </Card>
          <Card title="Terms">
            <form action={saveTerms} className="space-y-2">
              <textarea className="input" name="terms" rows={4} defaultValue={card.terms ?? ""} placeholder="50% upfront, net 30, 2 rounds of revisions, rates valid through June…" />
              <button className="btn-soft">Save terms</button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
