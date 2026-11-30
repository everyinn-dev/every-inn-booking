/**
 * Freshness audit (2026-11-30): the landing storefront copy is revalidated after 60 s; when Core is unreachable the
 * last good copy is served for ≤ 10 min (true prices, not the hard-coded ones); room pages are rendered per request.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, describe, it } from "node:test";
import { mockBookingCore } from "../src/lib/server/devMock.ts";
import { resetStorefrontCache, storefront } from "../src/lib/server/storefront.ts";

const realNow = Date.now;
afterEach(() => {
  Date.now = realNow;
  resetStorefrontCache();
});

const down = { fetch: async () => { throw new Error("core down"); } };

describe("storefront cache", () => {
  it("serves the cached copy for 60 s, then asks Core again", async () => {
    let calls = 0;
    const core = mockBookingCore();
    const counting = { fetch: (req, init) => { calls += 1; return core.fetch(req, init); } };
    const t0 = realNow();
    Date.now = () => t0;
    await storefront({ BOOKING_CORE: counting });
    await storefront({ BOOKING_CORE: counting });
    assert.equal(calls, 1);
    Date.now = () => t0 + 61_000;
    await storefront({ BOOKING_CORE: counting });
    assert.equal(calls, 2);
  });

  it("Core down: the last good copy for ≤ 10 min, then the error", async () => {
    const t0 = realNow();
    Date.now = () => t0;
    const first = await storefront({ BOOKING_CORE: mockBookingCore() });
    Date.now = () => t0 + 5 * 60_000;
    const stale = await storefront({ BOOKING_CORE: down });
    assert.equal(stale.value, first.value);
    Date.now = () => t0 + 11 * 60_000;
    await assert.rejects(() => storefront({ BOOKING_CORE: down }));
  });

  it("no copy yet + Core down → error (pages then fall back as before)", async () => {
    await assert.rejects(() => storefront({ BOOKING_CORE: down }));
  });
});

describe("no HTML caching", () => {
  it("home, room and Premier pages render per request", () => {
    for (const rel of ["../src/app/page.tsx", "../src/app/room/[id]/page.tsx", "../src/app/premier/[slug]/page.tsx"]) {
      assert.match(readFileSync(new URL(rel, import.meta.url), "utf8"), /export const dynamic = ["']force-dynamic["']/, rel);
    }
    assert.doesNotMatch(readFileSync(new URL("../open-next.config.ts", import.meta.url), "utf8"), /^\s*incrementalCache:/m);
  });
});
