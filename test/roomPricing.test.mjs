/**
 * RP-4 — per-room prices on the landing (ROOM_PRICING_ENABLED): flag gating (prod off), the live room price route
 * (independent of self-booking, branch-2 rooms hidden while BRANCH2 is off), the storefront → room price mapping and
 * the home page keeping the price table while the flag is off.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, it } from "node:test";
import { roomPricingEnabled, setBffTestEnv } from "../src/lib/server/bff.ts";
import { gateStorefront } from "../src/lib/server/branches.ts";
import { buildRoomPricing, findRoomPrice, panelPropsFor, promosForRoom } from "../src/lib/server/roomPricing.ts";
import { resetStorefrontCache } from "../src/lib/server/storefront.ts";
import { mockBookingCore, storefrontDoc } from "../src/lib/server/devMock.ts";
import * as roomPrice from "../src/app/api/guest/room-price/route.ts";

const resolve = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const ORIGIN = "https://saigonliving.test";
const limiter = { limit: async () => ({ success: true }) };
const env = (extra = {}) => ({ BOOKING_CORE: mockBookingCore(), ROOM_PRICING_ENABLED: "true", WEB_BOOKING_ENABLED: "false", BRANCH2_ENABLED: "false", SEARCH_RL: limiter, ...extra });
const post = (body, headers = {}) =>
  roomPrice.POST(new Request(`${ORIGIN}/api/guest/room-price`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json", ...headers }, body: JSON.stringify(body) }));
const nextNight = () => new Date(Date.now() + 7 * 3600_000 + 3 * 86_400_000).toISOString().slice(0, 10);

beforeEach(() => {
  resetStorefrontCache();
  setBffTestEnv(env());
});

describe("RP-4 flag", () => {
  it("wrangler.jsonc: ROOM_PRICING_ENABLED on in production (D-12 go-live 2026-11-30) with self-booking and loyalty still off, branch 2 on (MP-6); on in env.dev", () => {
    const raw = readFileSync(resolve("../wrangler.jsonc"), "utf8");
    assert.match(raw, /"WEB_BOOKING_ENABLED": "false",\s*"LOYALTY_ENABLED": "false",\s*"BRANCH2_ENABLED": "true",[\s\S]*?"ROOM_PRICING_ENABLED": "true"/);
    assert.match(raw, /"BRANCH2_ENABLED": "true",\s*"ROOM_PRICING_ENABLED": "true"/);
  });

  it("roomPricingEnabled() fails closed", async () => {
    for (const val of [undefined, "false", "0", "", "TRUE", "yes"]) {
      setBffTestEnv({ ROOM_PRICING_ENABLED: val });
      assert.equal(await roomPricingEnabled(), false, String(val));
    }
    setBffTestEnv({ ROOM_PRICING_ENABLED: "true" });
    assert.equal(await roomPricingEnabled(), true);
  });

  it("flag off keeps today's pages: home renders the price table, room pages the static widget", () => {
    const home = readFileSync(resolve("../src/app/page.tsx"), "utf8");
    assert.match(home, /roomPricingEnabled\(\)/);
    assert.match(home, /\{!roomPricingOn && <Pricing showPremier=\{branch2On\} campaigns=\{campaigns\} \/>\}/);
    for (const rel of ["../src/app/room/[id]/page.tsx", "../src/app/premier/[slug]/page.tsx"]) {
      const src = readFileSync(resolve(rel), "utf8");
      assert.match(src, /roomPricingOn \? await loadRoomPricing\(\) : null/, rel);
      assert.match(src, /\{panel \? <RoomPricePanel \{\.\.\.panel\} \/> : <RoomBookingWidget priceClass=/, rel);
    }
    // the old components are kept (revert = flag off)
    for (const rel of ["../src/components/Pricing.tsx", "../src/components/PromoShowcase.tsx", "../src/components/RoomBookingWidget.tsx"]) {
      assert.ok(readFileSync(resolve(rel), "utf8").length > 0, rel);
    }
  });
});

describe("POST /api/guest/room-price", () => {
  it("flag off → 503 (even with self-booking on)", async () => {
    setBffTestEnv(env({ ROOM_PRICING_ENABLED: "false", WEB_BOOKING_ENABLED: "true" }));
    const res = await post({ roomId: "sig-202", kind: "overnight", date: nextNight(), guests: 2 });
    assert.equal(res.status, 503);
  });

  it("works while self-booking is off: that room's live price, promotion and status only", async () => {
    const res = await post({ roomId: "sig-202", kind: "overnight", date: nextNight(), shift: "22-10", guests: 2 });
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control"), /no-store/);
    const { data } = await res.json();
    assert.equal(data.roomId, "sig-202");
    assert.equal(data.price.basePrice, 629000); // the room's own list price (owner list: Signature 629k a night)
    assert.equal(data.price.holidaySurcharge, 0);
    assert.equal(data.price.extraGuestFee, 0);
    assert.equal(data.price.extraFee, 0);
    assert.equal(data.price.total, 629000 - 62900);
    assert.equal(data.price.promotion.id, "prm-weekday");
    assert.equal(data.price.promotion.name, "Ưu đãi cuối năm −10%");
    assert.equal(data.price.promotion.code, undefined); // never leaks promo code
    assert.equal(typeof data.available, "boolean");
    assert.equal(data.rooms, undefined); // no other room leaks
    assert.ok(data.planRates && data.planRates.overnight && data.planRates.dayroom && data.planRates.combo3h);
  });

  it("validates the room and guests; branch-2 rooms are hidden while BRANCH2 is off", async () => {
    assert.equal((await post({ roomId: "bad", kind: "overnight", date: nextNight(), guests: 2 })).status, 400);
    assert.equal((await post({ roomId: "haven-101", kind: "overnight", date: nextNight(), guests: 3 })).status, 422);
    assert.equal((await post({ roomId: "premier-pre03", kind: "overnight", date: nextNight(), guests: 2 })).status, 404);
    setBffTestEnv(env({ BRANCH2_ENABLED: "true" }));
    resetStorefrontCache();
    const out = new Date(Date.parse(`${nextNight()}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    const ok = await post({ roomId: "premier-pre03", kind: "dayuse", date: nextNight(), out, guests: 2 });
    assert.equal(ok.status, 200);
    const { data } = await ok.json();
    assert.equal(data.price.basePrice, 889000); // S03: 409k / 659k / 889k
    assert.equal(data.price.promotion.name, "Khai trương S03");
  });

  it("foreign origin → 403", async () => {
    const res = await post({ roomId: "sig-202", kind: "overnight", date: nextNight(), guests: 2 }, { origin: "https://evil.example" });
    assert.equal(res.status, 403);
  });
});

describe("storefront → room prices", () => {
  it("each room gets its own list prices, cheapest 'from', class surcharges and its promotions", () => {
    const ctx = buildRoomPricing(storefrontDoc(), true);
    assert.deepEqual(ctx.rooms["sig-202"].rates, { combo3h: 389000, overnight: 629000, dayroom: 799000 });
    assert.equal(ctx.rooms["sig-102"].rates.overnight, 629000);
    // PC-4: `from` uses Core's promo-applied price; `fromOriginal` keeps the list price
    assert.equal(ctx.rooms["sig-202"].fromOriginal, 389000);
    assert.equal(ctx.rooms["sig-202"].from, 389000 - Math.round((389000 * 0.1) / 1000) * 1000);
    assert.equal(buildRoomPricing({ ...storefrontDoc(), roomPromoRates: undefined }, true).rooms["sig-202"].from, 389000);
    assert.equal(buildRoomPricing({ ...storefrontDoc(), roomPromoRates: undefined }, true).rooms["sig-202"].fromOriginal, null);
    // per-room prices: Premier S00/S01 differ from S02/S03 (owner list)
    assert.deepEqual(ctx.rooms["premier-pre00"].rates, { combo3h: 429000, overnight: 689000, dayroom: 979000 });
    assert.deepEqual(ctx.rooms["premier-pre03"].rates, { combo3h: 409000, overnight: 659000, dayroom: 889000 });
    assert.equal(ctx.rooms["haven-301"].rates.dayroom, 669000);
    assert.equal(ctx.rooms["haven-101"].extraGuest, null);
    assert.deepEqual(ctx.rooms["sig-102"].extraGuest, { standardGuests: 2, feePerGuest: 150000 });
    assert.deepEqual(ctx.rooms["premier-pre03"].promos.map((p) => p.id), ["prm-weekday", "prm-midweek", "prm-s03"]);
    assert.deepEqual(ctx.rooms["premier-pre00"].promos.map((p) => p.id), ["prm-weekday", "prm-midweek"]);
    // landing ids (signature-102) map by room number; Premier pages use the Core id
    assert.equal(findRoomPrice(ctx, { id: "signature-202", roomNumber: "202" }).coreRoomId, "sig-202");
    assert.equal(findRoomPrice(ctx, { id: "premier-pre01", roomNumber: "S01" }).coreRoomId, "premier-pre01");
    const props = panelPropsFor(ctx, { id: "signature-202", roomNumber: "202" }, "Signature 202", false);
    assert.equal(props.coreRoomId, "sig-202");
    assert.equal(props.shifts.length, 4);
    assert.deepEqual(props.shifts[3], { code: "24-12", start: "00:00", end: "12:00", label: "24h – 12h" });
    assert.deepEqual(props.dayuse, { checkin: "15:00", checkout: "12:00" });
    assert.equal(props.promoNightly, true);
    assert.equal(props.roomClass, "signature");
    assert.equal(buildRoomPricing({ ...storefrontDoc(), promoNightly: undefined }, true).promoNightly, false);
    assert.equal(panelPropsFor(null, { id: "signature-202", roomNumber: "202" }, "x", false), null);
  });

  it("BRANCH2 off: no Premier room, price or promotion reaches the landing", () => {
    const ctx = buildRoomPricing(storefrontDoc(), false);
    assert.equal(Object.keys(ctx.rooms).some((id) => id.startsWith("premier-")), false);
    const gated = gateStorefront(storefrontDoc(), false);
    assert.equal(Object.keys(gated.roomRates).some((id) => id.startsWith("premier-")), false);
  });

  it("promotions: room list wins over classes; ended ones are dropped", () => {
    const promos = [
      { id: "a", name: "A", discountType: "percentage", discountValue: 10, description: null },
      { id: "b", name: "B", discountType: "percentage", discountValue: 10, description: null, applicableRoomClasses: ["haven"] },
      { id: "c", name: "C", discountType: "percentage", discountValue: 10, description: null, applicableRoomIds: ["sig-302"] },
      { id: "d", name: "D", discountType: "percentage", discountValue: 10, description: null, endDate: "2020-01-01" },
    ];
    assert.deepEqual(promosForRoom(promos, { id: "sig-302", roomClass: "signature" }, "2026-12-01").map((p) => p.id), ["a", "c"]);
    assert.deepEqual(promosForRoom(promos, { id: "haven-101", roomClass: "haven" }, "2026-12-01").map((p) => p.id), ["a", "b"]);
  });
});

describe("RP-7 / PC-4 room price box (Core promo pricing, book by message)", () => {
  const panel = readFileSync(resolve("../src/components/RoomPricePanel.tsx"), "utf8");

  it("calls /api/guest/room-price for Core-authoritative discounts and never computes discounts client-side", () => {
    assert.match(panel, /fetch\('\/api\/guest\/room-price'/);
    assert.match(panel, /toStay\(criteria, shifts, \{\}, dayuse\)/);
    assert.match(panel, /Tổng sau ưu đãi/);
    assert.match(panel, /Giá hệ thống tự tính theo ưu đãi, hãy liên hệ Home để kiểm tra lịch trống và giá chính xác nhé\./);
    assert.match(panel, /promoCoverage\(/);
    assert.match(panel, /livePlanRates/);
    assert.match(panel, /appliedPromoIds/);
    assert.match(panel, /Đã gồm phụ thu lễ/);
    assert.match(panel, /l\.code !== 'holiday_surcharge'/);
    assert.match(panel, /rp-line-discount/);
    assert.match(panel, /rp-orig/);
    assert.doesNotMatch(panel, /total\s*-\s*discount/);
    assert.doesNotMatch(panel, /discountValue\s*\/\s*100/);
  });

  it("CTA = Zalo / WhatsApp / Messenger / Instagram in a new tab, direct hotline call, shared contacts and price notes", () => {
    for (const name of ["ZALO_URL", "WHATSAPP_URL", "MESSENGER_URL", "IG_URL"]) {
      assert.match(panel, new RegExp(`href=\\{${name}\\} target="_blank" rel="noopener noreferrer"`), name);
    }
    assert.match(panel, /href=\{HOTLINE_TEL\}/);
    assert.match(panel, /import \{ HOTLINE, HOTLINE_TEL, IG_URL, MESSENGER_URL, WHATSAPP_URL, ZALO_URL \} from '@\/data\/contact'/);
    assert.match(panel, /<PriceNotes \/>/);
    assert.match(panel, /Đặt ngay trên web — sắp ra mắt/);
    for (const rel of ["../src/components/RoomBookingWidget.tsx", "../src/components/Pricing.tsx"]) {
      assert.match(readFileSync(resolve(rel), "utf8"), /<PriceNotes/, rel);
    }
    const contact = readFileSync(resolve("../src/data/contact.ts"), "utf8");
    assert.doesNotMatch(contact, /premier|Premier|branches/);
    assert.match(contact, /HOTLINE_TEL = 'tel:\+84985845514'/);
    assert.match(contact, /WHATSAPP_URL = 'https:\/\/wa\.me\/84985845514\?text=/);
  });

  it("footer: call pill with the right tel: link, Zalo / WhatsApp / Messenger / Instagram icons", () => {
    const footer = readFileSync(resolve("../src/components/Footer.tsx"), "utf8");
    assert.match(footer, /href=\{HOTLINE_TEL\}/);
    assert.match(footer, /Bấm để gọi/);
    assert.doesNotMatch(footer, /tel:\+840/);
    for (const name of ["ZALO_URL", "WHATSAPP_URL", "MESSENGER_URL", "IG_URL"]) assert.match(footer, new RegExp(`href=\\{${name}\\}`), name);
  });
});
