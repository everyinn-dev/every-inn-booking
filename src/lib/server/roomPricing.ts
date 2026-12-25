/**
 * RP-4 — the price of ONE room as Booking Core lists it (server only). Read from the storefront document (60 s isolate
 * cache, no guard: it is public master data) so room pages and cards work while self-booking is still off.
 *  - list prices: storefront.roomRates[coreRoomId] (the room's own price while Core's room pricing is on, else its
 *    class price) — falls back to the class map, then to null (the caller then shows the static data/pricing.ts).
 *  - promotions: Core's PUBLIC promotions that may apply to this room (Core decides the final discount per stay).
 * Never throws: a Core outage must not break a marketing page.
 */
import type { PromoRatePreview, PublicPromotion, RoomClass, Storefront, StorefrontCampaign } from "@/shared/booking-kit/types";
import { DEFAULT_LOCALE, isDayStayOnlyLocale } from "@/i18n/locales";
import { isDayusePromo } from "@/lib/promoI18n";
import { bffEnv, branch2Enabled } from "./bff";
import { gateStorefront, isBranch2Room } from "./branches";
import { storefront } from "./storefront";

export type PlanKey = "combo3h" | "overnight" | "dayroom";

export interface RoomPriceInfo {
  coreRoomId: string;
  roomNumber: string;
  roomClass: RoomClass;
  maxGuests: number;
  rates: Record<PlanKey, number | null>;
  /** PC-4: Core promo-applied price preview per plan for a standard 1-guest stay starting today (VN) */
  promoRates: Record<PlanKey, PromoRatePreview | null>;
  extraHourFee: number;
  /** extra-guest surcharge when this class has one: from guest N+1, per guest per stay unit */
  extraGuest: { standardGuests: number; feePerGuest: number } | null;
  promos: PublicPromotion[];
  /** cheapest effective price of the three plans after Core public promotions (cards: "Từ …") */
  from: number | null;
  /** original list price of that cheapest plan when discounted, else null */
  fromOriginal: number | null;
  /** PC-3: the room card sticker ("-15%") from Core's public promotions running today; null = none */
  badge: string | null;
}

export interface RoomPricingContext {
  rooms: Record<string, RoomPriceInfo>;
  hourly: Storefront["hourly"];
  overnight: Storefront["overnight"];
  dayuse: Storefront["dayuse"];
  bookingWindow: Storefront["bookingWindow"];
  /** RP-6/7: Core discounts only the nights a promotion covers (storefront.promoNightly; absent = false) */
  promoNightly: boolean;
  /** PC-3: promotion cards (Admin "Chiến dịch" shown on the landing), in display order */
  campaigns: StorefrontCampaign[];
  /** MKT-3b: public promotions list for locale-aware dayuse campaign filtering */
  publicPromotions: PublicPromotion[];
}

/**
 * PC-3: the sticker on a room card — the best public promotion this room can get for a stay starting TODAY (VN):
 * running today, on today's weekday, not excluded today for every booking type, inside its booking window.
 * Biggest percentage first ("-15%"), else the biggest amount ("-100K"). Core still decides the exact discount.
 */
export function promoBadge(promos: readonly PublicPromotion[], today: string): string | null {
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  const running = promos.filter((p) => {
    if (typeof p.minNights === "number" && p.minNights > 1) return false;
    if (p.startDate && p.startDate > today) return false;
    if (p.endDate && p.endDate < today) return false;
    if (p.bookingWindowStart && today < p.bookingWindowStart) return false;
    if (p.bookingWindowEnd && today > p.bookingWindowEnd) return false;
    if ((p.blackoutDates ?? []).includes(today)) return false;
    const days = p.applicableDaysOfWeek ?? [];
    if (days.length > 0 && !days.includes(dow)) return false;
    const types = (p.applicableBookingTypes ?? []).length ? p.applicableBookingTypes! : ["hourly", "overnight", "dayuse"];
    const excluded = (p.exclusionRules ?? []).filter((r) => r.days.includes(dow));
    return types.some((t) => !excluded.some((r) => r.bookingTypes.length === 0 || r.bookingTypes.includes(t)));
  });
  const pct = running.filter((p) => p.discountType === "percentage").sort((a, b) => b.discountValue - a.discountValue)[0];
  if (pct) return `-${pct.discountValue}%`;
  const amt = running.filter((p) => p.discountType === "fixed_amount").sort((a, b) => b.discountValue - a.discountValue)[0];
  if (!amt) return null;
  return amt.discountValue % 1000 === 0 && amt.discountValue < 1_000_000 ? `-${amt.discountValue / 1000}K` : `-${amt.discountValue.toLocaleString("vi-VN")}đ`;
}

