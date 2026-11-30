/**
 * RP-4 — the price of ONE room as Booking Core lists it (server only). Read from the storefront document (60 s isolate
 * cache, no guard: it is public master data) so room pages and cards work while self-booking is still off.
 *  - list prices: storefront.roomRates[coreRoomId] (the room's own price while Core's room pricing is on, else its
 *    class price) — falls back to the class map, then to null (the caller then shows the static data/pricing.ts).
 *  - promotions: Core's PUBLIC promotions that may apply to this room (Core decides the final discount per stay).
 * Never throws: a Core outage must not break a marketing page.
 */
import type { PublicPromotion, RoomClass, Storefront } from "@/shared/booking-kit/types";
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
  extraHourFee: number;
  /** extra-guest surcharge when this class has one: from guest N+1, per guest per stay unit */
  extraGuest: { standardGuests: number; feePerGuest: number } | null;
  promos: PublicPromotion[];
  /** cheapest list price of the three plans (cards: "Từ …") */
  from: number | null;
}

export interface RoomPricingContext {
  rooms: Record<string, RoomPriceInfo>;
  hourly: Storefront["hourly"];
  overnight: Storefront["overnight"];
  dayuse: Storefront["dayuse"];
  bookingWindow: Storefront["bookingWindow"];
  /** RP-6/7: Core discounts only the nights a promotion covers (storefront.promoNightly; absent = false) */
  promoNightly: boolean;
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
    const values = Object.values(rates).filter((v): v is number => typeof v === "number" && v > 0);
    rooms[room.id] = {
      coreRoomId: room.id,
      roomNumber: room.roomNumber,
      roomClass: room.roomClass,
      maxGuests: room.maxGuests,
      rates,
      extraHourFee: src.extraHourFee ?? 60_000,
      extraGuest: sf.extraGuest.roomClasses.includes(room.roomClass) ? { standardGuests: sf.extraGuest.standardGuests, feePerGuest: sf.extraGuest.feePerGuest } : null,
      promos: promosForRoom(sf.publicPromotions ?? [], room, sf.bookingWindow.today),
      from: values.length ? Math.min(...values) : null,
    };
  }
  return { rooms, hourly: sf.hourly, overnight: sf.overnight, dayuse: sf.dayuse, bookingWindow: sf.bookingWindow, promoNightly: sf.promoNightly?.enabled === true };
}

/** The Core prices of a landing room (Premier: same id; Haven/Signature: same room number). */
export function findRoomPrice(ctx: RoomPricingContext | null, landing: { id: string; roomNumber: string }): RoomPriceInfo | null {
  if (!ctx) return null;
  return ctx.rooms[landing.id] ?? Object.values(ctx.rooms).find((r) => r.roomNumber === landing.roomNumber) ?? null;
}

/** Props of the room page price panel, or null (→ the page keeps the old static widget). */
export function panelPropsFor(ctx: RoomPricingContext | null, landing: { id: string; roomNumber: string }, roomLabel: string, bookingOn: boolean) {
  const info = findRoomPrice(ctx, landing);
  if (!ctx || !info) return null;
  return {
    coreRoomId: info.coreRoomId,
    roomLabel,
    roomClass: info.roomClass,
    maxGuests: info.maxGuests,
    rates: info.rates,
    extraHourFee: info.extraHourFee,
    extraGuest: info.extraGuest,
    promos: info.promos,
    shifts: ctx.overnight.shifts.map((s) => ({ code: s.code, start: s.start, end: s.end, label: s.label })),
    dayuse: { checkin: ctx.dayuse.checkin, checkout: ctx.dayuse.checkout },
    hourly: { firstCheckin: ctx.hourly.firstCheckin, lastCheckin: ctx.hourly.lastCheckin, minLead: ctx.bookingWindow.minLeadMinutes },
    promoNightly: ctx.promoNightly,
    bookingWindow: { today: ctx.bookingWindow.today, maxDate: ctx.bookingWindow.maxDate },
    bookingOn,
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
