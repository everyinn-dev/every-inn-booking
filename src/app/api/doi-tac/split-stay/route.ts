import { BffError, bookingCore, branch2Enabled, fail, ok, readJson } from "@/lib/server/bff";
import { FIRST_PROPERTY, searchPropertyId } from "@/lib/server/branches";
import { criteriaStay, parseCriteria } from "@/lib/server/criteria";
import { errorCookies, guardBooking, partnerActorHeaders, requirePartner, withCookies } from "@/lib/server/partnerAuth";
import { parseSegments } from "@/lib/server/segments";
import { storefront } from "@/lib/server/storefront";

export const dynamic = "force-dynamic";

/**
 * PTN-L POST /api/doi-tac/split-stay { date, out, guests, propertyId?, roomClass?, segments? } — partners only.
 * "Theo ngày" ≥ 2 nights: Core SPL-1 plans (≤ 3, with partnerPricing per plan) or, with segments, that plan validated.
 */
export async function POST(req: Request) {
  let requestId = crypto.randomUUID();
  let cookies: string[] = [];
  try {
    const g = await guardBooking(req, "SEARCH_RL");
    requestId = g.requestId;
    cookies = g.cookies;
    const partner = requirePartner(g);
    const body = await readJson(req);
    const c = parseCriteria({ ...body, kind: "dayuse" });
    const sf = (await storefront(g.env)).value;
    const stay = criteriaStay(c, sf);
    if (Date.parse(stay.checkoutAt) - Date.parse(stay.checkinAt) < 36 * 3_600_000) throw new BffError(400, "VALIDATION_FAILED", "Ghép phòng cần từ 2 đêm.");
    const propertyId = searchPropertyId(await branch2Enabled(), body.propertyId) ?? FIRST_PROPERTY;
    const roomClass = body.roomClass === "haven" || body.roomClass === "signature" || body.roomClass === "premier" ? body.roomClass : undefined;
    const segments = parseSegments(body.segments, stay);
    const result = await bookingCore.post(
      g.env,
      "/internal/v1/availability/split-stay",
      {
        propertyId,
        bookingType: "dayuse",
        checkinAt: stay.checkinAt,
        checkoutAt: stay.checkoutAt,
        numGuests: c.guests,
        earlyCheckinHours: 0,
        lateCheckoutHours: 0,
        ...(roomClass ? { roomClass } : {}),
        ...(segments ? { segments } : {}),
      },
      partnerActorHeaders(partner),
    );
    return withCookies(ok(result, requestId), cookies);
  } catch (err) {
    return withCookies(fail(err, requestId), [...cookies, ...errorCookies(err)]);
  }
}