/** Landing room → Core room id: Premier pages already use the Core id; Haven/Signature match by room number. */
export function coreRoomIdFor(sf: Pick<Storefront, "rooms">, landing: { id: string; roomNumber: string }): string | null {
  if (sf.rooms.some((r) => r.id === landing.id)) return landing.id;
  return sf.rooms.find((r) => r.roomNumber === landing.roomNumber)?.id ?? null;
}

/** Public promotions that can apply to this room (dates are checked by Core per stay; ended ones are dropped). */
export function promosForRoom(promos: readonly PublicPromotion[], room: { id: string; roomClass: string }, today: string): PublicPromotion[] {
  return promos.filter((p) => {
    if (p.endDate && p.endDate < today) return false;
    if (p.applicableRoomIds && p.applicableRoomIds.length > 0) return p.applicableRoomIds.includes(room.id);
    if (p.applicableRoomClasses && p.applicableRoomClasses.length > 0) return (p.applicableRoomClasses as string[]).includes(room.roomClass);
    return true;
  });
}

export function buildRoomPricing(raw: Storefront, branch2On: boolean): RoomPricingContext {
  const sf = gateStorefront(raw, branch2On);
  const rooms: Record<string, RoomPriceInfo> = {};
  for (const room of sf.rooms) {
    if (!branch2On && isBranch2Room(room)) continue;
    const own = sf.roomRates?.[room.id];
    const cls = (sf.rates as Record<string, { combo3h: number | null; overnight: number | null; dayroom: number | null; extraHourFee: number } | undefined>)[room.roomClass];
    const src = own ?? cls;
    if (!src) continue;
    const rates = { combo3h: src.combo3h ?? null, overnight: src.overnight ?? null, dayroom: src.dayroom ?? null };
    const ownPromo = sf.roomPromoRates?.[room.id];
    const promoRates: Record<PlanKey, PromoRatePreview | null> = {
      combo3h: ownPromo?.combo3h ?? null,
      overnight: ownPromo?.overnight ?? null,
      dayroom: ownPromo?.dayroom ?? null,
    };
    const candidates = (["combo3h", "overnight", "dayroom"] as const)
      .map((k) => {
        const listRate = promoRates[k]?.list ?? rates[k];
        const finalRate = promoRates[k]?.final ?? rates[k];
        if (typeof finalRate !== "number" || finalRate <= 0) return null;
        return { list: typeof listRate === "number" && listRate > 0 ? listRate : finalRate, final: finalRate };
      })
      .filter((x): x is { list: number; final: number } => x !== null)
      .sort((a, b) => a.final - b.final);
    const best = candidates[0] ?? null;
    rooms[room.id] = {
      coreRoomId: room.id,
      roomNumber: room.roomNumber,
      roomClass: room.roomClass,
      maxGuests: room.maxGuests,
      rates,
      promoRates,
      extraHourFee: src.extraHourFee ?? 60_000,
      extraGuest: sf.extraGuest.roomClasses.includes(room.roomClass) ? { standardGuests: sf.extraGuest.standardGuests, feePerGuest: sf.extraGuest.feePerGuest } : null,
      promos: promosForRoom(sf.publicPromotions ?? [], room, sf.bookingWindow.today),
      from: best ? best.final : null,
      fromOriginal: best && best.list > best.final ? best.list : null,
      badge: null,
    };
    rooms[room.id]!.badge = promoBadge(rooms[room.id]!.promos, sf.bookingWindow.today);
  }
  return {
    rooms,
    hourly: sf.hourly,
    overnight: sf.overnight,
    dayuse: sf.dayuse,
    bookingWindow: sf.bookingWindow,
    promoNightly: sf.promoNightly?.enabled === true,
    campaigns: sf.campaigns ?? [],
    publicPromotions: sf.publicPromotions ?? [],
  };
}

/** MKT-3b: Card sticker for a specific locale — non-VI locales consider ONLY dayuse-eligible public promotions. */
export function promoBadgeForLocale(promos: readonly PublicPromotion[], today: string, locale: string = DEFAULT_LOCALE): string | null {
  if (!isDayStayOnlyLocale(locale)) return promoBadge(promos, today);
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  const running = promos.filter((p) => {
    if (!isDayusePromo(p)) return false;
    if (typeof p.minNights === "number" && p.minNights > 1) return false;
    if (p.startDate && p.startDate > today) return false;
    if (p.endDate && p.endDate < today) return false;
    if (p.bookingWindowStart && today < p.bookingWindowStart) return false;
    if (p.bookingWindowEnd && today > p.bookingWindowEnd) return false;
    if ((p.blackoutDates ?? []).includes(today)) return false;
    const days = p.applicableDaysOfWeek ?? [];
    if (days.length > 0 && !days.includes(dow)) return false;
    const excluded = (p.exclusionRules ?? []).filter((r) => r.days.includes(dow));
    return !excluded.some((r) => r.bookingTypes.length === 0 || r.bookingTypes.includes("dayuse"));
  });
  const pct = running.filter((p) => p.discountType === "percentage").sort((a, b) => b.discountValue - a.discountValue)[0];
  if (pct) return `-${pct.discountValue}%`;
  const amt = running.filter((p) => p.discountType === "fixed_amount").sort((a, b) => b.discountValue - a.discountValue)[0];
  if (!amt) return null;
  return amt.discountValue % 1000 === 0 && amt.discountValue < 1_000_000 ? `-${amt.discountValue / 1000}K` : `-${amt.discountValue.toLocaleString("en-US")}₫`;
}

