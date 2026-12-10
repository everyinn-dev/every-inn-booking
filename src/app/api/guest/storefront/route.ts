import { bookingCore, branch2Enabled, fail, guard, ok } from "@/lib/server/bff";
import { gateStorefront } from "@/lib/server/branches";
import type { Storefront } from "@/shared/booking-kit/types";

export const dynamic = "force-dynamic";

/** GET /api/guest/storefront — rooms, rates, shifts, booking window, public promotions (ETag → 304). */
export async function GET(req: Request) {
  let requestId = crypto.randomUUID();
  try {
    const g = await guard(req, "SEARCH_RL");
    requestId = g.requestId;
    const r = await bookingCore.get<Storefront>(g.env, "/internal/v1/storefront", req.headers.get("if-none-match"));
    if (r.status === 304) return new Response(null, { status: 304, headers: { etag: r.etag ?? "", "Cache-Control": "private, no-store" } });
    // MP-4: no prop-02 / Premier data leaves the BFF while BRANCH2_ENABLED is off
    return ok(gateStorefront(r.data!, await branch2Enabled()), requestId, 200, r.etag ? { etag: r.etag } : {});
  } catch (err) {
    return fail(err, requestId);
  }
}
