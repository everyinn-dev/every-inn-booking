/**
 * PTN-P — server-component side of the partner channel: who is the partner for this page render. Pages cannot set
 * cookies while rendering, so a refreshed assertion is not stored here (the first /api/partner/* call does that).
 */
import { cookies } from "next/headers";
import { bffEnv, BffError } from "../bff";
import { ASSERTION_COOKIE, PARTNER_COOKIE, resolvePartner, safePartnerNext, type PartnerIdentity } from "./partner";

export type PagePartner =
  | { state: "ok"; partner: PartnerIdentity; assertion: string; incomeUrl: string | null }
  | { state: "none" | "expired" | "down" };

export async function pagePartner(): Promise<PagePartner> {
  const jar = await cookies();
  const jwt = jar.get(PARTNER_COOKIE)?.value;
  if (!jwt) return { state: "none" };
  const header = [`${PARTNER_COOKIE}=${jwt}`, jar.get(ASSERTION_COOKIE)?.value ? `${ASSERTION_COOKIE}=${jar.get(ASSERTION_COOKIE)!.value}` : ""].filter(Boolean).join("; ");
  const env = await bffEnv();
  try {
    const r = await resolvePartner(env, header);
    const base = (env.ADMIN_PUBLIC_URL ?? process.env?.ADMIN_PUBLIC_URL ?? "").replace(/\/$/, "");
    return { state: "ok", partner: r.partner, assertion: r.assertion, incomeUrl: base ? `${base}/partner/income` : null };
  } catch (err) {
    return { state: err instanceof BffError && err.status === 401 ? "expired" : "down" };
  }
}

/** /partner?next=<path>[&expired=1] for a page that needs a login. */
export function loginRedirect(next: string, state: PagePartner["state"]): string {
  const q = new URLSearchParams({ next: safePartnerNext(next) });
  if (state === "expired") q.set("expired", "1");
  return `/partner?${q}`;
}

/** "?a=1&b=2" from a Next searchParams object. */
export function queryString(sp: Record<string, string | string[] | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === "string") q.set(k, v);
    else if (Array.isArray(v) && typeof v[0] === "string") q.set(k, v[0]);
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}
