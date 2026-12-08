import { BffError, fail, ok, readJson } from "@/lib/server/bff";
import { errorCookies, withCookies } from "@/lib/server/partnerAuth";
import { adminFailure, adminPartnerFetch, guardPartnerApi, orderId } from "@/lib/server/partnerOrders";
import { idempotencyKey } from "@/lib/server/partnerRequest";

export const dynamic = "force-dynamic";

/**
 * PTN-O POST /api/doi-tac/requests/[id]/cancel { expectedVersion } → Admin cancel (same-origin, the browser's
 * Idempotency-Key forwarded; 409 = the request moved on, the page refetches).
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  let requestId = crypto.randomUUID();
  try {
    const g = await guardPartnerApi(req);
    requestId = g.requestId;
    const id = orderId((await ctx.params).id);
    const key = idempotencyKey(req)["idempotency-key"]!;
    const body = await readJson(req, 1024);
    const expectedVersion = Number(body.expectedVersion);
    if (!Number.isInteger(expectedVersion) || expectedVersion < 0) throw new BffError(400, "VALIDATION_FAILED", "Thiếu phiên bản yêu cầu, bạn tải lại trang nhé.");
    const res = await adminPartnerFetch(g, `/${encodeURIComponent(id)}/cancel`, { method: "POST", body: { expectedVersion }, idempotencyKey: key });
    if (!res.ok) throw await adminFailure(res);
    const b = (await res.json().catch(() => null)) as { request?: unknown } | null;
    return ok({ request: b?.request ?? null }, requestId);
  } catch (err) {
    return withCookies(fail(err, requestId), errorCookies(err));
  }
}
