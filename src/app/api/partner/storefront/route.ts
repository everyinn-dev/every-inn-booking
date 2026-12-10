import { bookingCore, branch2Enabled } from "@/lib/server/bff";
import { gateStorefront } from "@/lib/server/branches";
import { partnerOk, partnerRoute } from "@/lib/server/channels/partner";
import type { Storefront } from "@/shared/booking-kit/types";

export const dynamic = "force-dynamic";

/** PTN-P GET /api/partner/storefront — the same storefront as guests (works while WEB_BOOKING_ENABLED is off). */
export async function GET(req: Request) {
  return partnerRoute(req, { limiter: "SEARCH_RL" }, async (ctx) => {
    const r = await bookingCore.get<Storefront>(ctx.env, "/internal/v1/storefront");
    return partnerOk(ctx, gateStorefront(r.data!, await branch2Enabled()));
  });
}
