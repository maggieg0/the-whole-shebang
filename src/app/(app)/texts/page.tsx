import { requireUser } from "@/lib/auth";
import { getCard } from "@/lib/infocard";
import { smsConfigured } from "@/lib/sms";
import { morningText, sundayDigestText } from "@/lib/digest";
import { Card, Dot, PageHeader } from "@/components/ui";
import { TextSettings } from "@/components/TextSettings";

export const metadata = { title: "Text Messages" };

export default async function TextsPage() {
  const user = await requireUser();
  const [s, morning, sunday] = await Promise.all([getCard(user.id, "sms"), morningText(user.id), sundayDigestText(user.id)]);
  const ready = smsConfigured();
  return (
    <>
      <PageHeader eyebrow="Admin · Notifications" title="Text Messages" subtitle="Your morning brief by text every day, and a Sunday digest of the week ahead" />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5">
          <Card title="Settings"><TextSettings s={s} ready={ready} /></Card>
          <Card title="Status">
            <ul className="space-y-2 text-sm">
              <li className="flex gap-2"><span className="mt-1.5"><Dot level={ready ? "ok" : "soon"} /></span><span>{ready ? "Texting service connected (Twilio)" : "Waiting on the texting service. Twilio keys aren't added to Railway yet."}</span></li>
              <li className="flex gap-2"><span className="mt-1.5"><Dot level={s.phone ? "ok" : "soon"} /></span><span>{s.phone ? `Sending to ${s.phone}` : "Add your number"}</span></li>
              {s.lastMorning && <li className="text-xs text-mocha">Last morning text: {s.lastMorning}</li>}
              {s.lastError && <li className="text-xs text-rosewood">Last problem: {s.lastError}</li>}
            </ul>
          </Card>
        </div>
        <Card title="Today's morning text">
          <pre className="whitespace-pre-wrap rounded-2xl bg-mist/50 p-4 font-sans text-sm text-ink">{morning}</pre>
        </Card>
        <Card title="Sunday digest">
          <pre className="whitespace-pre-wrap rounded-2xl bg-blush/40 p-4 font-sans text-sm text-ink">{sunday}</pre>
        </Card>
      </div>
    </>
  );
}
