import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, it } from "node:test";
import { branch2Enabled, loyaltyEnabled, setBffTestEnv, webBookingEnabled } from "../src/lib/server/bff.ts";
import { gateStorefront, isBranch2Room, searchPropertyId } from "../src/lib/server/branches.ts";
import { getRoomById } from "../src/data/rooms.ts";

const resolve = (rel) => fileURLToPath(new URL(rel, import.meta.url));

function stripJsonc(text) {
  let out = "";
  let inStr = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inStr) {
      out += ch;
      if (ch === "\\") {
        out += next ?? "";
        i++;
      } else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      out += ch;
    } else if (ch === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
    } else if (ch === "/" && next === "*") {
      i += 2;
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i++;
    } else {
      out += ch;
    }
  }
  return out.replace(/,(\s*[}\]])/g, "$1");
}

beforeEach(() => {
  setBffTestEnv(null);
});

describe("production gating invariants", () => {
  it("wrangler.jsonc disables self-booking & loyalty in production and enables both in env.dev", () => {
    const cfg = JSON.parse(stripJsonc(readFileSync(resolve("../wrangler.jsonc"), "utf8")));
    assert.equal(cfg.vars?.WEB_BOOKING_ENABLED, "false");
    assert.equal(cfg.vars?.LOYALTY_ENABLED, "false");
    assert.equal(cfg.env?.dev?.vars?.WEB_BOOKING_ENABLED, "true");
    assert.equal(cfg.env?.dev?.vars?.LOYALTY_ENABLED, "true");
  });

  it("webBookingEnabled() and loyaltyEnabled() fail closed when unset or false", async () => {
    for (const val of [undefined, "false", "0", ""]) {
      setBffTestEnv({ WEB_BOOKING_ENABLED: val, LOYALTY_ENABLED: val });
      assert.equal(await webBookingEnabled(), false, `expected webBookingEnabled()=false for ${String(val)}`);
      assert.equal(await loyaltyEnabled(), false, `expected loyaltyEnabled()=false for ${String(val)}`);
    }
    setBffTestEnv({ WEB_BOOKING_ENABLED: "true", LOYALTY_ENABLED: "true" });
    assert.equal(await webBookingEnabled(), true);
    assert.equal(await loyaltyEnabled(), true);
  });

  it("self-booking routes call notFound() and never render a coming-soon screen", () => {
    assert.equal(existsSync(resolve("../src/components/booking/Disabled.tsx")), false);
    for (const rel of [
      "../src/app/dat-phong/page.tsx",
      "../src/app/dat-phong/[token]/page.tsx",
      "../src/app/checkin/page.tsx",
    ]) {
      const src = readFileSync(resolve(rel), "utf8");
      assert.match(src, /export const dynamic = ["']force-dynamic["']/);
      assert.match(src, /notFound\(\)/);
      assert.doesNotMatch(src, /Disabled/);
    }
  });

  it("home, room detail, Header, and Footer gate self-booking and loyalty dynamically from env", () => {
    const home = readFileSync(resolve("../src/app/page.tsx"), "utf8");
    assert.match(home, /export const dynamic = ["']force-dynamic["']/);
    assert.match(home, /bookingOn && <HomeBooking \/>/);
    assert.match(home, /<Header showSelfBooking=\{bookingOn\}[^>]*\/>/);
    assert.match(home, /<Footer showSelfBooking=\{bookingOn\} showBranch2=\{branch2On\} \/>/);
    assert.match(home, /loyaltyOn && <LoyaltyLookup comingSoon=\{false\} \/>/);

    const room = readFileSync(resolve("../src/app/room/[id]/page.tsx"), "utf8");
    assert.match(room, /export const dynamic = ["']force-dynamic["']/);
    assert.match(room, /<Header showSelfBooking=\{bookingOn\}[^>]*\/>/);
    assert.match(room, /<Footer showSelfBooking=\{bookingOn\} \/>/);

    const header = readFileSync(resolve("../src/components/Header.tsx"), "utf8");
    assert.match(header, /showSelfBooking = false/);
    assert.match(header, /\{showSelfBooking && <Link href="\/dat-phong"/);
    assert.match(header, /\{showSelfBooking && <Link href="\/checkin"/);

    const footer = readFileSync(resolve("../src/components/Footer.tsx"), "utf8");
    assert.match(footer, /showSelfBooking = false/);
    assert.match(footer, /\{showSelfBooking && <Link href="\/checkin"/);
  });

  // ── MP-4: second branch (Every Inn Cầm Bá Thước / Premier) ─────────────────────────────────────────────────
  it("wrangler.jsonc: BRANCH2_ENABLED on in production (MP-6 go-live 2026-11-30) and in env.dev", () => {
    const cfg = JSON.parse(stripJsonc(readFileSync(resolve("../wrangler.jsonc"), "utf8")));
    assert.equal(cfg.vars?.BRANCH2_ENABLED, "true");
    assert.equal(cfg.env?.dev?.vars?.BRANCH2_ENABLED, "true");
  });

  it("branch2Enabled() fails closed", async () => {
    for (const val of [undefined, "false", "0", "", "TRUE", "yes"]) {
      setBffTestEnv({ BRANCH2_ENABLED: val });
      assert.equal(await branch2Enabled(), false, `expected branch2Enabled()=false for ${String(val)}`);
    }
    setBffTestEnv({ BRANCH2_ENABLED: "true" });
    assert.equal(await branch2Enabled(), true);
  });

  it("home passes the flag to every Premier / Cầm Bá Thước surface and nothing renders it unconditionally", () => {
    const home = readFileSync(resolve("../src/app/page.tsx"), "utf8");
    assert.match(home, /branch2Enabled\(\)/);
    assert.match(home, /<Rooms showPremier=\{branch2On\}[^>]*\/>/);
    assert.match(home, /<Pricing showPremier=\{branch2On\} campaigns=\{campaigns\} \/>/);
    const rooms = readFileSync(resolve("../src/components/Rooms.tsx"), "utf8");
    assert.match(rooms, /showPremier = false/);
    assert.match(rooms, /\{showPremier && <PremierBlock[^>]*\/>\}/);
    const pricing = readFileSync(resolve("../src/components/Pricing.tsx"), "utf8");
    assert.match(pricing, /showPremier = false/);
    assert.match(pricing, /\{showPremier && <PriceRow classKey="premier"/);
    const footer = readFileSync(resolve("../src/components/Footer.tsx"), "utf8");
    assert.match(footer, /showBranch2 = false/);
    assert.match(footer, /\{showBranch2 && <address/);
    // static marketing data must not leak Premier into the always-rendered room list / sitemap / room pages
    const roomsData = readFileSync(resolve("../src/data/rooms.ts"), "utf8");
    assert.doesNotMatch(roomsData, /premier|Premier|Cầm Bá Thước/);
    for (const rel of ["../src/app/sitemap.ts", "../src/app/layout.tsx", "../src/components/HotelSchema.tsx", "../src/components/Header.tsx", "../src/components/Hero.tsx"]) {
      assert.doesNotMatch(readFileSync(resolve(rel), "utf8"), /premier|Premier|Cầm Bá Thước|branches/, rel);
    }
  });

  it("BFF: flag off pins searches to prop-01, strips prop-02 from the storefront and refuses Premier holds", () => {
    assert.equal(searchPropertyId(false, "prop-02"), "prop-01");
    assert.equal(searchPropertyId(false, undefined), "prop-01");
    assert.equal(searchPropertyId(true, undefined), undefined);
    assert.equal(searchPropertyId(true, "prop-02"), "prop-02");
    assert.equal(searchPropertyId(true, "DROP TABLE"), undefined);

    assert.equal(isBranch2Room({ id: "premier-pre00" }), true);
    assert.equal(isBranch2Room({ id: "haven-101" }), false);
    assert.equal(isBranch2Room({ id: "x", propertyId: "prop-02" }), true);

    const sf = {
      properties: [{ id: "prop-01", name: "A", address: "a" }, { id: "prop-02", name: "B", address: "b" }],
      rooms: [{ id: "sig-102", propertyId: "prop-01", roomClass: "signature" }, { id: "premier-pre00", propertyId: "prop-02", roomClass: "premier" }],
      rates: { haven: { combo3h: 1 }, signature: { combo3h: 2 }, premier: { combo3h: 3 } },
      extraGuest: { standardGuests: 2, feePerGuest: 150000, roomClasses: ["signature", "premier"] },
    };
    const off = gateStorefront(sf, false);
    assert.deepEqual(off.rooms.map((r) => r.id), ["sig-102"]);
    assert.deepEqual(off.properties.map((p) => p.id), ["prop-01"]);
    assert.equal("premier" in off.rates, false);
    assert.deepEqual(off.extraGuest.roomClasses, ["signature"]);
    assert.equal("premier" in sf.rates, true, "input not mutated");
    assert.equal(gateStorefront(sf, true), sf);

    const sessions = readFileSync(resolve("../src/app/api/guest/sessions/route.ts"), "utf8");
    assert.match(sessions, /isBranch2Room\(\{ id: roomId \}\) && !\(await branch2Enabled\(\)\)/);
    const avail = readFileSync(resolve("../src/app/api/guest/availability/route.ts"), "utf8");
    assert.match(avail, /searchPropertyId\(branch2On, body\.propertyId\)/);
    const sfRoute = readFileSync(resolve("../src/app/api/guest/storefront/route.ts"), "utf8");
    assert.match(sfRoute, /gateStorefront\(r\.data!, await branch2Enabled\(\)\)/);
  });

  it("MP-4b: Premier room pages 404 while BRANCH2_ENABLED is off; photos are Cloudflare static assets with a long cache", () => {
    const page = readFileSync(resolve("../src/app/premier/[slug]/page.tsx"), "utf8");
    assert.match(page, /export const dynamic = ["']force-dynamic["']/);
    assert.match(page, /if \(!branch2On\) notFound\(\);/);
    assert.doesNotMatch(page, /generateStaticParams/);
    // the flag check comes before anything about the room is read
    const branchGuardIdx = page.search(/if \(!branch2On\) notFound\(\);/);
    const roomReadIdx = page.search(/getPremierRoom\(slug\);\r?\n\s*if \(!room\)/);
    assert.ok(branchGuardIdx !== -1 && roomReadIdx !== -1 && branchGuardIdx < roomReadIdx);
    const headers = readFileSync(resolve("../public/_headers"), "utf8");
    assert.match(headers, /\/rooms\/\*\r?\n  Cache-Control: public, max-age=2592000/);
    for (const slug of ["s00", "s01", "s02", "s03"]) {
      assert.ok(existsSync(resolve(`../public/rooms/premier/${slug}/01-720.webp`)), slug);
      assert.ok(existsSync(resolve(`../public/rooms/premier/${slug}/01-1280.webp`)), slug);
    }
  });

  it("Signature 202 and Haven 101/201/301 photos are Cloudflare static WebP assets (720 + 1080)", () => {
    const sets = [
      { id: "signature-202", base: "/rooms/signature/202", count: 8 },
      { id: "haven-101", base: "/rooms/haven/101", count: 7 },
      { id: "haven-201", base: "/rooms/haven/201", count: 7 },
      { id: "haven-301", base: "/rooms/haven/301", count: 7 },
    ];
    for (const s of sets) {
      const room = getRoomById(s.id);
      assert.ok(room, s.id);
      assert.equal(room.images.thumbnail, `${s.base}/01-720.webp`, s.id);
      assert.equal(room.images.hero, `${s.base}/01-1080.webp`, s.id);
      assert.equal(room.images.gallery.length, s.count, s.id);
      for (let i = 1; i <= s.count; i++) {
        const n = String(i).padStart(2, "0");
        assert.equal(room.images.gallery[i - 1], `${s.base}/${n}-1080.webp`, `${s.id}/${n}`);
        assert.ok(existsSync(resolve(`../public${s.base}/${n}-720.webp`)), `${s.id}/${n}-720.webp`);
        assert.ok(existsSync(resolve(`../public${s.base}/${n}-1080.webp`)), `${s.id}/${n}-1080.webp`);
      }
    }
  });
});
