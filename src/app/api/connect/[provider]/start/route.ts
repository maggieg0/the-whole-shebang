import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { authorizeUrl, isConfigured, type OAuthProvider } from "@/lib/connect/oauth";

export async function GET(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const user = await getUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
  if (provider !== "google" && provider !== "microsoft") return new NextResponse("Not found", { status: 404 });
  if (!isConfigured(provider as OAuthProvider)) return NextResponse.redirect(new URL(`/connections?error=${encodeURIComponent("This connection isn't set up yet.")}`, req.url));
  return NextResponse.redirect(await authorizeUrl(req, provider as OAuthProvider, user.id));
}
