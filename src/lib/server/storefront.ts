/**
 * Storefront master data, cached per isolate for 60 s (master data only — CONVENTIONS §4), then revalidated with
 * If-None-Match (Core's ETag moves on every price / promotion / switch write and at VN midnight).
 * Freshness audit: if Core cannot be reached, the last good copy is served for up to 10 minutes (prices that were
 * true a few minutes ago) instead of the hard-coded fallback prices; after that the error surfaces as before.
 */
import type { Storefront } from "@/shared/booking-kit/types";
import { bookingCore, type BffEnv } from "./bff";

const FRESH_MS = 60_000;
const STALE_ON_ERROR_MS = 10 * 60_000;
let cache: { at: number; value: Storefront; etag: string | null } | null = null;

export async function storefront(env: BffEnv): Promise<{ value: Storefront; etag: string | null }> {
  const now = Date.now();
  if (cache && now - cache.at < FRESH_MS) return cache;
  let r: Awaited<ReturnType<typeof bookingCore.get<Storefront>>>;
  try {
    r = await bookingCore.get<Storefront>(env, "/internal/v1/storefront", cache?.etag ?? null);
  } catch (err) {
    if (cache && now - cache.at < STALE_ON_ERROR_MS) {
      console.error(JSON.stringify({ level: "warn", msg: "storefront.stale_served", ageMs: now - cache.at, error: String(err instanceof Error ? err.message : err).slice(0, 200) }));
      return cache;
    }
    throw err;
  }
  if (r.status === 304 && cache) {
    cache = { ...cache, at: Date.now() };
    return cache;
  }
  cache = { at: Date.now(), value: r.data!, etag: r.etag };
  return cache;
}

export function resetStorefrontCache() {
  cache = null;
}
