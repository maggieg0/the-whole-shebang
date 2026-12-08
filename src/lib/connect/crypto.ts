import "server-only";
// Encrypts sign-in tokens and app passwords before they go in the database (AES-256-GCM).
// The key comes from CONNECT_SECRET, or AUTH_SECRET if that isn't set.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function key() {
  const s = process.env.CONNECT_SECRET || process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("CONNECT_SECRET or AUTH_SECRET must be set");
  return createHash("sha256").update(`shebang-connect:${s}`).digest();
}

export function seal(value: unknown): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}

export function open<T>(sealed: string): T {
  const [v, iv, tag, body] = sealed.split(".");
  if (v !== "v1") throw new Error("Unknown secret format");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8")) as T;
}
