import { fail, ok } from "@/lib/server/bff";
import { errorCookies, withCookies } from "@/lib/server/partnerAuth";
import { adminFailure, adminPartnerFetch, guardPartnerApi, listQuery, shapeList } from "@/lib/server/partnerOrders";

export const dynamic = "force-dynamic";

/**
 * PTN-O GET /api/doi-tac/requests?status=&cursor= → Admin GET /api/partner/booking-requests (the partner's own
 * requests, keyset 30). If-None-Match / ETag pass through: 304 when nothing changed (the "Đơn của tôi" poll).
 */
export async function GET(req: Request) {
  let requestId = crypto.randomUUID();
  try {
    const g = await guardPartnerApi(req);
    requestId = g.requestId;
    const query = listQuery(new URL(req.url).searchParams);
    const res = await adminPartnerFetch(g, `?${query}`, { ifNoneMatch: req.headers.get("if-none-match") });
    const etag = res.headers.get("etag");
    if (res.status === 304) return new Response(null, { status: 304, headers: { "Cache-Control": "private, no-store", ...(etag ? { ETag: etag } : {}) } });
    if (!res.ok) throw await adminFailure(res);
    return ok(shapeList(await res.json().catch(() => null)), requestId, 200, etag ? { ETag: etag } : {});
  } catch (err) {
    return withCookies(fail(err, requestId), errorCookies(err));
  }
}
