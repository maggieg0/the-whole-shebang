import { notFound } from "next/navigation";
import { kitOwner, mediaKitData } from "@/lib/mediakit";
import { MediaKitView } from "@/components/MediaKitView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }) {
  const owner = await kitOwner((await params).token);
  if (!owner) return { title: "Media kit" };
  const d = await mediaKitData(owner);
  return { title: `${d.kit.displayName ?? "Media kit"} · Media kit`, robots: { index: false, follow: false } };
}

export default async function PublicKit({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const owner = await kitOwner(token);
  if (!owner) notFound();
  const data = await mediaKitData(owner);
  return (
    <main className="min-h-dvh bg-linen px-4 py-8 print:bg-white print:p-0">
      <MediaKitView data={data} photoUrl={data.kit.photoId ? `/kit/${token}/photo` : null} />
    </main>
  );
}
