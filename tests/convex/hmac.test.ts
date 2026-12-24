import { describe, expect, it } from "vitest";
import {
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  sign,
  signedGetString,
  signedString,
  verifyRequest,
} from "../../convex/lib/hmac";

const secret = "a".repeat(64);
const body = '{"idempotencyKey":"overdue:abc:2026-12-24"}';
const now = Date.UTC(2026, 11, 24, 9);

async function headersFor(text: string, { at = now, key = secret } = {}) {
  const timestamp = String(at);
  return new Headers({
    [TIMESTAMP_HEADER]: timestamp,
    [SIGNATURE_HEADER]: await sign(key, signedString(timestamp, text)),
  });
}

const verify = (headers: Headers, text = body) =>
  verifyRequest(secret, headers, (ts) => signedString(ts, text), now);

describe("signing", () => {
  it("signs as sha256=<64 hex characters>", async () => {
    expect(await sign(secret, "x")).toMatch(/^sha256=[0-9a-f]{64}$/);
  });

  it("matches a known HMAC-SHA256 value", async () => {
    // RFC 4231 test case 2.
    expect(await sign("Jefe", "what do ya want for nothing?")).toBe(
      "sha256=5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843",
    );
  });

  it("signs a GET as the method and path in place of a body", () => {
    expect(signedGetString("1", "/n8n/overdue-loans")).toBe("1.GET./n8n/overdue-loans.");
  });
});

describe("verifying", () => {
  it("accepts a correctly signed request", async () => {
    expect(await verify(await headersFor(body))).toBe(true);
  });

  it("accepts a timestamp just inside five minutes either way", async () => {
    expect(await verify(await headersFor(body, { at: now - 299_000 }))).toBe(true);
    expect(await verify(await headersFor(body, { at: now + 299_000 }))).toBe(true);
  });

  it("refuses a tampered body", async () => {
    expect(await verify(await headersFor(body), body.replace("abc", "abd"))).toBe(false);
  });

  it("refuses a signature made with another secret", async () => {
    expect(await verify(await headersFor(body, { key: "b".repeat(64) }))).toBe(false);
  });

  it("refuses a timestamp six minutes old or ahead", async () => {
    expect(await verify(await headersFor(body, { at: now - 6 * 60_000 }))).toBe(false);
    expect(await verify(await headersFor(body, { at: now + 6 * 60_000 }))).toBe(false);
  });

  it("refuses a missing or malformed timestamp", async () => {
    const headers = await headersFor(body);
    headers.delete(TIMESTAMP_HEADER);
    expect(await verify(headers)).toBe(false);
    headers.set(TIMESTAMP_HEADER, "soon");
    expect(await verify(headers)).toBe(false);
  });

  it("refuses a missing or malformed signature", async () => {
    const headers = await headersFor(body);
    const good = headers.get(SIGNATURE_HEADER)!;
    headers.delete(SIGNATURE_HEADER);
    expect(await verify(headers)).toBe(false);
    headers.set(SIGNATURE_HEADER, good.replace("sha256=", "sha1="));
    expect(await verify(headers)).toBe(false);
    headers.set(SIGNATURE_HEADER, good.slice(0, -2));
    expect(await verify(headers)).toBe(false);
    headers.set(SIGNATURE_HEADER, good.toUpperCase());
    expect(await verify(headers)).toBe(false);
  });
});
