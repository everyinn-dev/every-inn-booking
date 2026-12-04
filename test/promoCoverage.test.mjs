/**
 * RP-7 — promoCoverage(): the landing's mirror of Booking Core's promotion rules (stamp on the room price box only).
 * Dates: 2026-12-03 = Thu (4), 12-04 = Fri (5), 12-05 = Sat (6), 12-06 = Sun (0), 12-07 = Mon (1).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { promoCoverage, stayNights } from "../src/lib/promoCoverage.ts";
import { toStay } from "../src/shared/booking-kit/stay.ts";

const SHIFTS = [
  { code: "21-9", start: "21:00", end: "09:00", label: "21h – 9h" },
  { code: "22-10", start: "22:00", end: "10:00", label: "22h – 10h" },
  { code: "23-11", start: "23:00", end: "11:00", label: "23h – 11h" },
  { code: "24-12", start: "00:00", end: "12:00", label: "24h – 12h" },
];
const DAY = { checkin: "15:00", checkout: "12:00" };
const TODAY = "2026-11-30";
const promo = (extra = {}) => ({ id: "p", name: "P", discountType: "percentage", discountValue: 10, description: null, ...extra });

/** criteria → the coverage input, check-in instant from the shared toStay() */
function input(criteria, promoNightly = true, today = TODAY) {
  const stay = toStay({ guests: 2, ...criteria }, SHIFTS, {}, DAY);
  return { kind: criteria.kind, date: criteria.date, out: criteria.out, checkinAt: stay.checkinAt, today, promoNightly };
}
const dayuse = (date, out, nightly = true) => input({ kind: "dayuse", date, out }, nightly);
const overnight = (date, shift) => input({ kind: "overnight", date, shift });
const hourly = (date, start) => input({ kind: "hourly", date, start, hours: 3 });

