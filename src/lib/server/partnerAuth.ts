/**
 * PTN-L — partners (sales agents) booking on this landing, server only.
 *  - identity lives in Admin: login (`/api/auth/login`, partner role only), `/api/partner/me` (fresh re-read per
 *    request — no module-memory cache) and `/api/partner/phone-check` (x-ei-internal secret) over the ADMIN binding.
 *  - the landing keeps the Admin JWT in its own HttpOnly cookie `ei_partner` and forwards it as
 *    `Cookie: everyinn_admin_session=<jwt>` server-to-server only.
 *  - guardBooking(): the two flags (WEB_BOOKING_ENABLED for guests, PARTNER_BOOKING_ENABLED for partners) +
 *    same-origin + rate limit, and the current partner (null for guests).
 */
import { bffEnv, BffError, partnerBookingEnabled, rateLimit, sameOrigin, webBookingEnabled, type BffEnv, type Limiter } from "./bff";

export const PARTNER_COOKIE = "ei_partner";
export const ADMIN_SESSION_COOKIE = "everyinn_admin_session";
const ADMIN_BASE = "https://admin.internal";
const COOKIE_MAX_AGE = 86_400;
const JWT_RE = /^[A-Za-z0-9._~+/=-]{16,4096}$/;

export interface Partner {
  id: number;
  name: string;
  phone: string;
}

export const LOGIN_FAILED_MESSAGE = "Số điện thoại hoặc mật khẩu không đúng";

// ── cookies ────────────────────────────────────────────────────────────────────────────────────

export function partnerCookie(jwt: string): string {
  return `${PARTNER_COOKIE}=${jwt}; Path=/; Max-Age=${COOKIE_MAX_AGE}; HttpOnly; Secure; SameSite=Lax`;
}

