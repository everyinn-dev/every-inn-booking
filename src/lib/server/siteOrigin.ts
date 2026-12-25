/**
 * MKT-1 / MKT-2 — canonical public origin & validated Google Ads / GA4 tracking IDs.
 *  - SITE_ORIGIN defaults to https://saigonliving.hi-everyinn.workers.dev today and flips in one line in wrangler.jsonc
 *    to https://everyinn.vn once the custom domain is attached.
 *  - Tracking IDs are strictly validated against Google tag formats so env strings can never inject arbitrary script.
 */
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { bffEnv, peekBffTestEnv, type BffEnv } from "./bff";

export const DEFAULT_SITE_ORIGIN = "https://saigonliving.hi-everyinn.workers.dev";

const ORIGIN_RE = /^https?:\/\/[A-Za-z0-9.-]+(?::\d+)?$/;
const ADS_ID_RE = /^AW-[0-9]{6,16}$/;
const SEND_TO_RE = /^AW-[0-9]{6,16}\/[A-Za-z0-9_-]{6,48}$/;
const GA4_ID_RE = /^G-[A-Z0-9]{6,16}$/;

export function normalizeSiteOrigin(raw?: string | null): string {
  const trimmed = raw?.trim().replace(/\/+$/, "");
  if (trimmed && ORIGIN_RE.test(trimmed)) return trimmed;
  return DEFAULT_SITE_ORIGIN;
}

function readSyncEnv(): Partial<BffEnv> {
  const injected = peekBffTestEnv();
  if (injected) return injected;
  try {
    return (getCloudflareContext().env as unknown as Partial<BffEnv>) ?? {};
  } catch {
    return {};
  }
}

/** Synchronous origin lookup for MetadataRoute handlers (`robots.ts`, `sitemap.ts`) and sync components (`HotelSchema`). */
export function getSiteOriginSync(): string {
  const env = readSyncEnv();
  const raw = env.SITE_ORIGIN ?? (typeof process !== "undefined" ? process.env?.SITE_ORIGIN : undefined);
  return normalizeSiteOrigin(raw);
}

/** Async origin lookup for Server Components and `generateMetadata()`. */
export async function getSiteOrigin(): Promise<string> {
  const env = await bffEnv();
  const raw = env.SITE_ORIGIN ?? (typeof process !== "undefined" ? process.env?.SITE_ORIGIN : undefined);
  return normalizeSiteOrigin(raw);
}

export interface TrackingConfig {
  adsId: string | null;
  pageviewSendTo: string | null;
  ga4Id: string | null;
}

export function parseTrackingConfig(env: Pick<BffEnv, "GOOGLE_ADS_ID" | "GOOGLE_ADS_PAGEVIEW_SEND_TO" | "GA4_MEASUREMENT_ID">): TrackingConfig {
  const rawAds = env.GOOGLE_ADS_ID?.trim() ?? "";
  const rawSendTo = env.GOOGLE_ADS_PAGEVIEW_SEND_TO?.trim() ?? "";
  const rawGa4 = env.GA4_MEASUREMENT_ID?.trim() ?? "";

  const adsId = ADS_ID_RE.test(rawAds) ? rawAds : null;
  const pageviewSendTo = adsId && SEND_TO_RE.test(rawSendTo) && rawSendTo.startsWith(`${adsId}/`) ? rawSendTo : null;
  const ga4Id = GA4_ID_RE.test(rawGa4) ? rawGa4 : null;
  return { adsId, pageviewSendTo, ga4Id };
}

export async function getTrackingConfig(): Promise<TrackingConfig> {
  const env = await bffEnv();
  return parseTrackingConfig({
    GOOGLE_ADS_ID: env.GOOGLE_ADS_ID ?? (typeof process !== "undefined" ? process.env?.GOOGLE_ADS_ID : undefined),
    GOOGLE_ADS_PAGEVIEW_SEND_TO:
      env.GOOGLE_ADS_PAGEVIEW_SEND_TO ?? (typeof process !== "undefined" ? process.env?.GOOGLE_ADS_PAGEVIEW_SEND_TO : undefined),
    GA4_MEASUREMENT_ID: env.GA4_MEASUREMENT_ID ?? (typeof process !== "undefined" ? process.env?.GA4_MEASUREMENT_ID : undefined),
  });
}
