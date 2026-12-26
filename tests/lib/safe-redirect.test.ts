import { describe, expect, it } from "vitest";
import { sameSitePath } from "@/lib/safe-redirect";

const host = "localhost:3800";

describe("sameSitePath", () => {
  it("keeps paths and full URLs on this site", () => {
    expect(sameSitePath("/tools/abc", host)).toBe("/tools/abc");
    expect(sameSitePath("http://localhost:3800/tools/abc?x=1", host)).toBe("/tools/abc?x=1");
  });

  it("refuses other sites and other schemes", () => {
    expect(sameSitePath("https://evil.example/tools", host)).toBeNull();
    expect(sameSitePath("//evil.example/tools", host)).toBeNull();
    expect(sameSitePath("javascript:alert(1)", host)).toBeNull();
    expect(sameSitePath("http://localhost:4000/tools", host)).toBeNull();
  });

  it("gives null for nothing", () => {
    expect(sameSitePath(undefined, host)).toBeNull();
    expect(sameSitePath("", host)).toBeNull();
  });
});
