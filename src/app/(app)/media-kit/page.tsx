import Link from "next/link";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth";
import { mediaKitData } from "@/lib/mediakit";
import { Card, Field, PageHeader } from "@/components/ui";
import { MediaKitView } from "@/components/MediaKitView";
import { PhotoInput } from "@/components/PhotoInput";
import { saveInfoCard } from "../info-actions";
import { newKitLink, setKitPhoto } from "./actions";
import { CopyButton } from "@/components/CopyButton";

export const metadata = { title: "Media Kit" };

const FIELDS: [string, string, string?, boolean?][] = [
  ["displayName", "Name on the kit"], ["tagline", "Tagline", "Faith, fashion and everyday finds in Birmingham"], ["location", "Based in", "Birmingham, AL"], ["niche", "Niche", "Lifestyle · Fashion · Home"],
  ["bio", "About you", "2–4 sentences in your voice", true], ["highlights", "Highlights (one per line)", "Viral reel: 1.2M views\nFeatured by …", true],
  ["engagement", "Engagement rate", "4.8%"], ["avgViews", "Average views", "25K per reel"], ["audienceGender", "Audience", "88% women"], ["audienceAge", "Audience ages", "25–34 (52%)"], ["audienceLocations", "Top locations", "Alabama, Georgia, Texas"],
  ["email", "Contact email"], ["website", "Website"], ["instagram", "Instagram", "@handle"], ["tiktok", "TikTok", "@handle"], ["youtube", "YouTube", "@handle"], ["pinterest", "Pinterest"], ["ltk", "LTK"], ["shopmy", "ShopMy"],
];

export default async function MediaKitPage() {
  const user = await requireUser();
  const data = await mediaKitData(user.id);
  const k = data.kit;
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const link = k.token ? `${origin}/kit/${k.token}` : null;

  return (
    <>
      <PageHeader eyebrow="Consumer Core" title="Media Kit" subtitle="One page with everything a brand needs. Send the link in pitch emails, or save it as a PDF.">
        <div className="flex gap-2"><Link href="/rate-card" className="btn-ghost">Rate card</Link><Link href="/growth" className="btn-ghost">Update followers</Link></div>
      </PageHeader>
      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <Card title="Share it">
          {link ? (
            <div className="space-y-2 text-sm">
              <p className="break-all rounded-lg bg-linen px-3 py-2 text-xs">{link}</p>
              <div className="flex flex-wrap gap-2"><CopyButton text={link} /><a href={link} target="_blank" rel="noreferrer" className="btn-soft">Open</a><form action={newKitLink}><button className="btn-ghost text-xs">New link (old one stops working)</button></form></div>
              <p className="text-[11px] text-taupe">Anyone with the link can view the kit. Nothing else in your app is shared. To send a PDF, open it and choose Print → Save as PDF.</p>
            </div>
          ) : (
            <form action={newKitLink} className="space-y-2"><p className="text-sm text-mocha">Create a private link to paste into pitch emails.</p><button className="btn">Create link</button></form>
          )}
        </Card>
        <Card title="Photo">
          <form action={setKitPhoto} className="space-y-2"><PhotoInput label={k.photoId ? "Change headshot" : "Add a headshot"} /><button className="btn-soft">Save photo</button></form>
        </Card>
        <Card title="What it pulls in">
          <ul className="space-y-1 text-sm text-mocha">
            <li>Followers from <Link href="/growth" className="link">Growth</Link>: {data.audience.length} platforms</li>
            <li>Rates from <Link href="/rate-card" className="link">Rate Card</Link>: {data.rates.items.length}</li>
            <li>Brands from <Link href="/clients" className="link">Clients</Link> marked active or past: {data.partners.length}</li>
          </ul>
        </Card>
      </div>
      <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
        <Card title="Edit">
          <form action={saveInfoCard} className="space-y-3">
            <input type="hidden" name="key" value="mediakit" />
            {FIELDS.map(([key, label, ph, long]) => (
              <Field key={key} label={label}>{long ? <textarea className="input" name={`f_${key}`} rows={3} placeholder={ph} defaultValue={k[key] ?? ""} /> : <input className="input" name={`f_${key}`} placeholder={ph} defaultValue={k[key] ?? ""} />}</Field>
            ))}
            <button className="btn">Save</button>
          </form>
        </Card>
        <MediaKitView data={data} photoUrl={k.photoId ? `/api/photos/${k.photoId}` : null} />
      </div>
    </>
  );
}
