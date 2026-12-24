import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

// /kit is the media kit you share with brands (its link has a secret token); /api/cron is protected by CRON_SECRET; /api/analytics by its own secret link.
const PUBLIC = ["/login", "/setup", "/api/health", "/kit", "/api/cron", "/api/analytics", "/privacy", "/terms"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();

  const userId = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!userId) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Everything except Next internals and the files a phone needs to install the app.
  matcher: ["/((?!_next/|favicon.ico|icon|apple-icon|manifest.webmanifest|sw.js|icons/).*)"],
};
