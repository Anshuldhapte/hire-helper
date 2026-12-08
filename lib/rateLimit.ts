// Server-only: stops one visitor from using up the free AI quota for everyone.
// Each visitor (by IP address) gets a few AI calls a minute and a cap per day, shared across
// all AI routes. Counts live in this server's memory: on Vercel each running copy of the app
// keeps its own counts, so this slows down abuse rather than blocking it completely. A shared
// store (e.g. Supabase or Vercel KV) or Vercel's firewall rules can replace it later.
import { errorResponse } from "./ai";

export const LIMITS = { perMinute: 15, perDay: 150 };
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MAX_TRACKED = 10_000; // forget old visitors so memory can't grow without end

type Visitor = { minuteStart: number; minuteCount: number; dayStart: number; dayCount: number };
const visitors = new Map<string, Visitor>();

// Vercel puts the visitor's real address first in x-forwarded-for (and in x-real-ip).
export function visitorKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

// Counts one call. Returns how many seconds to wait if the visitor is over a limit, else 0.
export function takeCall(key: string, now = Date.now()): number {
  let v = visitors.get(key);
  if (!v) {
    if (visitors.size >= MAX_TRACKED) visitors.delete(visitors.keys().next().value!);
    v = { minuteStart: now, minuteCount: 0, dayStart: now, dayCount: 0 };
    visitors.set(key, v);
  }
  if (now - v.minuteStart >= MINUTE) Object.assign(v, { minuteStart: now, minuteCount: 0 });
  if (now - v.dayStart >= DAY) Object.assign(v, { dayStart: now, dayCount: 0 });

  if (v.dayCount >= LIMITS.perDay) return Math.ceil((v.dayStart + DAY - now) / 1000);
  if (v.minuteCount >= LIMITS.perMinute) return Math.ceil((v.minuteStart + MINUTE - now) / 1000);
  v.minuteCount++;
  v.dayCount++;
  return 0;
}

// Use at the top of an AI route: `const limited = rateLimit(request); if (limited) return limited;`
export function rateLimit(request: Request): Response | null {
  const wait = takeCall(visitorKey(request));
  if (wait === 0) return null;
  const res = errorResponse(
    wait > 120 ? "You've used today's limit. Please try again tomorrow." : "Too many requests. Please wait a minute and try again.",
    429,
  );
  res.headers.set("Retry-After", String(wait));
  return res;
}

// For tests only.
export const resetRateLimits = () => visitors.clear();
