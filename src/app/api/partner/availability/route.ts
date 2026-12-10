import { bookingCore, branch2Enabled, readJson } from "@/lib/server/bff";
import { searchPropertyId } from "@/lib/server/branches";
import { partnerOk, partnerRoute } from "@/lib/server/channels/partner";
import { criteriaStay, parseCriteria } from "@/lib/server/criteria";
import { storefront } from "@/lib/server/storefront";
import type { SearchResult } from "@/shared/booking-kit/types";

export const dynamic = "force-dynamic";

/**
 * PTN-P POST /api/partner/availability — the guest search asked AS the partner (signed assertion): Core adds
 * `price.partnerPricing` (web price + public promotion, no fee, commission) per room.
 */
export async function POST(req: Request) {
  return partnerRoute(req, { limiter: "SEARCH_RL" }, async (ctx, r) => {
    const body = await readJson(r);
    const c = parseCriteria(body);
    const sf = (await storefront(ctx.env)).value;
    const stay = criteriaStay(c, sf);
    const branch2On = await branch2Enabled();
    const roomClass = body.roomClass === "haven" || body.roomClass === "signature" || (branch2On && body.roomClass === "premier") ? body.roomClass : undefined;
    const propertyId = searchPropertyId(branch2On, body.propertyId);
    const result = await bookingCore.post<SearchResult>(
      ctx.env,
      "/internal/v1/availability/search",
      {
        bookingType: stay.bookingType,
        checkinAt: stay.checkinAt,
        checkoutAt: stay.checkoutAt,
        earlyCheckinHours: 0,
        lateCheckoutHours: 0,
        numGuests: c.guests,
        applyPublicPromotions: true,
        ...(roomClass ? { roomClass } : {}),
        ...(propertyId ? { propertyId } : {}),
        ...(stay.bookingType === "overnight" ? { includeAddons: true, includeShiftSummary: true } : {}),
      },
      ctx.actor,
    );
    return partnerOk(ctx, { ...result, criteria: c, shift: stay.shift ?? null });
  });
}