/** The Core prices of a landing room (Premier: same id; Haven/Signature: same room number). */
export function findRoomPrice(ctx: RoomPricingContext | null, landing: { id: string; roomNumber: string }): RoomPriceInfo | null {
  if (!ctx) return null;
  return ctx.rooms[landing.id] ?? Object.values(ctx.rooms).find((r) => r.roomNumber === landing.roomNumber) ?? null;
}

/**
 * MKT-3b: Locale-aware room pricing view.
 * - `vi`: cheapest across `combo3h`, `overnight`, `dayroom` (identical to `findRoomPrice`).
 * - non-VI (`en`, `ko`, `ja`…): STRICTLY Daily Stay (`dayroom` / `dayuse`), hiding hourly & overnight rates and promos.
 */
export function findRoomPriceForLocale(
  ctx: RoomPricingContext | null,
  landing: { id: string; roomNumber: string },
  locale: string = DEFAULT_LOCALE,
): RoomPriceInfo | null {
  const info = findRoomPrice(ctx, landing);
  if (!ctx || !info || !isDayStayOnlyLocale(locale)) return info;
  const dayList = info.promoRates.dayroom?.list ?? info.rates.dayroom;
  const dayFinal = info.promoRates.dayroom?.final ?? info.rates.dayroom;
  const dayPromos = info.promos.filter(isDayusePromo);
  return {
    ...info,
    rates: { combo3h: null, overnight: null, dayroom: info.rates.dayroom },
    promoRates: { combo3h: null, overnight: null, dayroom: info.promoRates.dayroom },
    promos: dayPromos,
    from: typeof dayFinal === "number" && dayFinal > 0 ? dayFinal : null,
    fromOriginal: typeof dayList === "number" && typeof dayFinal === "number" && dayList > dayFinal ? dayList : null,
    badge: promoBadgeForLocale(dayPromos, ctx.bookingWindow.today, locale),
  };
}

/** Props of the room page price panel, or null (→ the page keeps the old static widget). */
export function panelPropsFor(
  ctx: RoomPricingContext | null,
  landing: { id: string; roomNumber: string },
  roomLabel: string,
  bookingOn: boolean,
  locale: string = DEFAULT_LOCALE,
) {
  const info = findRoomPriceForLocale(ctx, landing, locale);
  if (!ctx || !info) return null;
  return {
    coreRoomId: info.coreRoomId,
    roomLabel,
    roomClass: info.roomClass,
    maxGuests: info.maxGuests,
    rates: info.rates,
    promoRates: info.promoRates,
    extraHourFee: info.extraHourFee,
    extraGuest: info.extraGuest,
    promos: info.promos,
    shifts: ctx.overnight.shifts.map((s) => ({ code: s.code, start: s.start, end: s.end, label: s.label })),
    dayuse: { checkin: ctx.dayuse.checkin, checkout: ctx.dayuse.checkout },
    hourly: { firstCheckin: ctx.hourly.firstCheckin, lastCheckin: ctx.hourly.lastCheckin, minLead: ctx.bookingWindow.minLeadMinutes },
    promoNightly: ctx.promoNightly,
    bookingWindow: { today: ctx.bookingWindow.today, maxDate: ctx.bookingWindow.maxDate },
    bookingOn,
    locale,
  };
}

/** Room prices for the landing, or null when Core is unreachable (callers fall back to data/pricing.ts). */
export async function loadRoomPricing(): Promise<RoomPricingContext | null> {
  try {
    const [env, branch2On] = await Promise.all([bffEnv(), branch2Enabled()]);
    if (!env.BOOKING_CORE) return null;
    const { value } = await storefront(env);
    return buildRoomPricing(value, branch2On);
  } catch (err) {
    console.error(JSON.stringify({ level: "warn", msg: "room_pricing.unavailable", error: String(err instanceof Error ? err.message : err).slice(0, 200) }));
    return null;
  }
}
