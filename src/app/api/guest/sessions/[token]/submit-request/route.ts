import { agent, BffError, fail, ok, readJson } from "@/lib/server/bff";
import { errorCookies, guardBooking, partnerActorHeaders, requirePartner, withCookies } from "@/lib/server/partnerAuth";
import { idempotencyKey, sessionToken } from "@/lib/server/partnerRequest";

export const dynamic = "force-dynamic";

/**
 * PTN-L POST — "Gửi yêu cầu đặt phòng" { expectedGuestTotal } (partner only; Idempotency-Key per click).
 * Core codes pass through: 409 PRICE_CHANGED (session re-priced), HOLD_EXPIRED, HOLD_MISMATCH, DUPLICATE_REQUEST, 429.
 */
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  let requestId = crypto.randomUUID();
  let cookies: string[] = [];
  try {
    const g = await guardBooking(req, "PAID_RL");
    requestId = g.requestId;
    cookies = g.cookies;
    const partner = requirePartner(g);
    const token = await sessionToken(ctx);
    const b = await readJson(req, 1024);
    const expectedGuestTotal = Number(b.expectedGuestTotal);
    if (!Number.isInteger(expectedGuestTotal) || expectedGuestTotal < 0) throw new BffError(400, "VALIDATION_FAILED", "Thiếu tổng tiền khách trả.");
    const r = await agent(g.env, req, "POST", `/internal/v1/web/sessions/${token}/submit-request`, { expectedGuestTotal }, { actor: partnerActorHeaders(partner), headers: idempotencyKey(req) });
    return withCookies(ok(r.data, requestId, r.status), cookies);
  } catch (err) {
    return withCookies(fail(err, requestId), [...cookies, ...errorCookies(err)]);
  }
}
