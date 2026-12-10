import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { envVar } from "./db.ts";

// TOKEN_ENC_KEY: 32 random bytes, base64 or hex. Generate with:
//   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
export function encryptionKey(): Buffer | null {
  const raw = envVar("TOKEN_ENC_KEY");
  if (!raw) return null;
  const key = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
  return key.length === 32 ? key : null;
}

// AES-256-GCM. Output: v1.<iv>.<tag>.<ciphertext>, all base64url.
export function encrypt(plain: string, key = encryptionKey()): string {
  if (!key) throw new Error("TOKEN_ENC_KEY is missing or not 32 bytes");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

export function decrypt(sealed: string, key = encryptionKey()): string {
  if (!key) throw new Error("TOKEN_ENC_KEY is missing or not 32 bytes");
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Unrecognised token format");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

// https://developers.facebook.com/docs/graph-api/security#appsecret_proof
export function appSecretProof(token: string, appSecret: string): string {
  return createHmac("sha256", appSecret).update(token).digest("hex");
}

export function randomId(bytes = 16): string {
  return randomBytes(bytes).toString("base64url");
}

export function shortCode(length = 8): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(length);
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

// Meta signed_request (deauthorize + data deletion callbacks):
// "<base64url sig>.<base64url payload>", sig = HMAC-SHA256(payload, app secret).
export function parseSignedRequest(signed: string, appSecret: string): Record<string, unknown> | null {
  const [sig, payload] = signed.split(".", 2);
  if (!sig || !payload) return null;
  const expected = createHmac("sha256", appSecret).update(payload).digest();
  const given = Buffer.from(sig.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
    if (typeof data.algorithm === "string" && data.algorithm.toUpperCase() !== "HMAC-SHA256") return null;
    return data;
  } catch {
    return null;
  }
}

export function signRequestForTest(data: Record<string, unknown>, appSecret: string): string {
  const payload = Buffer.from(JSON.stringify({ algorithm: "HMAC-SHA256", ...data })).toString("base64url");
  const sig = createHmac("sha256", appSecret).update(payload).digest("base64url");
  return `${sig}.${payload}`;
}
