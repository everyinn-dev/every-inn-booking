/**
 * PTN-P — the partner channel of the landing BFF (server only). Guests never pass through here.
 *
 * Identity lives in Admin; the landing holds NO signing key:
 *  - `ei_partner`    = the Admin JWT (HttpOnly, Secure, SameSite=Lax, Max-Age 86400 absolute, never re-issued).
 *  - `ei_partner_as` = the signed partner assertion Admin's `/api/partner/me` returns (HMAC, 120 s). The landing only
 *    reads its payload `exp` (unverified) to decide when to ask Admin again; agent-core and Booking Core verify it.
 *  - requirePartner(): flag → same-origin (mutations) → rate limit → cookie → cached assertion or Admin `/me`
 *    (refresh) → actor headers `x-ei-actor-role: partner`, `x-ei-actor-id`, `x-ei-partner-assertion`.
 *    Admin 401/403/404 → both cookies cleared + 401; Admin down → 503 (never falls back to the guest flow).
 * Never logged: the JWT, the assertion, phones.
 */
import { toVnLocalPhone } from "@/lib/phone";
import { bffEnv, BffError, checkinLinkEnabled, clientIp, fail, ok, partnerBookingEnabled, rateLimit, strictSameOrigin, TOKEN_RE, type BffEnv, type Limiter } from "../bff";

export const PARTNER_COOKIE = "ei_partner";
export const ASSERTION_COOKIE = "ei_partner_as";
export const ADMIN_SESSION_COOKIE = "everyinn_admin_session";
const ADMIN_BASE = "https://admin.internal";
const SESSION_MAX_AGE = 86_400;
const ASSERTION_MAX_AGE = 120;
/** refresh the cached assertion when it has ≤ 10 s left */
const ASSERTION_MARGIN_S = 10;
const JWT_RE = /^[A-Za-z0-9._~+/=-]{16,4096}$/;
const ASSERTION_RE = /^v1\.[A-Za-z0-9_-]{8,2048}\.[A-Za-z0-9_-]{16,128}$/;

export const LOGIN_FAILED_MESSAGE = "Số điện thoại hoặc mật khẩu không đúng";
export const SESSION_EXPIRED_MESSAGE = "Phiên đăng nhập đã hết hạn, bạn đăng nhập lại nhé.";
const BUSY_MESSAGE = "Hệ thống đang bận, bạn thử lại sau ít phút nhé.";

export interface PartnerIdentity {
  id: number;
  name: string;
  /** ISO — the absolute end of the 24 h login (JWT exp) */
  sessionExpiresAt: string | null;
}

export interface PartnerCtx {
  env: BffEnv;
  requestId: string;
  partner: PartnerIdentity;
  /** x-ei-actor-* + x-ei-partner-assertion for agent-core / Booking Core */
  actor: Record<string, string>;
  /** Set-Cookie lines for the response (a refreshed assertion) */
  cookies: string[];
  /** true = the assertion came from the cookie (a downstream PARTNER_ASSERTION_INVALID is worth one refresh) */
  cached: boolean;
}

// ── cookies ────────────────────────────────────────────────────────────────────────────────────

