/*
 * The signing scheme for every call between Convex and n8n (docs/security/signing-and-secrets.md):
 * HMAC-SHA256 over `timestamp.body`, a ±5 minute window, and a separate secret per direction.
 * Web Crypto does the work: `crypto.subtle.verify` compares in constant time by design, so there
 * is no hand-written comparison to get wrong.
 */

export const TIMESTAMP_HEADER = "X-LendLoop-Timestamp";
export const SIGNATURE_HEADER = "X-LendLoop-Signature";
const MAX_SKEW_MS = 5 * 60 * 1000;

const encoder = new TextEncoder();

/** What a POST's signature covers: the timestamp and the raw body, byte for byte. */
export function signedString(timestamp: string, body: string): string {
  return `${timestamp}.${body}`;
}

/** What a GET's signature covers: there's no body, so the method and path stand in for it. */
export function signedGetString(timestamp: string, path: string): string {
  return `${timestamp}.GET.${path}.`;
}

function hmacKey(secret: string, usage: "sign" | "verify") {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
}

/** The signature header's value for a signed string: `sha256=<hex>`. */
export async function sign(secret: string, text: string): Promise<string> {
  const signature = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(secret, "sign"),
    encoder.encode(text),
  );
  const hex = Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0"));
  return `sha256=${hex.join("")}`;
}

/**
 * Whether a request is signed with `secret`: the timestamp is present and within five minutes of
 * `now`, the signature header is well formed, and it matches. The answer is only yes or no, so a
 * caller can't tell anyone which check failed.
 */
export async function verifyRequest(
  secret: string,
  headers: Headers,
  signedFor: (timestamp: string) => string,
  now: number,
): Promise<boolean> {
  const timestamp = headers.get(TIMESTAMP_HEADER) ?? "";
  if (!/^\d{1,16}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > MAX_SKEW_MS) {
    return false;
  }
  const hex = /^sha256=([0-9a-f]{64})$/.exec(headers.get(SIGNATURE_HEADER) ?? "")?.[1];
  if (!hex) return false;
  const signature = new Uint8Array(32);
  for (let i = 0; i < 32; i++) signature[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret, "verify"),
    signature,
    encoder.encode(signedFor(timestamp)),
  );
}
