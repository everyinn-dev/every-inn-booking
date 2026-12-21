import { BffError, bookingCore, branch2Enabled, fail, guardFeature, ok, readJson, roomPricingEnabled } from "@/lib/server/bff";
import { isBranch2Room } from "@/lib/server/branches";
import { criteriaStay, parseCriteria } from "@/lib/server/criteria";
import { storefront } from "@/lib/server/storefront";
import type { SearchResult } from "@/shared/booking-kit/types";

export const dynamic = "force-dynamic";

/**
 * RP-4 POST /api/guest/room-price — the live price of ONE room for one stay (room page price panel).
 * Behind ROOM_PRICING_ENABLED (not WEB_BOOKING_ENABLED: the panel works while self-booking is off).
 * Body: { roomId, kind, date, shift?, start?, hours?, out?, guests }. The server derives the instants (D1) and asks
 * Core /availability/search for that room's class + branch with the best public promotion applied, then returns only
 * that room: available / reason / price lines. Nothing about other guests or bookings is exposed (Core).
 */
export async function POST(req: Request) {
  let requestId = crypto.randomUUID();
  try {
    const g = await guardFeature(req, roomPricingEnabled, "SEARCH_RL");
    requestId = g.requestId;
    const body = await readJson(req);
    const roomId = String(body.roomId ?? "");
    if (!/^[a-z]{3,9}-(\d{3}|pre\d{2})$/.test(roomId)) throw new BffError(400, "VALIDATION_FAILED", "Phòng không hợp lệ.");
    const c = parseCriteria(body);
    const sf = (await storefront(g.env)).value;
    const room = sf.rooms.find((r) => r.id === roomId);
    if (!room || (isBranch2Room(room) && !(await branch2Enabled()))) throw new BffError(404, "ROOM_NOT_FOUND", "Phòng không tồn tại.");
    if (c.guests > room.maxGuests) throw new BffError(422, "TOO_MANY_GUESTS", `Phòng này tối đa ${room.maxGuests} khách.`);
    const stay = criteriaStay(c, sf);
    const result = await bookingCore.post<SearchResult>(g.env, "/internal/v1/availability/search", {
      bookingType: stay.bookingType,
      checkinAt: stay.checkinAt,
      checkoutAt: stay.checkoutAt,
      earlyCheckinHours: 0,
      lateCheckoutHours: 0,
      numGuests: c.guests,
      applyPublicPromotions: true,
      includePlanRates: true,
      roomClass: room.roomClass,
      ...(room.propertyId ? { propertyId: room.propertyId } : {}),
    });
    const mine = result.rooms.find((r) => r.room.id === roomId);
    if (!mine) throw new BffError(404, "ROOM_NOT_FOUND", "Phòng không tồn tại.");
    return ok(
      {
        roomId,
        criteria: c,
        checkinAt: stay.checkinAt,
        checkoutAt: stay.checkoutAt,
        available: mine.available,
        reason: mine.reasons[0]?.message ?? null,
        price: mine.price
          ? {
              basePrice: mine.price.basePrice,
              holidaySurcharge: mine.price.holidaySurcharge ?? 0,
              extraGuestFee: mine.price.extraGuestFee ?? 0,
              extraFee: mine.price.extraFee ?? 0,
              subtotal: mine.price.subtotal,
              total: mine.price.total ?? mine.price.subtotal,
              promotion: mine.price.promotion
                ? {
                    id: mine.price.promotion.id ?? null,
                    name: mine.price.promotion.name,
                    discount: mine.price.promotion.discount,
                    appliedNights: mine.price.promotion.appliedNights ?? null,
                    totalNights: mine.price.promotion.totalNights ?? null,
                    stack: mine.price.promotion.stack?.map((x) => ({ id: x.id, name: x.name, discount: x.discount })) ?? null,
                  }
                : null,
              lines: mine.price.lines,
            }
          : null,
        planRates: result.planPromoRates?.[roomId] ?? null,
      },
      requestId,
    );
  } catch (err) {
    return fail(err, requestId);
  }
}
