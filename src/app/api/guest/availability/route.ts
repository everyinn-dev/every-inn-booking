import { bookingCore, branch2Enabled, fail, ok, readJson } from "@/lib/server/bff";
import { errorCookies, guardBooking, partnerActorHeaders, withCookies } from "@/lib/server/partnerAuth";
import { searchPropertyId } from "@/lib/server/branches";
import { criteriaStay, parseCriteria } from "@/lib/server/criteria";
import { storefront } from "@/lib/server/storefront";
import type { SearchResult } from "@/shared/booking-kit/types";

export const dynamic = "force-dynamic";

/**
 * POST /api/guest/availability — every room for the criteria with the Core price (best public promotion), the
 * overnight add-on buttons and the "còn N phòng" per shift. Other guests' bookings are never exposed (Core).
 */
export async function POST(req: Request) {
  let requestId = crypto.randomUUID();
  let cookies: string[] = [];
  try {
    const g = await guardBooking(req, "SEARCH_RL");
    requestId = g.requestId;
    cookies = g.cookies;
    const body = await readJson(req);
    const c = parseCriteria(body);
    const sf = (await storefront(g.env)).value;
    const stay = criteriaStay(c, sf);
    const branch2On = await branch2Enabled();
    const roomClass =
      body.roomClass === "haven" || body.roomClass === "signature" || (branch2On && body.roomClass === "premier") ? body.roomClass : undefined;
    // MP-4: flag off → Core is asked for prop-01 only (rooms AND the "còn N phòng" shift counts)
    const propertyId = searchPropertyId(branch2On, body.propertyId);
    const result = await bookingCore.post<SearchResult>(g.env, "/internal/v1/availability/search", {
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
    }, g.partner ? partnerActorHeaders(g.partner) : undefined);
    // PTN-L: with the partner actor Core adds price.partnerPricing per room (web price, no fee, commission) — passed through
    return withCookies(ok({ ...result, criteria: c, shift: stay.shift ?? null, partner: g.partner ? { name: g.partner.name } : null }, requestId), cookies);
  } catch (err) {
    return withCookies(fail(err, requestId), [...cookies, ...errorCookies(err)]);
  }
}
