import { beforeEach, describe, expect, it } from "vitest";
import { LIMITS, rateLimit, resetRateLimits, takeCall, visitorKey } from "./rateLimit";

describe("rate limit", () => {
  beforeEach(resetRateLimits);

  it("allows calls up to the per-minute limit, then asks to wait", () => {
    const t = 1_000_000;
    for (let i = 0; i < LIMITS.perMinute; i++) expect(takeCall("a", t)).toBe(0);
    expect(takeCall("a", t + 1000)).toBe(59);
  });

  it("counts each visitor separately", () => {
    for (let i = 0; i < LIMITS.perMinute; i++) takeCall("a", 0);
    expect(takeCall("b", 0)).toBe(0);
  });

  it("starts a fresh minute after 60 seconds", () => {
    for (let i = 0; i < LIMITS.perMinute; i++) takeCall("a", 0);
    expect(takeCall("a", 60_000)).toBe(0);
  });

  it("stops at the daily cap even across many minutes", () => {
    let t = 0;
    for (let i = 0; i < LIMITS.perDay; i++) {
      if (i % LIMITS.perMinute === 0) t += 60_000;
      expect(takeCall("a", t)).toBe(0);
    }
    expect(takeCall("a", t + 60_000)).toBeGreaterThan(120);
  });

  it("reads the visitor's address from the first x-forwarded-for entry", () => {
    const req = new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } });
    expect(visitorKey(req)).toBe("1.2.3.4");
  });

  it("returns a friendly 429 with Retry-After when over the limit", async () => {
    const req = () => new Request("http://x", { headers: { "x-real-ip": "9.9.9.9" } });
    for (let i = 0; i < LIMITS.perMinute; i++) expect(rateLimit(req())).toBeNull();
    const res = rateLimit(req())!;
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBeTruthy();
    expect((await res.json()).message).toMatch(/wait a minute/);
  });
});
