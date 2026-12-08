import { agent, BffError, fail, ok, readJson } from "@/lib/server/bff";
import { errorCookies, guardBooking, partnerActorHeaders, requirePartner, withCookies } from "@/lib/server/partnerAuth";
import { idempotencyKey, sessionToken } from "@/lib/server/partnerRequest";

export const dynamic = "force-dynamic";

/** PTN-L POST — "Huỷ yêu cầu" { expectedVersion } while the request is open. Partner only. */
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
    const expectedVersion = Number(b.expectedVersion);
    if (!Number.isInteger(expectedVersion) || expectedVersion < 1) throw new BffError(400, "VALIDATION_FAILED", "Thiếu phiên bản yêu cầu.");
    const r = await agent(g.env, req, "POST", `/internal/v1/web/sessions/${token}/cancel-request`, { expectedVersion }, { actor: partnerActorHeaders(partner), headers: idempotencyKey(req) });
    return withCookies(ok(r.data, requestId), cookies);
  } catch (err) {
    return withCookies(fail(err, requestId), [...cookies, ...errorCookies(err)]);
  }
}
