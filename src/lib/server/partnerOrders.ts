/**
 * PTN-O — "Đơn của tôi" BFF (server only): /api/doi-tac/requests* → Admin /api/partner/booking-requests* over the
 * ADMIN Service Binding, forwarding the partner's Admin JWT (cookie `ei_partner`) as
 * `Cookie: everyinn_admin_session=<jwt>` exactly like /api/partner/me. Admin gates the routes with
 * `guarded("partner.portal")` and Booking Core forces partner_id = me, so the landing never filters by partner.
 *  - ETag / If-None-Match pass straight through (polled list).
 *  - Admin 401/403 → the session is gone: 401 PARTNER_LOGIN_REQUIRED + clear `ei_partner`.
 *  - No module-memory state.
 */
import { BffError, bffEnv, partnerBookingEnabled, sameOrigin, type BffEnv } from "./bff";
import { ADMIN_SESSION_COOKIE, clearPartnerCookie, readPartnerCookie } from "./partnerAuth";
import { ORDER_ID_RE } from "@/lib/booking/partnerOrders";

const ADMIN_BASE = "https://admin.internal";
const ADMIN_PATH = "/api/partner/booking-requests";
/** Admin's listQuery filters (Core STATUS_FILTERS). */
export const ORDER_STATUS_FILTERS = ["all", "open", "closed", "pending", "reviewing", "approved", "rejected", "cancelled", "expired"] as const;
const CURSOR_RE = /^[A-Za-z0-9._:|+-]{1,120}$/;

export interface PartnerApiGuard {
  env: BffEnv;
  requestId: string;
  jwt: string;
}

/** Flag + same-origin (writes) + the partner cookie (no Admin call here: Admin re-reads the account itself). */
export async function guardPartnerApi(req: Request): Promise<PartnerApiGuard> {
  const requestId = crypto.randomUUID();
  if (!(await partnerBookingEnabled())) throw new BffError(503, "FEATURE_DISABLED", "Cổng đối tác chưa mở");
  if (req.method !== "GET" && !sameOrigin(req)) throw new BffError(403, "FORBIDDEN", "Yêu cầu không hợp lệ.");
  const jwt = readPartnerCookie(req.headers.get("cookie"));
  if (!jwt) throw new BffError(401, "PARTNER_LOGIN_REQUIRED", "Bạn cần đăng nhập tài khoản đối tác.");
  return { env: await bffEnv(), requestId, jwt };
}

export function orderId(raw: string | undefined): string {
  const id = String(raw ?? "").trim();
  if (!ORDER_ID_RE.test(id)) throw new BffError(404, "REQUEST_NOT_FOUND", "Không tìm thấy yêu cầu.");
  return id;
}

/** `?status=&cursor=` → Admin `?status=&before=` (unknown status → 400, bad cursor → ignored). */
export function listQuery(params: URLSearchParams): string {
  const status = params.get("status") ?? "all";
  if (!(ORDER_STATUS_FILTERS as readonly string[]).includes(status)) throw new BffError(400, "VALIDATION_FAILED", "Bộ lọc không hợp lệ.");
  const q = new URLSearchParams({ status });
  const cursor = params.get("cursor");
  if (cursor && CURSOR_RE.test(cursor)) q.set("before", cursor);
  return q.toString();
}

/** One Admin call with the partner's session. Network failure / timeout → 503. */
export async function adminPartnerFetch(
  g: PartnerApiGuard,
  path: string,
  init: { method?: string; body?: unknown; ifNoneMatch?: string | null; idempotencyKey?: string } = {},
): Promise<Response> {
  if (!g.env.ADMIN) throw new BffError(503, "PARTNER_UNAVAILABLE", "Cổng đối tác tạm thời chưa sẵn sàng.");
  const headers = new Headers({ accept: "application/json", "x-ei-caller": "landing-bff", "x-request-id": g.requestId, cookie: `${ADMIN_SESSION_COOKIE}=${g.jwt}` });
  if (init.body !== undefined) headers.set("content-type", "application/json");
  if (init.ifNoneMatch) headers.set("if-none-match", init.ifNoneMatch);
  if (init.idempotencyKey) headers.set("idempotency-key", init.idempotencyKey);
  try {
    return await g.env.ADMIN.fetch(
      new Request(`${ADMIN_BASE}${ADMIN_PATH}${path}`, {
        method: init.method ?? "GET",
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        signal: AbortSignal.timeout(8000),
      }),
    );
  } catch {
    throw new BffError(503, "PARTNER_UNAVAILABLE", "Hệ thống đang bận, bạn thử lại sau ít phút nhé.");
  }
}

/** Admin error → BffError (401/403 carry the clear-cookie line, read by errorCookies()). */
export async function adminFailure(res: Response): Promise<BffError> {
  if (res.status === 401 || res.status === 403) {
    return Object.assign(new BffError(401, "PARTNER_LOGIN_REQUIRED", "Phiên đăng nhập đã hết, bạn đăng nhập lại nhé."), { cookies: [clearPartnerCookie()] });
  }
  const b = (await res.json().catch(() => null)) as { error?: unknown; code?: unknown } | null;
  const msg = typeof b?.error === "string" ? b.error : (b?.error as { message?: string } | undefined)?.message;
  const code = typeof b?.code === "string" ? b.code : (b?.error as { code?: string } | undefined)?.code;
  if (res.status === 404) return new BffError(404, "REQUEST_NOT_FOUND", "Không tìm thấy yêu cầu.");
  if (res.status === 409) return new BffError(409, code ?? "VERSION_CONFLICT", msg ?? "Yêu cầu vừa thay đổi, bạn tải lại để xem trạng thái mới nhé.");
  if (res.status >= 500) return new BffError(503, "PARTNER_UNAVAILABLE", "Hệ thống đang bận, bạn thử lại sau ít phút nhé.");
  return new BffError(res.status, code ?? "REQUEST_FAILED", msg ?? "Có lỗi xảy ra, bạn thử lại nhé.");
}

/** Admin list body → { requests, nextCursor: string|null, counts }. */
export function shapeList(b: unknown): { requests: unknown[]; nextCursor: string | null; counts: { pending: number; reviewing: number; open: number } } {
  const x = (b ?? {}) as { requests?: unknown; nextCursor?: { before?: unknown } | null; counts?: { pending?: unknown; reviewing?: unknown; open?: unknown } };
  const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return {
    requests: Array.isArray(x.requests) ? x.requests : [],
    nextCursor: typeof x.nextCursor?.before === "string" ? x.nextCursor.before : null,
    counts: { pending: n(x.counts?.pending), reviewing: n(x.counts?.reviewing), open: n(x.counts?.open) },
  };
}
