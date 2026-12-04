/**
 * RP-7 — does a public promotion cover the stay the guest is looking at? A pure mirror of Booking Core's rules, used
 * only to SHOW a promotion stamp on the room price box (the landing never subtracts a discount: Core quotes it).
 *
 * Stay dates are business dates (VN):
 *  - hourly    → the check-in date;
 *  - overnight → the NIGHT date (criteria.date; a 00:00 shift still belongs to the previous night's date);
 *  - dayuse    → every date from check-in to check-out − 1 (N nights).
 * Day of week (0 = Sun … 6 = Sat):
 *  - hourly → the check-in date's weekday; overnight → the NIGHT's weekday (NW-1: the 24h–12h shift of Friday,
 *    checked in at 00:00 Saturday, is a Friday — as Booking Core judges it);
 *  - dayuse with promoNightly on → each night's own weekday; off → the first night's weekday decides the whole stay.
 * promoNightly on + several nights: a night qualifies when it is inside startDate…endDate, on an allowed weekday and
 * not a blackout date; ≥ 1 qualifying night → 'partial' (or 'all' when every night qualifies).
 * Otherwise (promoNightly off, or one night): the first night decides start/end, any blackout night voids the stay
 * and the check-in weekday decides → 'all' or 'none'.
 * Always: minNights (> 1), applicableBookingTypes (non-empty) and bookingWindowStart/End against today (VN).
 * PC-1 exclusionRules ("this weekday, not this booking type") follow the same weekday as above.
 * Rooms / classes are already filtered (promosForRoom). minOrderAmount and holidays are not known here (terms only).
 */
import type { PublicPromotion } from "../shared/booking-kit/types";
import { addDays } from "../shared/booking-kit/stay";

export type CoverageState = "all" | "partial" | "none";

export interface CoverageStay {
  kind: "hourly" | "overnight" | "dayuse";
  /** hourly: the day · overnight: the night date · dayuse: the check-in date */
  date: string;
  /** dayuse: the check-out date (absent / not after date → 1 night) */
  out?: string;
  /** check-in instant (UTC ISO or epoch ms) */
  checkinAt: string | number;
  /** VN date the booking is made */
  today: string;
  /** storefront.promoNightly.enabled */
  promoNightly: boolean;
}

export interface Coverage {
  state: CoverageState;
  /** the stay's business dates */
  nights: string[];
  /** the dates the promotion covers (empty when 'none') */
  qualifying: string[];
}

const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** The stay's business dates (see the module comment). */
export function stayNights(stay: Pick<CoverageStay, "kind" | "date" | "out">): string[] {
  if (stay.kind !== "dayuse") return [stay.date];
  const out = stay.out && stay.out > stay.date ? stay.out : addDays(stay.date, 1);
  const nights: string[] = [];
  for (let d = stay.date; d < out && nights.length < 366; d = addDays(d, 1)) nights.push(d);
  return nights;
}

export function promoCoverage(promo: PublicPromotion, stay: CoverageStay): Coverage {
  const nights = stayNights(stay);
  const none: Coverage = { state: "none", nights, qualifying: [] };

  // stay-wide conditions
  const types = promo.applicableBookingTypes ?? [];
  if (types.length > 0 && !types.includes(stay.kind)) return none;
  if (typeof promo.minNights === "number" && promo.minNights > 1 && nights.length < promo.minNights) return none;
  if (promo.bookingWindowStart && stay.today < promo.bookingWindowStart) return none;
  if (promo.bookingWindowEnd && stay.today > promo.bookingWindowEnd) return none;

  const days = promo.applicableDaysOfWeek ?? [];
  const dayOk = (dow: number) => days.length === 0 || days.includes(dow);
  const inRange = (d: string) => (!promo.startDate || d >= promo.startDate) && (!promo.endDate || d <= promo.endDate);
  const blackout = new Set(promo.blackoutDates ?? []);
  const excluded = (dow: number) => (promo.exclusionRules ?? []).some((r) => r.days.includes(dow) && (r.bookingTypes.length === 0 || r.bookingTypes.includes(stay.kind)));

  if (stay.promoNightly && stay.kind === "dayuse" && nights.length > 1) {
    const qualifying = nights.filter((n) => inRange(n) && dayOk(weekday(n)) && !excluded(weekday(n)) && !blackout.has(n));
    if (qualifying.length === 0) return none;
    return { state: qualifying.length === nights.length ? "all" : "partial", nights, qualifying };
  }

  // first night decides
  if (!inRange(nights[0]!)) return none;
  if (nights.some((n) => blackout.has(n))) return none;
  // NW-1: the first NIGHT's weekday (hourly/dayuse: the check-in date; overnight: the night date, even for a 00:00 shift)
  const nightDow = weekday(nights[0]!);
  if (!dayOk(nightDow) || excluded(nightDow)) return none;
  return { state: "all", nights, qualifying: [...nights] };
}
