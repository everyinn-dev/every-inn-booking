/**
 * MKT-2 — pure tracking helpers for Google Ads (`AW-...`) & GA4 (`G-...`).
 *  - Classifies public contact clicks into canonical GA4/Google Ads lead events:
 *    `contact_zalo`, `contact_whatsapp`, `contact_phone`, `contact_messenger`, `contact_instagram`.
 *  - Defense-in-depth private route guard: never runs on `/partner*` or `/nhan-phong/*` so private partner sessions
 *    and 22-char check-in keys never leak to third-party analytics.
 */
import type { TrackingConfig } from "./server/siteOrigin";

export type ContactEventName =
  | "contact_zalo"
  | "contact_whatsapp"
  | "contact_phone"
  | "contact_messenger"
  | "contact_instagram";

export interface ContactClickMatch {
  event: ContactEventName;
  channel: "zalo" | "whatsapp" | "phone" | "messenger" | "instagram";
}

export function isPrivateTrackingPath(pathname: string): boolean {
  return /^\/(partner|nhan-phong)(\/|$)/i.test(pathname);
}

export function classifyContactHref(href: string | null | undefined): ContactClickMatch | null {
  if (!href) return null;
  const lower = href.trim().toLowerCase();
  if (!lower) return null;
  if (lower.includes("zalo.me")) return { event: "contact_zalo", channel: "zalo" };
  if (lower.includes("wa.me") || lower.includes("whatsapp.com")) return { event: "contact_whatsapp", channel: "whatsapp" };
  if (lower.startsWith("tel:")) return { event: "contact_phone", channel: "phone" };
  if (lower.includes("m.me") || lower.includes("messenger.com")) return { event: "contact_messenger", channel: "messenger" };
  if (lower.includes("instagram.com")) return { event: "contact_instagram", channel: "instagram" };
  return null;
}

/**
 * Builds the inline initialization & delegated lead-click listener script for `GoogleTag`.
 * Assumes IDs were already validated by `parseTrackingConfig()`.
 */
export function buildGtagInitScript(cfg: TrackingConfig): string {
  const { adsId, pageviewSendTo, ga4Id } = cfg;
  if (!adsId && !ga4Id) return "";

  const configLines: string[] = [];
  if (ga4Id) configLines.push(`gtag('config', ${JSON.stringify(ga4Id)});`);
  if (adsId) configLines.push(`gtag('config', ${JSON.stringify(adsId)});`);
  if (pageviewSendTo) {
    configLines.push(`gtag('event', 'conversion', { send_to: ${JSON.stringify(pageviewSendTo)} });`);
  }

  return `(function(){
  if (/^\\/(partner|nhan-phong)(\\/|$)/i.test(window.location.pathname)) return;
  window.dataLayer = window.dataLayer || [];
  function gtag(){window.dataLayer.push(arguments);}
  window.gtag = window.gtag || gtag;
  gtag('js', new Date());
  ${configLines.join("\n  ")}
  if (window.__eiTrackBound) return;
  window.__eiTrackBound = true;
  document.addEventListener('click', function(e) {
    if (/^\\/(partner|nhan-phong)(\\/|$)/i.test(window.location.pathname)) return;
    var t = e.target;
    if (t && t.nodeType === 3) t = t.parentElement;
    if (!t || typeof t.closest !== 'function') return;
    var a = t.closest('a[href]');
    if (!a || !a.href) return;
    var href = a.href.toLowerCase();
    var ev = null, ch = null;
    if (href.indexOf('zalo.me') !== -1) { ev = 'contact_zalo'; ch = 'zalo'; }
    else if (href.indexOf('wa.me') !== -1 || href.indexOf('whatsapp.com') !== -1) { ev = 'contact_whatsapp'; ch = 'whatsapp'; }
    else if (href.indexOf('tel:') === 0) { ev = 'contact_phone'; ch = 'phone'; }
    else if (href.indexOf('m.me') !== -1 || href.indexOf('messenger.com') !== -1) { ev = 'contact_messenger'; ch = 'messenger'; }
    else if (href.indexOf('instagram.com') !== -1) { ev = 'contact_instagram'; ch = 'instagram'; }
    if (ev && typeof window.gtag === 'function') {
      window.gtag('event', ev, {
        event_category: 'lead',
        contact_channel: ch,
        link_url: a.href,
        page_path: window.location.pathname,
        transport_type: 'beacon'
      });
    }
  }, true);
})();`;
}