const attrs = (maxAge: number) => `Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
export const partnerCookie = (jwt: string) => `${PARTNER_COOKIE}=${jwt}; ${attrs(SESSION_MAX_AGE)}`;
export const assertionCookie = (token: string, maxAge = ASSERTION_MAX_AGE) => `${ASSERTION_COOKIE}=${token}; ${attrs(Math.max(1, Math.min(ASSERTION_MAX_AGE, maxAge)))}`;
export const clearPartnerCookies = () => [`${PARTNER_COOKIE}=; ${attrs(0)}`, `${ASSERTION_COOKIE}=; ${attrs(0)}`];

export function readCookie(header: string | null | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0 || part.slice(0, i).trim() !== name) continue;
    return part.slice(i + 1).trim() || null;
  }
  return null;
}

export const readPartnerJwt = (cookieHeader: string | null | undefined) => {
  const v = readCookie(cookieHeader, PARTNER_COOKIE);
  return v && JWT_RE.test(v) ? v : null;
};
export const readAssertion = (cookieHeader: string | null | undefined) => {
  const v = readCookie(cookieHeader, ASSERTION_COOKIE);
  return v && ASSERTION_RE.test(v) ? v : null;
};

/** The Admin session JWT out of the login response's Set-Cookie header(s). */
export function adminJwtFromSetCookie(headers: Headers): string | null {
  const list = typeof headers.getSetCookie === "function" ? headers.getSetCookie() : [];
  const all = list.length ? list : [headers.get("set-cookie") ?? ""];
  for (const line of all) {
    const m = new RegExp(`(?:^|[;,]\\s*)${ADMIN_SESSION_COOKIE}=([^;,\\s]+)`).exec(line);
    if (m && JWT_RE.test(m[1]!)) return m[1]!;
  }
  return null;
}

export function withCookies(res: Response, cookies: string[]): Response {
  for (const c of cookies) res.headers.append("set-cookie", c);
  return res;
}

// ── unverified payload reads (refresh timing / display only — never trust) ──────────────────────

function b64urlJson(part: string | undefined): Record<string, unknown> | null {
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (part.length % 4)) % 4);
    const v = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
    return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** `v1.<payload>.<sig>` → { pid, name, exp } (UNVERIFIED). */
export function assertionPayload(token: string | null): { pid: number; name: string; exp: number } | null {
  if (!token || !ASSERTION_RE.test(token)) return null;
  const p = b64urlJson(token.split(".")[1]);
  const pid = Number(p?.pid);
  const exp = Number(p?.exp);
  if (!p || p.v !== 1 || p.aud !== "ei-core" || !Number.isInteger(pid) || pid <= 0 || !Number.isFinite(exp)) return null;
  return { pid, name: typeof p.name === "string" ? p.name.slice(0, 120) : "", exp };
}

/** Admin JWT → { sub, exp } (UNVERIFIED). */
export function jwtPayload(jwt: string | null): { sub: number; exp: number | null } | null {
  if (!jwt) return null;
  const p = b64urlJson(jwt.split(".")[1]);
  const sub = Number(p?.sub);
  if (!p || !Number.isInteger(sub) || sub <= 0) return null;
  const exp = Number(p.exp);
  return { sub, exp: Number.isFinite(exp) ? exp : null };
}

const nowS = () => Math.floor(Date.now() / 1000);

/** A cached assertion is reused while it has > 10 s left and names the JWT's account. */
export function usableAssertion(jwt: string, token: string | null, now = nowS()): { pid: number; name: string; exp: number } | null {
  const a = assertionPayload(token);
  const j = jwtPayload(jwt);
  if (!a || !j || a.pid !== j.sub || a.exp <= now + ASSERTION_MARGIN_S) return null;
  return a;
}

// ── Admin calls (Service Binding, never the public Internet) ───────────────────────────────────

async function adminFetch(env: BffEnv, path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<Response> {
  if (!env.ADMIN) throw new BffError(503, "PARTNER_UNAVAILABLE", BUSY_MESSAGE);
  const headers = new Headers({ accept: "application/json", "x-ei-caller": "landing-bff", ...(init.headers ?? {}) });
  if (init.body !== undefined) headers.set("content-type", "application/json");
  try {
    return await env.ADMIN.fetch(new Request(`${ADMIN_BASE}${path}`, { method: init.method ?? "GET", headers, body: init.body === undefined ? undefined : JSON.stringify(init.body), signal: AbortSignal.timeout(8000) }));
  } catch {
    throw new BffError(503, "PARTNER_UNAVAILABLE", BUSY_MESSAGE);
  }
}

/** Admin login, accepted ONLY for a partner; every other outcome is the same generic 401 (role never revealed). */
export async function loginPartner(env: BffEnv, login: string, password: string): Promise<{ jwt: string }> {
  const res = await adminFetch(env, "/api/auth/login", { method: "POST", body: { phone: login, password } });
  if (res.status === 429) throw new BffError(429, "RATE_LIMIT_EXCEEDED", "Bạn đã thử quá nhiều lần, thử lại sau ít phút nhé.", { retryAfterSeconds: 300 });
  if (res.status >= 500) throw new BffError(503, "PARTNER_UNAVAILABLE", BUSY_MESSAGE);
  if (res.status !== 200) throw new BffError(401, "PARTNER_LOGIN_FAILED", LOGIN_FAILED_MESSAGE);
  const body = (await res.json().catch(() => null)) as { role?: string; staff?: { role?: string } } | null;
  const jwt = adminJwtFromSetCookie(res.headers);
  if ((body?.staff?.role ?? body?.role) !== "partner" || !jwt) throw new BffError(401, "PARTNER_LOGIN_FAILED", LOGIN_FAILED_MESSAGE);
  return { jwt };
}

export type MeResult = { kind: "ok"; partner: PartnerIdentity; assertion: string; assertionExp: number } | { kind: "revoked" } | { kind: "down" };

/** Admin `/api/partner/me` (fresh staff re-read + epoch check) → identity + a fresh assertion. */
export async function fetchMe(env: BffEnv, jwt: string): Promise<MeResult> {
  let res: Response;
  try {
    res = await adminFetch(env, "/api/partner/me", { headers: { cookie: `${ADMIN_SESSION_COOKIE}=${jwt}` } });
  } catch {
    return { kind: "down" };
  }
  if (res.status === 401 || res.status === 403 || res.status === 404) return { kind: "revoked" };
  if (!res.ok) return { kind: "down" };
  const b = (await res.json().catch(() => null)) as { id?: unknown; name?: unknown; sessionExpiresAt?: unknown; assertion?: unknown } | null;
  const id = Number(b?.id);
  const assertion = typeof b?.assertion === "string" && ASSERTION_RE.test(b.assertion) ? b.assertion : null;
  const payload = assertionPayload(assertion);
  if (!Number.isInteger(id) || id <= 0 || !assertion || !payload || payload.pid !== id) return { kind: "down" };
  return {
    kind: "ok",
    assertion,
    assertionExp: payload.exp,
    partner: {
      id,
      name: typeof b?.name === "string" && b.name.trim() ? b.name.trim().slice(0, 120) : "Đối tác",
      sessionExpiresAt: typeof b?.sessionExpiresAt === "string" ? b.sessionExpiresAt : null,
    },
  };
}

/** Best effort: Admin bumps the account's session epoch (every JWT of the account stops working). No Origin = S2S. */
export async function logoutAtAdmin(env: BffEnv, jwt: string): Promise<void> {
  try {
    await adminFetch(env, "/api/partner/logout", { method: "POST", body: {}, headers: { cookie: `${ADMIN_SESSION_COOKIE}=${jwt}` } });
  } catch {
    /* the cookies are cleared anyway */
  }
}

export function actorHeaders(p: PartnerIdentity, assertion: string): Record<string, string> {
  return { "x-ei-actor-role": "partner", "x-ei-actor-id": String(p.id), "x-ei-actor-name": encodeURIComponent(p.name), "x-ei-partner-assertion": assertion };
}

// ── the gate ───────────────────────────────────────────────────────────────────────────────────

const expired = (cookies: string[]) => Object.assign(new BffError(401, "PARTNER_SESSION_EXPIRED", SESSION_EXPIRED_MESSAGE), { cookies });

/** Resolves who the partner is (cookie → cached assertion | Admin /me). `force` skips the cached assertion. */
export async function resolvePartner(env: BffEnv, cookieHeader: string | null, force = false): Promise<{ partner: PartnerIdentity; assertion: string; cookies: string[]; cached: boolean }> {
  const jwt = readPartnerJwt(cookieHeader);
  if (!jwt) throw expired(readCookie(cookieHeader, ASSERTION_COOKIE) ? clearPartnerCookies() : []);
  const j = jwtPayload(jwt);
  // the absolute 24 h: an expired JWT never reaches Admin
  if (!j || (j.exp !== null && j.exp <= nowS())) throw expired(clearPartnerCookies());
  const sessionExpiresAt = j.exp !== null ? new Date(j.exp * 1000).toISOString() : null;
  const cachedToken = force ? null : readAssertion(cookieHeader);
  const cached = cachedToken ? usableAssertion(jwt, cachedToken) : null;
  if (cached && cachedToken) return { partner: { id: cached.pid, name: cached.name || "Đối tác", sessionExpiresAt }, assertion: cachedToken, cookies: [], cached: true };
  const me = await fetchMe(env, jwt);
  if (me.kind === "revoked") throw expired(clearPartnerCookies());
  if (me.kind === "down") throw new BffError(503, "PARTNER_UNAVAILABLE", BUSY_MESSAGE);
  return {
    partner: { ...me.partner, sessionExpiresAt: me.partner.sessionExpiresAt ?? sessionExpiresAt },
    assertion: me.assertion,
    cookies: [assertionCookie(me.assertion, me.assertionExp - nowS())],
    cached: false,
  };
}

export interface RequirePartnerOpts {
  limiter?: Limiter;
  /** rate-limit key; default `partner:<id>` for HOLD/PAID, the IP otherwise */
  key?: (p: PartnerIdentity) => string;
  force?: boolean;
}

/** Flag + same-origin (every non-GET) + identity + rate limit. Throws BffError (with `.cookies` to clear on 401). */
export async function requirePartner(req: Request, opts: RequirePartnerOpts = {}): Promise<PartnerCtx> {
  const requestId = crypto.randomUUID();
  const env = await bffEnv();
  if (!(await partnerBookingEnabled())) throw new BffError(404, "NOT_FOUND", "Không tìm thấy.");
  if (req.method !== "GET" && req.method !== "HEAD" && !strictSameOrigin(req)) throw new BffError(403, "FORBIDDEN", "Yêu cầu không hợp lệ.");
  const r = await resolvePartner(env, req.headers.get("cookie"), opts.force);
  if (opts.limiter) await rateLimit(env, req, opts.limiter, opts.key ? opts.key(r.partner) : clientIp(req));
  return { env, requestId, partner: r.partner, actor: actorHeaders(r.partner, r.assertion), cookies: r.cookies, cached: r.cached };
}

/** Cookies a thrown error asks to set (expired session → clear both). */
export function errorCookies(err: unknown): string[] {
  const c = (err as { cookies?: unknown } | null)?.cookies;
  return Array.isArray(c) ? (c as string[]) : [];
}

const PARTNER_HEADERS = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "private, no-store" };

export function partnerOk(ctx: Pick<PartnerCtx, "requestId" | "cookies">, data: unknown, status = 200): Response {
  return withCookies(ok(data, ctx.requestId, status, PARTNER_HEADERS), ctx.cookies);
}

export function partnerFail(err: unknown, requestId: string, cookies: string[] = []): Response {
  const res = fail(err, requestId);
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return withCookies(res, [...cookies, ...errorCookies(err)]);
}

/**
 * Route wrapper: requirePartner → handler → envelope + cookies. A downstream 401 PARTNER_ASSERTION_INVALID on a
 * cached assertion (clock skew, key rotation) is retried ONCE with a fresh one from Admin — the Cores check the
 * assertion before any side effect, so the retry is safe for writes.
 */
export async function partnerRoute(req: Request, opts: RequirePartnerOpts, handler: (ctx: PartnerCtx, req: Request) => Promise<Response>): Promise<Response> {
  let requestId = crypto.randomUUID();
  let cookies: string[] = [];
  try {
    let ctx = await requirePartner(req, opts);
    requestId = ctx.requestId;
    cookies = ctx.cookies;
    // the body can be read once: keep a copy for the single assertion-refresh retry
    const spare: Request | null = ctx.cached && req.body ? (req.clone() as Request) : null;
    try {
      return withCookies(await handler(ctx, req), ctx.cookies);
    } catch (err) {
      if (!(err instanceof BffError) || err.status !== 401 || err.code !== "PARTNER_ASSERTION_INVALID" || !ctx.cached) throw err;
      ctx = await requirePartner(req, { ...opts, limiter: undefined, force: true });
      cookies = ctx.cookies;
      return withCookies(await handler(ctx, spare ?? req), ctx.cookies);
    }
  } catch (err) {
    // the Cores still refuse a fresh assertion → the login is gone: clear and send the partner to /partner
    if (err instanceof BffError && err.status === 401 && err.code === "PARTNER_ASSERTION_INVALID") return partnerFail(expired(clearPartnerCookies()), requestId);
    return partnerFail(err, requestId, cookies);
  }
}

/**
 * /nhan-phong/<key> is open only while CHECKIN_LINK_ENABLED="true" (owner 2026-12-13: its own switch, turned on with
 * agent-core's CHECKIN_LINK_ENABLED once the real door codes are in — not implied by the partner / guest channels).
 */
export async function checkinKeyEnabled(): Promise<boolean> {
  return checkinLinkEnabled();
}

/** `next` after login: only /partner/* paths of this site, never protocol-relative / encoded tricks. */
export function safePartnerNext(raw: string | null | undefined, fallback = "/partner/dat-phong"): string {
  if (!raw || raw.length > 512) return fallback;
  if (!/^\/partner(\/[A-Za-z0-9\-._~/%]*)?(\?[A-Za-z0-9\-._~=&%+,:]*)?$/.test(raw)) return fallback;
  if (raw.includes("//") || /%2f|%5c|\\/i.test(raw) || raw.includes("..")) return fallback;
  if (raw === "/partner" || raw.startsWith("/partner?")) return fallback;
  return raw;
}

// ── input (thin: agent-core re-validates everything) ───────────────────────────────────────────

const IDEMPOTENCY_RE = /^[A-Za-z0-9._:-]{8,128}$/;

export async function sessionTokenOf(ctx: { params: Promise<{ token: string }> }): Promise<string> {
  const { token } = await ctx.params;
  if (!TOKEN_RE.test(token)) throw new BffError(404, "SESSION_NOT_FOUND", "Phiên đặt phòng không tồn tại.");
  return token;
}

/** The browser's Idempotency-Key (one per user action, reused on retry) → forwarded to agent-core. */
export function idempotencyKeyOf(req: Request): string {
  const k = req.headers.get("idempotency-key");
  if (!k || !IDEMPOTENCY_RE.test(k)) throw new BffError(400, "IDEMPOTENCY_KEY_REQUIRED", "Yêu cầu không hợp lệ, bạn tải lại trang rồi thử lại nhé.");
  return k;
}

const int = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) ? v : null);

/** "Request giá khác": 0 < price < expectedTotal (the total the partner saw), note ≤ 200, versions as integers. */
export function parsePriceRequest(b: Record<string, unknown>): { price: number; note: string; expectedVersion: number; expectedTotal: number } {
  const price = int(b.price);
  const expectedVersion = int(b.expectedVersion);
  const expectedTotal = int(b.expectedTotal);
  if (expectedVersion === null || expectedVersion < 1 || expectedTotal === null || expectedTotal < 0) throw new BffError(400, "VALIDATION_FAILED", "Yêu cầu không hợp lệ, bạn tải lại trang nhé.");
  // owner 14/12: any positive price (no cap vs the system total); the reason is required
  if (price === null || price <= 0) throw new BffError(422, "PRICE_OUT_OF_RANGE", "Nhập giá đề xuất (lớn hơn 0).", { field: "price" });
  if (b.note !== undefined && b.note !== null && typeof b.note !== "string") throw new BffError(400, "VALIDATION_FAILED", "Lý do không hợp lệ.", { field: "note" });
  const note = typeof b.note === "string" ? b.note.trim() : "";
  if (note.length < 2) throw new BffError(422, "PRICE_REASON_REQUIRED", "Nhập lý do request giá để chủ duyệt.", { field: "note" });
  if (note.length > 200) throw new BffError(400, "VALIDATION_FAILED", "Lý do tối đa 200 ký tự.", { field: "note" });
  return { price, expectedVersion, expectedTotal, note };
}

/** Partner guest form → agent-core partner PATCH body. Name required; guest phone OR one social account required. */
export function parsePartnerGuest(b: Record<string, unknown>): Record<string, unknown> {
  const str = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : undefined);
  for (const k of ["promotionCode", "promoCode", "voucherId", "voucherCode", "noVoucher"]) {
    if (b[k] !== undefined && b[k] !== null && b[k] !== "") throw new BffError(400, "NOT_ALLOWED_FOR_PARTNER", "Partner không dùng mã ưu đãi / voucher — giá đã gồm ưu đãi công khai.", { field: k });
  }
  const guestName = str(b.guestName, 120);
  if (!guestName || guestName.length < 2) throw new BffError(400, "VALIDATION_FAILED", "Vui lòng nhập tên khách.", { field: "guestName" });
  const rawPhone = str(b.guestPhone, 32);
  // "+84 906 …" / "0906.123.456" → "0906123456"; anything else goes on as typed and agent-core answers INVALID_PHONE
  const guestPhone = rawPhone ? (toVnLocalPhone(rawPhone) ?? rawPhone) : undefined;
  const guestSocial = str(b.guestSocial, 200);
  if (!guestPhone && !guestSocial) throw new BffError(422, "GUEST_CONTACT_REQUIRED", "Cần SĐT khách hoặc một tài khoản Zalo / Instagram / Facebook.", { field: "guestPhone" });
  const eta = str(b.eta, 5);
  if (eta && !/^([01]\d|2[0-3]):[0-5]\d$/.test(eta)) throw new BffError(400, "VALIDATION_FAILED", "Giờ đến dự kiến dạng HH:mm.", { field: "eta" });
  const numGuests = b.numGuests === undefined || b.numGuests === null || b.numGuests === "" ? undefined : int(Number(b.numGuests));
  if (numGuests !== undefined && (numGuests === null || numGuests < 1 || numGuests > 6)) throw new BffError(400, "VALIDATION_FAILED", "Số khách không hợp lệ.", { field: "numGuests" });
  return {
    guestName,
    ...(guestPhone ? { guestPhone } : {}),
    ...(guestSocial ? { guestSocial } : {}),
    ...(numGuests !== undefined ? { numGuests } : {}),
    ...(eta ? { eta } : {}),
    ...(str(b.note, 500) ? { note: str(b.note, 500) } : {}),
  };
}
