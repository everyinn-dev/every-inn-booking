import React from "react";
import { getTrackingConfig } from "@/lib/server/siteOrigin";
import { buildGtagInitScript } from "@/lib/tracking";

/**
 * MKT-2 — Google Tag (`gtag.js`) + GA4-ready conversion tracking.
 * Mounted ONLY on public marketing pages (`/`, `/room/[id]`, `/premier/[slug]`, and future `/en*` / policy routes),
 * never on `/partner*` or `/nhan-phong/*`, and disabled on UAT (`saigonliving-dev`) where tracking IDs are empty.
 * React 19 SSR hoists `<script async src="...">` into `<head>` automatically.
 */
export default async function GoogleTag() {
  const cfg = await getTrackingConfig();
  const loaderId = cfg.ga4Id ?? cfg.adsId;
  if (!loaderId) return null;

  const initScript = buildGtagInitScript(cfg);
  if (!initScript) return null;

  return (
    <>
      <script async src={`https://www.googletagmanager.com/gtag/js?id=${loaderId}`} />
      <script id="ei-google-tag" dangerouslySetInnerHTML={{ __html: initScript }} />
    </>
  );
}
