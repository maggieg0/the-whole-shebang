import "server-only";
// Sign-in with Google and Microsoft (OAuth 2.0 authorization code flow) for reading mail and calendars.
import { SignJWT, jwtVerify, decodeJwt } from "jose";
import type { OAuthSecret } from "./types";

export type OAuthProvider = "google" | "microsoft";

type Config = { authUrl: string; tokenUrl: string; scopes: string[]; clientId?: string; clientSecret?: string; extra?: Record<string, string> };

function msTenant() {
  return process.env.MICROSOFT_TENANT || "organizations";
}

export function config(p: OAuthProvider): Config {
  if (p === "google") {
    return {
      authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUrl: "https://oauth2.googleapis.com/token",
      scopes: ["openid", "email", "https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/calendar.readonly"],
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      extra: { access_type: "offline", prompt: "consent select_account", include_granted_scopes: "true" },
    };
  }
  return {
    authUrl: `https://login.microsoftonline.com/${msTenant()}/oauth2/v2.0/authorize`,
    tokenUrl: `https://login.microsoftonline.com/${msTenant()}/oauth2/v2.0/token`,
    scopes: ["openid", "email", "profile", "offline_access", "User.Read", "Mail.Read", "Calendars.Read"],
    clientId: process.env.MICROSOFT_CLIENT_ID,
    clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
    extra: { prompt: "select_account" },
  };
}

export const isConfigured = (p: OAuthProvider) => !!(config(p).clientId && config(p).clientSecret);

/** Where the app is reachable from the outside (Railway sits behind a proxy). */
export function appOrigin(req: Request) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = req.headers;
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export const redirectUri = (req: Request, p: OAuthProvider) => `${appOrigin(req)}/api/connect/${p}/callback`;

function stateKey() {
  return new TextEncoder().encode(`oauth-state:${process.env.AUTH_SECRET}`);
}

export async function authorizeUrl(req: Request, p: OAuthProvider, userId: string) {
  const c = config(p);
  const state = await new SignJWT({ sub: userId, p }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("15m").sign(stateKey());
  const u = new URL(c.authUrl);
  u.search = new URLSearchParams({ client_id: c.clientId!, response_type: "code", redirect_uri: redirectUri(req, p), scope: c.scopes.join(" "), state, ...c.extra }).toString();
  return u.toString();
}

export async function readState(state: string, p: OAuthProvider) {
  const { payload } = await jwtVerify(state, stateKey(), { algorithms: ["HS256"] });
  if (payload.p !== p || typeof payload.sub !== "string") throw new Error("Bad sign-in state");
  return payload.sub;
}

type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number; id_token?: string; error?: string; error_description?: string };

async function tokenCall(p: OAuthProvider, body: Record<string, string>): Promise<TokenResponse> {
  const c = config(p);
  const res = await fetch(c.tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: c.clientId!, client_secret: c.clientSecret!, ...body }),
  });
  const json = (await res.json()) as TokenResponse;
  if (!res.ok || json.error) throw new Error(json.error_description || json.error || `Token request failed (${res.status})`);
  return json;
}

export async function exchangeCode(req: Request, p: OAuthProvider, code: string) {
  const t = await tokenCall(p, { grant_type: "authorization_code", code, redirect_uri: redirectUri(req, p), ...(p === "microsoft" ? { scope: config(p).scopes.join(" ") } : {}) });
  if (!t.refresh_token) throw new Error("No refresh token came back. Remove the app's access in your account settings and connect again.");
  const claims = t.id_token ? decodeJwt(t.id_token) : {};
  const email = String(claims.email || claims.preferred_username || claims.upn || "").toLowerCase();
  const secret: OAuthSecret = { refreshToken: t.refresh_token, accessToken: t.access_token, expiresAt: Date.now() + t.expires_in * 1000 };
  return { email, secret };
}

/** A working access token, refreshing it when it's about to expire. Returns the (maybe updated) secret. */
export async function accessToken(p: OAuthProvider, s: OAuthSecret): Promise<{ token: string; secret: OAuthSecret; changed: boolean }> {
  if (s.accessToken && s.expiresAt && s.expiresAt - Date.now() > 120_000) return { token: s.accessToken, secret: s, changed: false };
  const t = await tokenCall(p, { grant_type: "refresh_token", refresh_token: s.refreshToken, ...(p === "microsoft" ? { scope: config(p).scopes.join(" ") } : {}) });
  const secret: OAuthSecret = { ...s, accessToken: t.access_token, expiresAt: Date.now() + t.expires_in * 1000, refreshToken: t.refresh_token || s.refreshToken };
  return { token: t.access_token, secret, changed: true };
}