export function clearPartnerCookie(): string {
  return `${PARTNER_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}

/** `ei_partner` from a Cookie header (null when absent / malformed). */
export function readPartnerCookie(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() !== PARTNER_COOKIE) continue;
    const v = part.slice(i + 1).trim();
    return v && JWT_RE.test(v) ? v : null;
  }
  return null;
}

/** The Admin session JWT out of the login response's Set-Cookie header(s). */
export function adminJwtFromSetCookie(headers: Headers): string | null {
  const list = typeof headers.getSetCookie === "function" ? headers.getSetCookie() : [];
  const all = list.length ? list : [headers.get("set-cookie") ?? ""];
  for (const line of all) {
    // a combined header may hold several cookies separated by ", " — match the name anywhere
    const m = new RegExp(`(?:^|[;,]\\s*)${ADMIN_SESSION_COOKIE}=([^;,\\s]+)`).exec(line);
    if (m && JWT_RE.test(m[1]!)) return m[1]!;
  }
  return null;
}

/** Appends Set-Cookie lines to a (constructed, mutable) Response. */
export function withCookies(res: Response, cookies: string[]): Response {
  for (const c of cookies) res.headers.append("set-cookie", c);
  return res;
}

/** Core / agent-core actor headers for a partner. */
export function partnerActorHeaders(p: Partner): Record<string, string> {
  return { "x-ei-actor-role": "partner", "x-ei-actor-id": String(p.id), "x-ei-actor-name": encodeURIComponent(p.name) };
}

// ── Admin calls ────────────────────────────────────────────────────────────────────────────────

async function adminFetch(env: BffEnv, path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<Response> {
  if (!env.ADMIN) throw new BffError(503, "PARTNER_UNAVAILABLE", "Cổng đối tác tạm thời chưa sẵn sàng.");
  const headers = new Headers({ accept: "application/json", "x-ei-caller": "landing-bff", ...(init.headers ?? {}) });
  if (init.body !== undefined) headers.set("content-type", "application/json");
  try {
    return await env.ADMIN.fetch(
      new Request(`${ADMIN_BASE}${path}`, { method: init.method ?? "GET", headers, body: init.body === undefined ? undefined : JSON.stringify(init.body), signal: AbortSignal.timeout(8000) }),
    );
  } catch {
    throw new BffError(503, "PARTNER_UNAVAILABLE", "Hệ thống đang bận, bạn thử lại sau ít phút nhé.");
  }
}

/**
 * Admin login, accepted ONLY for a partner. Any other role, a wrong password or a missing cookie → the same generic
 * 401 (the role is never revealed); 403 from Admin (portal off) → 403 "Cổng đối tác chưa mở".
 */
export async function loginPartner(env: BffEnv, phone: string, password: string): Promise<{ jwt: string; name: string }> {
  const res = await adminFetch(env, "/api/auth/login", { method: "POST", body: { phone, password } });
  if (res.status === 403) {
    // Admin also answers 403 for other roles (unknown role / housekeeping off): only its partner-portal message maps
    // to "chưa mở"; anything else stays the generic 401 so the role is never revealed.
    const b = (await res.json().catch(() => null)) as { error?: unknown } | null;
    if (typeof b?.error === "string" && /đối tác/i.test(b.error)) throw new BffError(403, "PARTNER_PORTAL_CLOSED", "Cổng đối tác chưa mở");
    throw new BffError(401, "PARTNER_LOGIN_FAILED", LOGIN_FAILED_MESSAGE);
  }
  if (res.status >= 500) throw new BffError(503, "PARTNER_UNAVAILABLE", "Hệ thống đang bận, bạn thử lại sau ít phút nhé.");
  if (res.status !== 200) throw new BffError(401, "PARTNER_LOGIN_FAILED", LOGIN_FAILED_MESSAGE);
  const body = (await res.json().catch(() => null)) as { role?: string; staff?: { role?: string; fullName?: string } } | null;
  const role = body?.staff?.role ?? body?.role;
  const jwt = adminJwtFromSetCookie(res.headers);
  if (role !== "partner" || !jwt) throw new BffError(401, "PARTNER_LOGIN_FAILED", LOGIN_FAILED_MESSAGE);
  return { jwt, name: String(body?.staff?.fullName ?? "Đối tác").slice(0, 120) };
}

/**
 * Who is behind this JWT (fresh re-read at Admin). null = logged out (401/403/404 → the caller clears the cookie).
 * Admin unreachable / 5xx → "unavailable" (keep the cookie, fail the request).
 */
export async function fetchPartner(env: BffEnv, jwt: string): Promise<Partner | null | "unavailable"> {
  let res: Response;
  try {
    res = await adminFetch(env, "/api/partner/me", { headers: { cookie: `${ADMIN_SESSION_COOKIE}=${jwt}` } });
  } catch {
    return "unavailable";
  }
  if (res.status === 401 || res.status === 403 || res.status === 404) return null;
  if (!res.ok) return "unavailable";
  const b = (await res.json().catch(() => null)) as { id?: unknown; name?: unknown; phone?: unknown } | null;
  const id = Number(b?.id);
  if (!Number.isInteger(id) || id <= 0 || id > 999_999_999_999 || typeof b?.phone !== "string") return null;
  return { id, name: typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 120) : "Đối tác", phone: b.phone };
}

/** Is this phone an active partner login? Fails closed to the guest flow (false) on 404, no secret or any error. */
export async function isPartnerPhone(env: BffEnv, phone: string): Promise<boolean> {
  if (!env.PARTNER_INTERNAL_SECRET || !env.ADMIN) return false;
  try {
    const res = await adminFetch(env, "/api/partner/phone-check", { method: "POST", body: { phone }, headers: { "x-ei-internal": env.PARTNER_INTERNAL_SECRET } });
    if (!res.ok) return false;
    const b = (await res.json().catch(() => null)) as { partner?: unknown } | null;
    return b?.partner === true;
  } catch {
    return false;
  }
}

/** The partner of this request (cookie → Admin), or null. `clear` = the cookie is stale and must be removed. */
export async function currentPartner(env: BffEnv, req: Request): Promise<{ partner: Partner | null; clear: boolean }> {
  const jwt = readPartnerCookie(req.headers.get("cookie"));
  if (!jwt) return { partner: null, clear: false };
  const p = await fetchPartner(env, jwt);
  if (p === "unavailable") throw new BffError(503, "PARTNER_UNAVAILABLE", "Hệ thống đang bận, bạn thử lại sau ít phút nhé.");
  return p ? { partner: p, clear: false } : { partner: null, clear: true };
}

// ── gating ─────────────────────────────────────────────────────────────────────────────────────

export type BookingAccess = "open" | "partner" | "login" | "off";

/**
 * Gating matrix for /dat-phong pages and the guest booking APIs.
 *  web on                         → "open" (guests and partners)
 *  web off, partner on, partner   → "partner"
 *  web off, partner on, no partner→ "login" (pages redirect to /doi-tac, APIs 503 FEATURE_DISABLED)
 *  both off                       → "off" (as before: 404 / 503)
 */
export function bookingAccess(webOn: boolean, partnerOn: boolean, hasPartner: boolean): BookingAccess {
  if (webOn) return "open";
  if (!partnerOn) return "off";
  return hasPartner ? "partner" : "login";
}

export interface BookingGuard {
  env: BffEnv;
  requestId: string;
  /** the logged-in partner (only while PARTNER_BOOKING_ENABLED), else null */
  partner: Partner | null;
  partnerOn: boolean;
  /** Set-Cookie lines to append to the response (a stale `ei_partner` is cleared) */
  cookies: string[];
}

/** guard() for the booking routes, partner-aware. */
export async function guardBooking(req: Request, limiter?: Limiter, key?: string): Promise<BookingGuard> {
  const requestId = crypto.randomUUID();
  const env = await bffEnv();
  const webOn = await webBookingEnabled();
  const partnerOn = await partnerBookingEnabled();
  if (!webOn && !partnerOn) throw new BffError(503, "FEATURE_DISABLED", "Đặt phòng trực tuyến hiện chưa mở. Bạn nhắn Instagram Every Inn để đặt nhé!");
  if (req.method !== "GET" && !sameOrigin(req)) throw new BffError(403, "FORBIDDEN", "Yêu cầu không hợp lệ.");
  let partner: Partner | null = null;
  const cookies: string[] = [];
  if (partnerOn) {
    const cur = await currentPartner(env, req);
    partner = cur.partner;
    if (cur.clear) cookies.push(clearPartnerCookie());
  }
  if (bookingAccess(webOn, partnerOn, !!partner) === "login") {
    throw Object.assign(new BffError(503, "FEATURE_DISABLED", "Đặt phòng trực tuyến hiện chưa mở. Bạn nhắn Instagram Every Inn để đặt nhé!"), { cookies });
  }
  if (limiter) await rateLimit(env, req, limiter, key);
  return { env, requestId, partner, partnerOn, cookies };
}

/** Partner-only routes (split stay, requests): 401 without a valid partner cookie. */
export function requirePartner(g: BookingGuard): Partner {
  if (!g.partner) throw new BffError(401, "PARTNER_LOGIN_REQUIRED", "Bạn cần đăng nhập tài khoản đối tác.");
  return g.partner;
}

/** Cookies a thrown guard error asked to set (stale cookie on a 503). */
export function errorCookies(err: unknown): string[] {
  const c = (err as { cookies?: unknown } | null)?.cookies;
  return Array.isArray(c) ? (c as string[]) : [];
}
