/**
 * PTN-L — server-component side of the partner flow: who is the partner (cookie → Admin, once per render) and
 * which /dat-phong access applies (bookingAccess matrix). Pages cannot set cookies while rendering: a stale cookie
 * is just treated as logged out (/api/doi-tac/me and the next API call clear it).
 */
import { cookies } from "next/headers";
import { bffEnv, partnerBookingEnabled, webBookingEnabled } from "./bff";
import { bookingAccess, fetchPartner, PARTNER_COOKIE, readPartnerCookie, type BookingAccess, type Partner } from "./partnerAuth";

export interface PagePartner {
  access: BookingAccess;
  partner: Partner | null;
  /** PTN-O "Thu nhập ↗" (Admin partner portal) — the only partner link that still leaves the landing */
  incomeUrl: string | null;
}

export async function pagePartner(): Promise<PagePartner> {
  const webOn = await webBookingEnabled();
  const partnerOn = await partnerBookingEnabled();
  let partner: Partner | null = null;
  if (partnerOn) {
    const jar = await cookies();
    const jwt = readPartnerCookie(`${PARTNER_COOKIE}=${jar.get(PARTNER_COOKIE)?.value ?? ""}`);
    if (jwt) {
      const env = await bffEnv();
      const p = await fetchPartner(env, jwt).catch(() => null);
      partner = p && p !== "unavailable" ? p : null;
    }
  }
  const env = await bffEnv();
  const base = (env.ADMIN_PUBLIC_URL ?? process.env?.ADMIN_PUBLIC_URL ?? "").replace(/\/$/, "");
  return { access: bookingAccess(webOn, partnerOn, !!partner), partner, incomeUrl: base ? `${base}/partner/income` : null };
}

/** "?a=1&b=2" from a Next searchParams object (for the /doi-tac ⇄ /dat-phong hand-off). */
export function queryString(sp: Record<string, string | string[] | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === "string") q.set(k, v);
    else if (Array.isArray(v) && typeof v[0] === "string") q.set(k, v[0]);
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}