describe("promoCoverage", () => {
  it("stay dates: hourly / overnight = one date, dayuse = check-in … check-out − 1", () => {
    assert.deepEqual(stayNights({ kind: "hourly", date: "2026-12-03" }), ["2026-12-03"]);
    assert.deepEqual(stayNights({ kind: "overnight", date: "2026-12-03" }), ["2026-12-03"]);
    assert.deepEqual(stayNights({ kind: "dayuse", date: "2026-12-03", out: "2026-12-06" }), ["2026-12-03", "2026-12-04", "2026-12-05"]);
    assert.deepEqual(stayNights({ kind: "dayuse", date: "2026-12-03" }), ["2026-12-03"]);
  });

  it("no conditions → all", () => {
    const c = promoCoverage(promo(), dayuse("2026-12-03", "2026-12-05"));
    assert.equal(c.state, "all");
    assert.deepEqual(c.qualifying, ["2026-12-03", "2026-12-04"]);
    assert.equal(promoCoverage(promo(), hourly("2026-12-03", "14:00")).state, "all");
  });

  it("endDate mid-stay (promoNightly on) → partial with the covered nights", () => {
    const c = promoCoverage(promo({ endDate: "2026-12-04" }), dayuse("2026-12-03", "2026-12-06"));
    assert.equal(c.state, "partial");
    assert.deepEqual(c.nights, ["2026-12-03", "2026-12-04", "2026-12-05"]);
    assert.deepEqual(c.qualifying, ["2026-12-03", "2026-12-04"]);
  });

  it("startDate after the stay / endDate before it → none", () => {
    assert.equal(promoCoverage(promo({ startDate: "2026-12-10" }), dayuse("2026-12-03", "2026-12-06")).state, "none");
    assert.equal(promoCoverage(promo({ endDate: "2026-12-01" }), overnight("2026-12-03", "22-10")).state, "none");
  });

  it("promoNightly off → the first night decides the dates, the check-in weekday the whole stay", () => {
    const p = promo({ endDate: "2026-12-04" });
    assert.deepEqual(promoCoverage(p, dayuse("2026-12-03", "2026-12-06", false)), { state: "all", nights: ["2026-12-03", "2026-12-04", "2026-12-05"], qualifying: ["2026-12-03", "2026-12-04", "2026-12-05"] });
    assert.equal(promoCoverage(p, dayuse("2026-12-05", "2026-12-07", false)).state, "none");
    // T2–T5 only: check-in Thu → whole Thu–Sat stay; check-in Sat → none even though Mon is a weekday
    const midweek = promo({ applicableDaysOfWeek: [1, 2, 3, 4] });
    assert.equal(promoCoverage(midweek, dayuse("2026-12-03", "2026-12-06", false)).state, "all");
    assert.equal(promoCoverage(midweek, dayuse("2026-12-05", "2026-12-08", false)).state, "none");
  });

  it("days of week with promoNightly on: each night's own weekday", () => {
    const midweek = promo({ applicableDaysOfWeek: [1, 2, 3, 4] });
    const c = promoCoverage(midweek, dayuse("2026-12-05", "2026-12-08"));
    assert.equal(c.state, "partial");
    assert.deepEqual(c.qualifying, ["2026-12-07"]);
    assert.equal(promoCoverage(midweek, dayuse("2026-12-05", "2026-12-07")).state, "none");
  });

  it("NW-1 overnight 24h–12h: the NIGHT's weekday and date (owner 2026-12-05, same as Booking Core)", () => {
    // night of Thu 12-03: both the 22h and the 24h (Fri 00:00) shifts are Thursday night
    const thuOnly = promo({ applicableDaysOfWeek: [4] });
    assert.equal(promoCoverage(thuOnly, overnight("2026-12-03", "22-10")).state, "all");
    assert.equal(promoCoverage(thuOnly, overnight("2026-12-03", "24-12")).state, "all");
    assert.equal(promoCoverage(promo({ applicableDaysOfWeek: [5] }), overnight("2026-12-03", "24-12")).state, "none");
    // Friday-night promotion → Friday's 24h shift (Sat 00:00) gets it
    assert.equal(promoCoverage(promo({ applicableDaysOfWeek: [5] }), overnight("2026-12-04", "24-12")).state, "all");
    // Sun–Fri promotion → Saturday's 24h shift (Sun 00:00) does not
    assert.equal(promoCoverage(promo({ applicableDaysOfWeek: [0, 1, 2, 3, 4, 5] }), overnight("2026-12-05", "24-12")).state, "none");
    // T7 × Qua đêm excluded → Saturday night 24h excluded, Friday night 24h not
    const exSat = promo({ exclusionRules: [{ days: [6], bookingTypes: ["overnight"] }] });
    assert.equal(promoCoverage(exSat, overnight("2026-12-05", "24-12")).state, "none");
    assert.equal(promoCoverage(exSat, overnight("2026-12-04", "24-12")).state, "all");
    // still the night of 12-03 for the date range (ends 12-03)
    const c = promoCoverage(promo({ endDate: "2026-12-03" }), overnight("2026-12-03", "24-12"));
    assert.equal(c.state, "all");
    assert.deepEqual(c.nights, ["2026-12-03"]);
  });

  it("blackout: one night off with promoNightly on → partial; off → the whole stay is void", () => {
    const p = promo({ blackoutDates: ["2026-12-04"] });
    const on = promoCoverage(p, dayuse("2026-12-03", "2026-12-06"));
    assert.equal(on.state, "partial");
    assert.deepEqual(on.qualifying, ["2026-12-03", "2026-12-05"]);
    assert.equal(promoCoverage(p, dayuse("2026-12-03", "2026-12-06", false)).state, "none");
    assert.equal(promoCoverage(p, overnight("2026-12-04", "22-10")).state, "none");
  });

  it("minNights counts the stay's nights", () => {
    const p = promo({ minNights: 2 });
    assert.equal(promoCoverage(p, dayuse("2026-12-03", "2026-12-04")).state, "none");
    assert.equal(promoCoverage(p, dayuse("2026-12-03", "2026-12-05")).state, "all");
    assert.equal(promoCoverage(p, overnight("2026-12-03", "22-10")).state, "none");
    assert.equal(promoCoverage(promo({ minNights: 1 }), overnight("2026-12-03", "22-10")).state, "all");
  });

  it("applicableBookingTypes: only the listed kinds", () => {
    const p = promo({ applicableBookingTypes: ["overnight", "dayuse"] });
    assert.equal(promoCoverage(p, hourly("2026-12-03", "14:00")).state, "none");
    assert.equal(promoCoverage(p, overnight("2026-12-03", "22-10")).state, "all");
    assert.equal(promoCoverage(promo({ applicableBookingTypes: [] }), hourly("2026-12-03", "14:00")).state, "all");
  });

  it("booking window: compared with today (VN), not the stay", () => {
    const p = promo({ bookingWindowStart: "2026-12-01", bookingWindowEnd: "2026-12-02" });
    assert.equal(promoCoverage(p, overnight("2026-12-03", "22-10")).state, "none"); // today 11-30 is before the window
    assert.equal(promoCoverage(p, input({ kind: "overnight", date: "2026-12-10", shift: "22-10" }, true, "2026-12-01")).state, "all");
    assert.equal(promoCoverage(p, input({ kind: "overnight", date: "2026-12-10", shift: "22-10" }, true, "2026-12-03")).state, "none");
  });

  it("minOrderAmount / holiday stacking never change the state (shown as terms only)", () => {
    const p = promo({ minOrderAmount: 5_000_000, isStackableWithHoliday: false });
    assert.equal(promoCoverage(p, overnight("2026-12-03", "22-10")).state, "all");
  });
  it("PC-1 exclusionRules: Sunday hourly excluded, Sunday overnight kept; a Friday night of a day-use stay dropped", () => {
    const p = promo({ exclusionRules: [{ days: [0], bookingTypes: ["hourly"] }, { days: [5], bookingTypes: ["dayuse"] }] });
    assert.equal(promoCoverage(p, input({ kind: "hourly", date: "2026-12-06", start: "10:00", hours: 3 })).state, "none");
    assert.equal(promoCoverage(p, input({ kind: "overnight", date: "2026-12-06", shift: "22-10" })).state, "all");
    const thuToSun = promoCoverage(p, dayuse("2026-12-03", "2026-12-06"));
    assert.equal(thuToSun.state, "partial");
    assert.deepEqual(thuToSun.qualifying, ["2026-12-03", "2026-12-05"]);
    assert.equal(promoCoverage(p, dayuse("2026-12-04", "2026-12-05")).state, "none");
  });
});
