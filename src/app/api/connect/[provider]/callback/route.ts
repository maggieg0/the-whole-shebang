import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { seal } from "@/lib/connect/crypto";
import { appOrigin, exchangeCode, readState, type OAuthProvider } from "@/lib/connect/oauth";
import { syncAccount } from "@/lib/connect/sync";

export async function GET(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const origin = appOrigin(req);
  const back = (q: string) => NextResponse.redirect(`${origin}/connections?${q}`);
  if (provider !== "google" && provider !== "microsoft") return new NextResponse("Not found", { status: 404 });
  const p = provider as OAuthProvider;
  const url = new URL(req.url);
  const err = url.searchParams.get("error_description") || url.searchParams.get("error");
  if (err) return back(`error=${encodeURIComponent(err.includes("AADSTS65001") || /admin|consent/i.test(err) ? "Your company needs to approve this app before you can connect. See the note under Outlook." : err.slice(0, 200))}`);

  const user = await getUser();
  try {
    // The signed state says who started the sign-in, so this works even without the app's cookie.
    const userId = await readState(url.searchParams.get("state") ?? "", p);
    if (user && userId !== user.id) throw new Error("This sign-in was started from a different account.");
    if (!(await db.user.findUnique({ where: { id: userId }, select: { id: true } }))) throw new Error("Couldn't find your account. Sign in and try again.");
    const { email, secret } = await exchangeCode(req, p, url.searchParams.get("code") ?? "");
    if (!email) throw new Error("Couldn't read the account's email address.");
    const providerEnum = p === "google" ? "GOOGLE" : "MICROSOFT";
    const acc = await db.mailAccount.upsert({
      where: { userId_provider_email: { userId, provider: providerEnum, email } },
      create: { userId, provider: providerEnum, email, secret: seal(secret) },
      update: { secret: seal(secret), status: "ok", lastError: null },
    });
    await syncAccount(acc);
    return back(`connected=${encodeURIComponent(email)}`);
  } catch (e) {
    console.error("[connect] callback failed", e);
    return back(`error=${encodeURIComponent((e as Error).message.slice(0, 200))}`);
  }
}
