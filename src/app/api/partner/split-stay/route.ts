import { BffError, bookingCore, branch2Enabled, readJson } from "@/lib/server/bff";
import { FIRST_PROPERTY, searchPropertyId } from "@/lib/server/branches";
import { partnerOk, partnerRoute } from "@/lib/server/channels/partner";
import { criteriaStay, parseCriteria } from "@/lib/server/criteria";
import { parseSegments } from "@/lib/server/segments";
import { storefront } from "@/lib/server/storefront";

export const dynamic = "force-dynamic";

/**
 * PTN-P POST /api/partner/split-stay { date, out, guests, propertyId?, roomClass?, segments? } — "Theo ngày" ≥ 2 nights:
 * Core SPL-1 plans (≤ 3, partnerPricing per plan) or, with segments, that plan validated.
 */
export async function POST(req: Request) {
  return partnerRoute(req, { limiter: "SEARCH_RL" }, async (ctx, r) => {
    const body = await readJson(r);
    const c = parseCriteria({ ...body, kind: "dayuse" });
    const sf = (await storefront(ctx.env)).value;
    const stay = criteriaStay(c, sf);
    if (Date.parse(stay.checkoutAt) - Date.parse(stay.checkinAt) < 36 * 3_600_000) throw new BffError(400, "VALIDATION_FAILED", "Ghép phòng cần từ 2 đêm.");
    const propertyId = searchPropertyId(await branch2Enabled(), body.propertyId) ?? FIRST_PROPERTY;
    const roomClass = body.roomClass === "haven" || body.roomClass === "signature" || body.roomClass === "premier" ? body.roomClass : undefined;
    const segments = parseSegments(body.segments, stay);
    const result = await bookingCore.post(
      ctx.env,
      "/internal/v1/availability/split-stay",
      { propertyId, bookingType: "dayuse", checkinAt: stay.checkinAt, checkoutAt: stay.checkoutAt, numGuests: c.guests, earlyCheckinHours: 0, lateCheckoutHours: 0, ...(roomClass ? { roomClass } : {}), ...(segments ? { segments } : {}) },
      ctx.actor,
    );
    return partnerOk(ctx, result);
  });
}
