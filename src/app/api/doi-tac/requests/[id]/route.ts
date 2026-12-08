import { fail, ok } from "@/lib/server/bff";
import { errorCookies, withCookies } from "@/lib/server/partnerAuth";
import { adminFailure, adminPartnerFetch, guardPartnerApi, orderId } from "@/lib/server/partnerOrders";

export const dynamic = "force-dynamic";

/** PTN-O GET /api/doi-tac/requests/[id] → Admin GET /api/partner/booking-requests/[id] ({ request } with bookings). */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  let requestId = crypto.randomUUID();
  try {
    const g = await guardPartnerApi(req);
    requestId = g.requestId;
    const id = orderId((await ctx.params).id);
    const res = await adminPartnerFetch(g, `/${encodeURIComponent(id)}`);
    if (!res.ok) throw await adminFailure(res);
    const b = (await res.json().catch(() => null)) as { request?: unknown } | null;
    return ok({ request: b?.request ?? null }, requestId);
  } catch (err) {
    return withCookies(fail(err, requestId), errorCookies(err));
  }
}
