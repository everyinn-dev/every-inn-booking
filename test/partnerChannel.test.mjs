/**
 * PTN-P — the private /partner channel of the landing BFF, and proof the guest flow is untouched:
 *  - guest routes never call ADMIN and never send partner headers (guest path = pre-PTN-L)
 *  - requirePartner(): cookie missing / JWT expired → 401 (+ clear), cached assertion reused, near-expiry → Admin /me
 *    refresh (+ Set-Cookie ≤ 120 s), Admin 401 → both cookies cleared, Admin down → 503, actor headers forwarded
 *  - strict same-origin on mutations, flag off → 404, login (generic 401, cookies, rate limit), logout
 *  - "Request giá khác" validation + Idempotency-Key, partner guest form rules, one retry on PARTNER_ASSERTION_INVALID
 *  - /nhan-phong check-in key route, robots / noindex, /doi-tac gone, pure bill helpers
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { beforeEach, describe, it } from "node:test";
import { setBffTestEnv } from "../src/lib/server/bff.ts";
import { resetStorefrontCache } from "../src/lib/server/storefront.ts";
import { mockAgentCore, mockBookingCore } from "../src/lib/server/devMock.ts";
import { parsePartnerGuest, parsePriceRequest, safePartnerNext } from "../src/lib/server/channels/partner.ts";
import { absoluteCheckinLink, awaitingConfirmAfterPaid, billRows, canContinue, heldPriceText, keepPartnerUi, orderAction, partnerScreen, rejectedPopupKey, paidFullText, paidInFull, parseSeenPrice, previewCommission, priceRequestError, priceRequestPlaceholder, priceRequestText, priceUpdatedText, sessionEndsLabel } from "../src/lib/booking/partnerView.ts";
import robots from "../src/app/robots.ts";
import * as guestAvailability from "../src/app/api/guest/availability/route.ts";
import * as guestSessions from "../src/app/api/guest/sessions/route.ts";
import * as guestSession from "../src/app/api/guest/sessions/[token]/route.ts";
import * as pLogin from "../src/app/api/partner/login/route.ts";
import * as pLogout from "../src/app/api/partner/logout/route.ts";
import * as pMe from "../src/app/api/partner/me/route.ts";
import * as pAvailability from "../src/app/api/partner/availability/route.ts";
import * as pSession from "../src/app/api/partner/sessions/[token]/route.ts";
import * as pPrice from "../src/app/api/partner/sessions/[token]/price-request/route.ts";
import * as pOrders from "../src/app/api/partner/orders/route.ts";
import * as checkinKey from "../src/app/api/checkin-key/[key]/route.ts";
import * as checkinRequest from "../src/app/api/checkin-key/[key]/request/route.ts";

const ORIGIN = "https://saigonliving.test";
const TOKEN = "A".repeat(43);
const KEY = "k".repeat(22);
const now = () => Math.floor(Date.now() / 1000);
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (over = {}) => `${b64u({ alg: "HS256" })}.${b64u({ sub: 42, exp: now() + 3600, ...over })}.c2lnbmF0dXJlLXNpZw`;
const assertion = (over = {}) => `v1.${b64u({ v: 1, pid: 42, name: "Lan Sales", epoch: 0, iat: now(), exp: now() + 120, aud: "ei-core", ...over })}.${"s".repeat(43)}`;
const cookie = (j = jwt(), a = assertion()) => [j ? `ei_partner=${j}` : null, a ? `ei_partner_as=${a}` : null].filter(Boolean).join("; ");

const calls = [];
function recording(fetcher, label) {
  return {
    async fetch(input) {
      const r = input instanceof Request ? input : new Request(input);
      const body = r.method === "GET" ? null : await r.clone().json().catch(() => null);
      calls.push({ label, method: r.method, path: new URL(r.url).pathname + new URL(r.url).search, headers: Object.fromEntries(r.headers), body });
      return fetcher.fetch(r);
    },
  };
}
const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

/** Admin fake: login + /api/partner/me + logout. `mode` = ok | revoked | down | throw */
let adminMode = "ok";
let loginRole = "partner";
const fakeAdmin = {
  async fetch(r) {
    const path = new URL(r.url).pathname;
    if (adminMode === "throw") throw new Error("binding down");
    if (adminMode === "down") return json(503, { error: { code: "ASSERTION_KEY_MISSING" } });
    if (path === "/api/auth/login") {
      const b = await r.json();
      if (b.password !== "dung-mat-khau") return json(401, { error: "Sai thông tin đăng nhập" });
      return json(200, { staff: { id: 42, role: loginRole } }, { "set-cookie": `everyinn_admin_session=${jwt()}; Path=/; HttpOnly` });
    }
    if (path === "/api/partner/me") {
      if (adminMode === "revoked") return json(401, { error: { code: "SESSION_REVOKED" } });
      return json(200, { id: 42, name: "Lan Sales", phoneLast4: "6789", sessionExpiresAt: new Date((now() + 3600) * 1000).toISOString(), assertion: assertion(), assertionExpiresAt: new Date((now() + 120) * 1000).toISOString() });
    }
    if (path === "/api/partner/logout") return json(200, { ok: true });
    return json(404, {});
  },
};

/** agent-core fake for /partner routes: echoes what it got; `agentReply` overrides one call. */
let agentReply = null;
const fakeAgent = {
  async fetch(r) {
    if (agentReply) {
      const x = agentReply;
      agentReply = typeof x === "function" ? x : null;
      const out = typeof x === "function" ? x(r) : x;
      if (out) return out;
    }
    const url = new URL(r.url);
    if (url.pathname.startsWith("/internal/v1/web/checkin/key/")) {
      return json(200, { booking: { code: "EI-1", roomLabel: "Haven 101", checkinAt: "2026-12-20T07:00:00.000Z", checkoutAt: "2026-12-21T05:00:00.000Z", status: "confirmed" }, guide: {}, codes: null, codesVisibleFrom: "2026-12-20T01:00:00.000Z" });
    }
    if (url.pathname === "/internal/v1/web/partner/sessions") return json(200, { items: [], nextCursor: null });
    return json(r.method === "POST" ? 201 : 200, { token: TOKEN, status: "awaiting_payment", version: 3 });
  },
};

let limited = new Set();
const limiter = (name) => ({ limit: async () => ({ success: !limited.has(name) }) });
function env(extra = {}) {
  return {
    BOOKING_CORE: recording(mockBookingCore(), "booking"),
    AGENT_CORE: recording(fakeAgent, "agent"),
    ADMIN: recording(fakeAdmin, "admin"),
    WEB_BOOKING_ENABLED: "true",
    PARTNER_BOOKING_ENABLED: "true",
    CHECKIN_LINK_ENABLED: "true",
    ADMIN_PUBLIC_URL: "https://admin.example.test",
    SEARCH_RL: limiter("SEARCH_RL"),
    HOLD_RL: limiter("HOLD_RL"),
    PAID_RL: limiter("PAID_RL"),
    LOOKUP_RL: limiter("LOOKUP_RL"),
    PARTNER_AUTH_RL: limiter("PARTNER_AUTH_RL"),
    ...extra,
  };
}
const req = (method, path, { body, headers = {}, cookies = cookie(), origin = ORIGIN } = {}) =>
  new Request(`${ORIGIN}${path}`, {
    method,
    headers: { ...(origin ? { origin } : {}), "cf-connecting-ip": "203.0.113.9", ...(cookies ? { cookie: cookies } : {}), ...(body ? { "content-type": "application/json" } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
const tctx = (token = TOKEN) => ({ params: Promise.resolve({ token }) });
const nextNight = () => new Date(Date.now() + 7 * 3600_000 + 3 * 86_400_000).toISOString().slice(0, 10);
const setCookies = (res) => res.headers.getSetCookie();
const adminCalls = () => calls.filter((c) => c.label === "admin");

beforeEach(() => {
  calls.length = 0;
  adminMode = "ok";
  loginRole = "partner";
  agentReply = null;
  limited = new Set();
  resetStorefrontCache();
  setBffTestEnv(env());
});

describe("guest flow is untouched by the partner channel", () => {
  it("guest search / hold / session never call ADMIN and carry no partner headers, even with partner cookies present", async () => {
    setBffTestEnv(env({ AGENT_CORE: recording(mockAgentCore(), "agent") }));
    const search = await guestAvailability.POST(req("POST", "/api/guest/availability", { body: { kind: "overnight", date: nextNight(), guests: 2 } }));
    assert.equal(search.status, 200);
    const data = (await search.json()).data;
    assert.equal(data.partner, undefined);
    const room = data.rooms.find((r) => r.available);
    const hold = await guestSessions.POST(req("POST", "/api/guest/sessions", { body: { kind: "overnight", date: nextNight(), guests: 2, roomId: room.room.id, phone: "0906123456", clientNonce: "nonce-12345678" } }));
    assert.ok([200, 201].includes(hold.status), `hold ${hold.status}`);
    const token = (await hold.json()).data.token;
    const view = await guestSession.GET(req("GET", `/api/guest/sessions/${token}`), tctx(token));
    assert.equal(view.status, 200);
    assert.equal(adminCalls().length, 0);
    for (const c of calls) {
      assert.equal(c.headers["x-ei-partner-assertion"], undefined, c.path);
      assert.notEqual(c.headers["x-ei-actor-role"], "partner", c.path);
    }
    assert.equal(setCookies(view).length, 0);
  });
});

describe("requirePartner", () => {
  it("no cookie → 401 PARTNER_SESSION_EXPIRED, no Admin call; expired JWT → 401 + both cookies cleared", async () => {
    const none = await pMe.GET(req("GET", "/api/partner/me", { cookies: null }));
    assert.equal(none.status, 401);
    assert.equal((await none.json()).error.code, "PARTNER_SESSION_EXPIRED");
    const old = await pMe.GET(req("GET", "/api/partner/me", { cookies: cookie(jwt({ exp: now() - 5 })) }));
    assert.equal(old.status, 401);
    const cleared = setCookies(old);
    assert.ok(cleared.some((c) => /^ei_partner=;.*Max-Age=0/.test(c)));
    assert.ok(cleared.some((c) => /^ei_partner_as=;.*Max-Age=0/.test(c)));
    assert.equal(adminCalls().length, 0);
    assert.match(old.headers.get("cache-control"), /no-store/);
  });

  it("a fresh cached assertion is reused (no Admin call) and forwarded with the partner actor headers", async () => {
    const as = assertion();
    const res = await pAvailability.POST(req("POST", "/api/partner/availability", { body: { kind: "overnight", date: nextNight(), guests: 2 }, cookies: cookie(jwt(), as) }));
    assert.equal(res.status, 200);
    assert.equal(adminCalls().length, 0);
    const core = calls.find((c) => c.label === "booking" && c.path.startsWith("/internal/v1/availability/search"));
    assert.equal(core.headers["x-ei-actor-role"], "partner");
    assert.equal(core.headers["x-ei-actor-id"], "42");
    assert.equal(core.headers["x-ei-partner-assertion"], as);
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.match(res.headers.get("x-robots-tag"), /noindex/);
  });

  it("an assertion with ≤ 10 s left → Admin /me refresh, new ei_partner_as cookie (HttpOnly, Secure, Lax, Max-Age ≤ 120)", async () => {
    const res = await pMe.GET(req("GET", "/api/partner/me", { cookies: cookie(jwt(), assertion({ exp: now() + 5 })) }));
    assert.equal(res.status, 200);
    const me = adminCalls().find((c) => c.path === "/api/partner/me");
    assert.ok(me, "Admin /me called");
    assert.match(me.headers.cookie, /^everyinn_admin_session=/);
    const set = setCookies(res).find((c) => c.startsWith("ei_partner_as="));
    assert.ok(set);
    assert.match(set, /HttpOnly/);
    assert.match(set, /Secure/);
    assert.match(set, /SameSite=Lax/);
    const maxAge = Number(/Max-Age=(\d+)/.exec(set)[1]);
    assert.ok(maxAge > 0 && maxAge <= 120);
    const body = (await res.json()).data;
    assert.equal(body.partner.name, "Lan Sales");
    assert.equal(body.incomeUrl, "https://admin.example.test/partner/income");
  });

  it("Admin 401 (revoked / disabled) → 401 and both cookies cleared; Admin down → 503 (never the guest flow)", async () => {
    adminMode = "revoked";
    const revoked = await pMe.GET(req("GET", "/api/partner/me", { cookies: cookie(jwt(), null) }));
    assert.equal(revoked.status, 401);
    assert.equal(setCookies(revoked).filter((c) => /Max-Age=0/.test(c)).length, 2);
    adminMode = "down";
    const down = await pMe.GET(req("GET", "/api/partner/me", { cookies: cookie(jwt(), null) }));
    assert.equal(down.status, 503);
    assert.equal((await down.json()).error.code, "PARTNER_UNAVAILABLE");
    adminMode = "throw";
    assert.equal((await pMe.GET(req("GET", "/api/partner/me", { cookies: cookie(jwt(), null) }))).status, 503);
  });

  it("an assertion of another account (pid ≠ JWT sub) is not reused", async () => {
    await pMe.GET(req("GET", "/api/partner/me", { cookies: cookie(jwt(), assertion({ pid: 7 })) }));
    assert.equal(adminCalls().length, 1);
  });

  it("cross-origin mutation → 403; no Origin needs Sec-Fetch-Site same-origin; flag off → 404", async () => {
    const body = { guestName: "Nguyễn An", guestPhone: "0906123456", numGuests: 2 };
    assert.equal((await pSession.PATCH(req("PATCH", `/api/partner/sessions/${TOKEN}`, { body, origin: "https://evil.example" }), tctx())).status, 403);
    assert.equal((await pSession.PATCH(req("PATCH", `/api/partner/sessions/${TOKEN}`, { body, origin: null }), tctx())).status, 403);
    const sfs = await pSession.PATCH(req("PATCH", `/api/partner/sessions/${TOKEN}`, { body, origin: null, headers: { "sec-fetch-site": "same-origin" } }), tctx());
    assert.equal(sfs.status, 200);
    setBffTestEnv(env({ PARTNER_BOOKING_ENABLED: "false" }));
    assert.equal((await pMe.GET(req("GET", "/api/partner/me"))).status, 404);
    assert.equal((await pLogin.POST(req("POST", "/api/partner/login", { body: { phone: "0906", password: "x" } }))).status, 404);
  });

  it("a downstream PARTNER_ASSERTION_INVALID on a cached assertion is retried once with a fresh one; twice → expired", async () => {
    let n = 0;
    agentReply = () => (n++ === 0 ? json(401, { error: { code: "PARTNER_ASSERTION_INVALID", message: "x" } }) : null);
    const res = await pSession.GET(req("GET", `/api/partner/sessions/${TOKEN}`), tctx());
    assert.equal(res.status, 200);
    assert.equal(adminCalls().length, 1);
    assert.equal(calls.filter((c) => c.label === "agent").length, 2);
    agentReply = () => json(401, { error: { code: "PARTNER_ASSERTION_INVALID", message: "x" } });
    const twice = await pSession.GET(req("GET", `/api/partner/sessions/${TOKEN}`), tctx());
    assert.equal(twice.status, 401);
    assert.equal((await twice.json()).error.code, "PARTNER_SESSION_EXPIRED");
    assert.equal(setCookies(twice).filter((c) => /Max-Age=0/.test(c)).length, 2);
  });
});

describe("login / logout", () => {
  it("partner login sets both cookies; wrong password and non-partner roles get the same generic 401", async () => {
    const good = await pLogin.POST(req("POST", "/api/partner/login", { cookies: null, body: { phone: "0906123456", password: "dung-mat-khau" } }));
    assert.equal(good.status, 200);
    const set = setCookies(good);
    assert.ok(set.some((c) => /^ei_partner=.+Max-Age=86400; HttpOnly; Secure; SameSite=Lax/.test(c)));
    assert.ok(set.some((c) => /^ei_partner_as=v1\./.test(c)));
    assert.equal((await good.json()).data.partner.name, "Lan Sales");
    const bad = await pLogin.POST(req("POST", "/api/partner/login", { cookies: null, body: { phone: "0906123456", password: "sai" } }));
    loginRole = "manager";
    const staff = await pLogin.POST(req("POST", "/api/partner/login", { cookies: null, body: { phone: "0906123456", password: "dung-mat-khau" } }));
    for (const r of [bad, staff]) {
      assert.equal(r.status, 401);
      const e = (await r.json()).error;
      assert.equal(e.code, "PARTNER_LOGIN_FAILED");
      assert.equal(e.message, "Số điện thoại hoặc mật khẩu không đúng");
      assert.equal(setCookies(r).length, 0);
    }
  });

  it("login: foreign origin → 403, rate limited → 429, Admin down → 503", async () => {
    assert.equal((await pLogin.POST(req("POST", "/api/partner/login", { origin: "https://evil.example", body: { phone: "1", password: "2" } }))).status, 403);
    limited.add("PARTNER_AUTH_RL");
    assert.equal((await pLogin.POST(req("POST", "/api/partner/login", { body: { phone: "1", password: "2" } }))).status, 429);
    limited.clear();
    adminMode = "down";
    assert.equal((await pLogin.POST(req("POST", "/api/partner/login", { body: { phone: "1", password: "dung-mat-khau" } }))).status, 503);
  });

  it("logout calls Admin logout (no Origin header = S2S) and clears both cookies", async () => {
    const res = await pLogout.POST(req("POST", "/api/partner/logout", { body: {} }));
    assert.equal(res.status, 200);
    const out = adminCalls().find((c) => c.path === "/api/partner/logout");
    assert.ok(out);
    assert.equal(out.headers.origin, undefined);
    assert.equal(setCookies(res).filter((c) => /Max-Age=0/.test(c)).length, 2);
  });

  it("logout with the partner channel off: cookies cleared, Admin not called", async () => {
    setBffTestEnv(env({ PARTNER_BOOKING_ENABLED: "false" }));
    const res = await pLogout.POST(req("POST", "/api/partner/logout", { body: {} }));
    assert.equal(res.status, 200);
    assert.equal(adminCalls().find((c) => c.path === "/api/partner/logout"), undefined);
    assert.equal(setCookies(res).filter((c) => /Max-Age=0/.test(c)).length, 2);
  });
});

describe("Request giá khác / guest form", () => {
  const priceBody = { price: 450_000, note: "Khách quen", expectedVersion: 3, expectedTotal: 500_000 };

  it("forwards the Idempotency-Key + expectedVersion/expectedTotal; missing key → 400; any price > 0 (above the total too); reason required", async () => {
    const okRes = await pPrice.POST(req("POST", `/api/partner/sessions/${TOKEN}/price-request`, { body: priceBody, headers: { "idempotency-key": "ptn-abcdefgh12345678" } }), tctx());
    assert.equal(okRes.status, 201);
    const sent = calls.find((c) => c.label === "agent");
    assert.equal(sent.path, `/internal/v1/web/sessions/${TOKEN}/price-request`);
    assert.equal(sent.headers["idempotency-key"], "ptn-abcdefgh12345678");
    assert.deepEqual(sent.body, priceBody);
    assert.equal(sent.headers["x-ei-actor-role"], "partner");
    const noKey = await pPrice.POST(req("POST", `/api/partner/sessions/${TOKEN}/price-request`, { body: priceBody }), tctx());
    assert.equal(noKey.status, 400);
    assert.equal((await noKey.json()).error.code, "IDEMPOTENCY_KEY_REQUIRED");
    const high = await pPrice.POST(req("POST", `/api/partner/sessions/${TOKEN}/price-request`, { body: { ...priceBody, price: 550_000 }, headers: { "idempotency-key": "ptn-abcdefgh12345679" } }), tctx());
    assert.equal(high.status, 201);
    const zero = await pPrice.POST(req("POST", `/api/partner/sessions/${TOKEN}/price-request`, { body: { ...priceBody, price: 0 }, headers: { "idempotency-key": "ptn-abcdefgh12345677" } }), tctx());
    assert.equal((await zero.json()).error.code, "PRICE_OUT_OF_RANGE");
    const noReason = await pPrice.POST(req("POST", `/api/partner/sessions/${TOKEN}/price-request`, { body: { ...priceBody, note: " " }, headers: { "idempotency-key": "ptn-abcdefgh12345676" } }), tctx());
    assert.equal(noReason.status, 422);
    assert.equal((await noReason.json()).error.code, "PRICE_REASON_REQUIRED");
  });

  it("agent-core 409 PRICE_CHANGED passes through", async () => {
    agentReply = json(409, { error: { code: "PRICE_CHANGED", message: "Giá đã đổi" } });
    const res = await pPrice.POST(req("POST", `/api/partner/sessions/${TOKEN}/price-request`, { body: priceBody, headers: { "idempotency-key": "ptn-abcdefgh12345670" } }), tctx());
    assert.equal(res.status, 409);
    assert.equal((await res.json()).error.code, "PRICE_CHANGED");
  });

  it("parsePriceRequest / parsePartnerGuest rules", () => {
    assert.throws(() => parsePriceRequest({ price: 1, expectedVersion: 0, expectedTotal: 10 }), { status: 400 });
    assert.throws(() => parsePriceRequest({ price: 0, expectedVersion: 1, expectedTotal: 10 }), { code: "PRICE_OUT_OF_RANGE" });
    assert.throws(() => parsePriceRequest({ price: 5, note: "x".repeat(201), expectedVersion: 1, expectedTotal: 10 }));
    assert.throws(() => parsePriceRequest({ price: 5, expectedVersion: 1, expectedTotal: 10 }), { code: "PRICE_REASON_REQUIRED" });
    assert.deepEqual(parsePriceRequest({ price: 50, note: " khách quen ", expectedVersion: 1, expectedTotal: 10 }), { price: 50, note: "khách quen", expectedVersion: 1, expectedTotal: 10 });
    assert.throws(() => parsePartnerGuest({ guestName: "An", guestPhone: "0906123456", promoCode: "X" }), { code: "NOT_ALLOWED_FOR_PARTNER" });
    assert.throws(() => parsePartnerGuest({ guestName: "A", guestPhone: "0906123456" }), { code: "VALIDATION_FAILED" });
    assert.throws(() => parsePartnerGuest({ guestName: "Nguyễn An" }), { code: "GUEST_CONTACT_REQUIRED" });
    assert.ok(parsePartnerGuest({ guestName: "Nguyễn An", guestSocial: "fb.com/an" }));
  });
});

describe("orders / check-in key", () => {
  it("orders: bucket + cursor forwarded to agent-core; bad bucket → 400", async () => {
    const res = await pOrders.GET(req("GET", "/api/partner/orders?bucket=confirmed&cursor=abc_123"));
    assert.equal(res.status, 200);
    assert.equal(calls.find((c) => c.label === "agent").path, "/internal/v1/web/partner/sessions?bucket=confirmed&cursor=abc_123");
    assert.equal((await pOrders.GET(req("GET", "/api/partner/orders?bucket=all"))).status, 400);
  });

  it("checkin key: 22-char key → agent-core with the client IP; malformed → 404; link flag off → 404 even with both channels on; no prices", async () => {
    const res = await checkinKey.GET(req("GET", `/api/checkin-key/${KEY}`, { cookies: null }), { params: Promise.resolve({ key: KEY }) });
    assert.equal(res.status, 200);
    const sent = calls.find((c) => c.label === "agent");
    assert.equal(sent.path, `/internal/v1/web/checkin/key/${KEY}`);
    assert.equal(sent.headers["x-ei-client-ip"], "203.0.113.9");
    assert.equal(sent.headers["x-ei-partner-assertion"], undefined);
    assert.match(res.headers.get("x-robots-tag"), /noindex/);
    const body = JSON.stringify(await res.json());
    assert.doesNotMatch(body, /commission|amountDue/);
    assert.equal((await checkinKey.GET(req("GET", "/api/checkin-key/short", { cookies: null }), { params: Promise.resolve({ key: "short" }) })).status, 404);
    // owner 2026-12-13: /nhan-phong has its own switch — the partner / guest channels do not open it
    setBffTestEnv(env({ PARTNER_BOOKING_ENABLED: "true", WEB_BOOKING_ENABLED: "true", CHECKIN_LINK_ENABLED: "false" }));
    assert.equal((await checkinKey.GET(req("GET", `/api/checkin-key/${KEY}`, { cookies: null }), { params: Promise.resolve({ key: KEY }) })).status, 404);
  });

  it("CI-2: CHECKIN_LINK_ENABLED alone opens /nhan-phong for every booking; fails closed", async () => {
    setBffTestEnv(env({ PARTNER_BOOKING_ENABLED: "false", WEB_BOOKING_ENABLED: "false", CHECKIN_LINK_ENABLED: "true" }));
    assert.equal((await checkinKey.GET(req("GET", `/api/checkin-key/${KEY}`, { cookies: null }), { params: Promise.resolve({ key: KEY }) })).status, 200);
    setBffTestEnv(env({ PARTNER_BOOKING_ENABLED: "false", WEB_BOOKING_ENABLED: "false", CHECKIN_LINK_ENABLED: "TRUE" }));
    assert.equal((await checkinKey.GET(req("GET", `/api/checkin-key/${KEY}`, { cookies: null }), { params: Promise.resolve({ key: KEY }) })).status, 404);
  });

  it("CI-2: guest request (đến sớm / gửi đồ) → agent-core; same-origin, validated, no-store, flag-gated", async () => {
    const send = (body, opts = {}) => checkinRequest.POST(req("POST", `/api/checkin-key/${opts.key ?? KEY}/request`, { body, cookies: null, origin: opts.origin }), { params: Promise.resolve({ key: opts.key ?? KEY }) });
    agentReply = () => json(201, { request: { id: "creq_1", kind: "luggage", status: "open", createdAt: "2026-12-10T01:00:00.000Z" } });
    const res = await send({ kind: "luggage", arriveAt: "2026-12-10T13:30:00+07:00", note: "  2 vali  " });
    assert.equal(res.status, 201);
    assert.match(res.headers.get("cache-control"), /no-store/);
    const sent = calls.find((c) => c.label === "agent");
    assert.equal(sent.path, `/internal/v1/web/checkin/key/${KEY}/request`);
    assert.equal(sent.method, "POST");
    assert.deepEqual(sent.body, { kind: "luggage", arriveAt: "2026-12-10T06:30:00.000Z", note: "2 vali" });
    assert.equal(sent.headers["x-ei-client-ip"], "203.0.113.9");
    assert.equal((await send({ kind: "vip" })).status, 400);
    assert.equal((await send({ kind: "luggage", arriveAt: "mai 9h" })).status, 400);
    assert.equal((await send({ kind: "luggage", note: "x".repeat(201) })).status, 400);
    assert.equal((await send({ kind: "luggage" }, { origin: "https://evil.example" })).status, 403);
    assert.equal((await send({ kind: "luggage" }, { key: "short" })).status, 404);
    setBffTestEnv(env({ PARTNER_BOOKING_ENABLED: "true", WEB_BOOKING_ENABLED: "true", CHECKIN_LINK_ENABLED: "false" }));
    assert.equal((await send({ kind: "luggage" })).status, 404);
  });
});

describe("pages, robots and leftovers", () => {
  it("robots disallow /partner and /nhan-phong; the pages are noindex + no-referrer", () => {
    for (const rule of robots().rules) {
      assert.ok(rule.disallow.includes("/partner"));
      assert.ok(rule.disallow.includes("/nhan-phong"));
    }
    for (const f of ["src/app/partner/layout.tsx", "src/app/nhan-phong/[key]/page.tsx"]) {
      const src = readFileSync(f, "utf8");
      assert.match(src, /robots: \{ index: false, follow: false/);
      assert.match(src, /referrer: "no-referrer"/);
    }
  });

  it("/doi-tac and the PTN-L/PTN-O request routes are gone (→ 404)", () => {
    for (const p of ["src/app/doi-tac", "src/app/api/doi-tac", "src/app/api/guest/sessions/[token]/submit-request", "src/app/api/guest/sessions/[token]/request", "src/app/api/guest/sessions/[token]/cancel-request", "src/lib/server/partnerAuth.ts"]) {
      assert.equal(existsSync(p), false, p);
    }
  });

  it("safePartnerNext only allows /partner/* paths", () => {
    assert.equal(safePartnerNext("/partner/don"), "/partner/don");
    assert.equal(safePartnerNext(`/partner/dat-phong/${TOKEN}`), `/partner/dat-phong/${TOKEN}`);
    for (const bad of ["https://evil.example", "//evil.example", "/partner//evil", "/partner/%2F%2Fevil", "/dat-phong", "/partner/../admin", "/partner"]) assert.equal(safePartnerNext(bad), "/partner/dat-phong", bad);
  });
});

describe("bill helpers", () => {
  const bill = {
    segments: [{ roomId: "hav-101", roomLabel: "Haven 101", bookingType: "overnight", checkinAt: "2026-12-20T07:00:00.000Z", checkoutAt: "2026-12-21T05:00:00.000Z", listPrice: 520_000, lines: [{ code: "base", label: "Qua đêm", amount: 520_000 }], promotion: { name: "Ưu đãi tháng 12", discount: 20_000 }, total: 500_000 }],
    listTotal: 520_000,
    promotionDiscount: 20_000,
    promotions: [{ name: "Ưu đãi tháng 12", discount: 20_000 }],
    surcharges: [],
    systemTotal: 500_000,
    total: 500_000,
    priceOverride: null,
  };

  it("billRows lists every line, the total = what the partner pays now, and the 10% commission with its note", () => {
    const rows = billRows({ amountDue: 500_000, paidAmount: 0, remaining: 500_000, bill, commission: { bps: 1000, amount: 50_000, note: "" } });
    const labels = rows.map((r) => r.label);
    assert.deepEqual(labels.slice(0, 3), ["Haven 101", "Qua đêm", "Ưu đãi tháng 12"]);
    assert.equal(rows.find((r) => r.kind === "pay").label, "Bạn thanh toán ngay");
    const c = rows.find((r) => r.kind === "commission");
    assert.match(c.label, /10%/);
    assert.match(c.note, /trả phòng/);
    assert.match(c.note, /no-show không tính/);
    const approved = billRows({ amountDue: 450_000, paidAmount: 0, remaining: 450_000, bill: { ...bill, total: 450_000, priceOverride: { price: 450_000, systemTotal: 500_000 } } });
    assert.ok(approved.some((r) => r.label === "Giá chủ đã duyệt"));
  });

  it("the promotion shows once: Core's negative promotion line is folded into the styled discount row", () => {
    const seg = { ...bill.segments[0], listPrice: 573_000, lines: [{ code: "base", label: "Qua đêm", amount: 573_000 }, { code: "promotion", label: "Dealer test 99%", amount: -563_000 }], promotion: { name: "Dealer test 99%", discount: 563_000 }, total: 10_000 };
    const rows = billRows({ amountDue: 10_000, paidAmount: 0, remaining: 10_000, bill: { ...bill, segments: [seg], total: 10_000 } });
    const promo = rows.filter((r) => /Dealer test/.test(r.label));
    assert.equal(promo.length, 1);
    assert.equal(promo[0].kind, "discount");
    assert.equal(promo[0].note, "Ưu đãi công khai đang áp dụng");
    assert.equal(rows.filter((r) => r.value.startsWith("-") || r.value.startsWith("−")).length, 1);
    // a negative line under another code but the same name / amount is the same discount too
    const seg2 = { ...seg, lines: [{ code: "base", label: "Qua đêm", amount: 573_000 }, { code: "discount", label: "Dealer test 99%", amount: -563_000 }] };
    assert.equal(billRows({ amountDue: 10_000, paidAmount: 0, remaining: 10_000, bill: { ...bill, segments: [seg2], total: 10_000 } }).filter((r) => /Dealer test/.test(r.label)).length, 1);
    // no promotion on the segment → Core's lines stay as they are
    const seg3 = { ...seg, lines: [{ code: "base", label: "Qua đêm", amount: 573_000 }], promotion: null, total: 573_000 };
    assert.deepEqual(billRows({ amountDue: 573_000, paidAmount: 0, remaining: 573_000, bill: { ...bill, segments: [seg3], total: 573_000 } }).slice(1, 2).map((r) => r.label), ["Qua đêm"]);
  });

  it("paid in full while waiting for the owner's confirm: no 'pay now', 'Home đã nhận đủ' instead; underpaid stays 'chuyển thêm'", () => {
    const can = { editGuest: false, claimPaid: false, cancel: false };
    for (const status of ["awaiting_payment", "payment_claimed"]) {
      const s = { status, can, amountDue: 10_000, paidAmount: 10_000, remaining: 0, bill: { ...bill, total: 10_000 } };
      assert.equal(paidInFull(s), true);
      assert.equal(awaitingConfirmAfterPaid(s), true);
      const rows = billRows(s);
      const pay = rows.filter((r) => r.kind === "pay");
      assert.equal(pay.length, 1);
      assert.equal(pay[0].label, "Home đã nhận đủ");
      assert.equal(pay[0].value, "10.000đ");
      assert.ok(!rows.some((r) => /Bạn thanh toán ngay|Bạn chuyển thêm/.test(r.label)));
    }
    assert.equal(paidFullText(10_000), "Home đã nhận đủ 10.000đ — đang chờ xác nhận đơn");
    // agent-core's can.claimPaid=false on a pay status after money in is trusted even if amounts lag
    assert.equal(paidInFull({ status: "awaiting_payment", can, amountDue: 10_000, paidAmount: 9_000, remaining: 1_000 }), true);
    // underpaid → still asked for the rest
    const under = { status: "underpaid", can: { ...can, claimPaid: true }, amountDue: 10_000, paidAmount: 4_000, remaining: 6_000 };
    assert.equal(awaitingConfirmAfterPaid(under), false);
    const uRows = billRows(under);
    assert.deepEqual(uRows.filter((r) => r.kind === "pay").map((r) => [r.label, r.value]), [["Bạn chuyển thêm", "6.000đ"]]);
    assert.ok(uRows.some((r) => r.label === "Đã nhận"));
    // nothing paid yet → pay now
    const fresh = { status: "awaiting_payment", can: { ...can, claimPaid: true }, amountDue: 10_000, paidAmount: 0, remaining: 10_000 };
    assert.equal(awaitingConfirmAfterPaid(fresh), false);
    assert.equal(billRows(fresh).find((r) => r.kind === "pay").label, "Bạn thanh toán ngay");
    // confirmed + paid → "Đã thanh toán"
    assert.equal(billRows({ status: "confirmed", can, amountDue: 10_000, paidAmount: 10_000, remaining: 0 }).find((r) => r.kind === "pay").label, "Đã thanh toán");
    assert.equal(awaitingConfirmAfterPaid({ status: "confirmed", can, amountDue: 10_000, paidAmount: 10_000, remaining: 0 }), false);
  });

  it("price watch texts + ?gia= parsing", () => {
    assert.equal(priceUpdatedText(520_000, 480_000), "Giá vừa cập nhật: 520.000đ → 480.000đ");
    assert.equal(priceUpdatedText(520_000, 520_000), null);
    assert.equal(priceUpdatedText(undefined, 520_000), null);
    assert.equal(heldPriceText(573_000, 10_000), "Giá đã cập nhật theo ưu đãi hiện tại: 573.000đ → 10.000đ");
    assert.equal(heldPriceText(10_000, 10_000), null);
    assert.equal(heldPriceText(null, 10_000), null);
    assert.equal(parseSeenPrice("484000"), 484_000);
    assert.equal(parseSeenPrice(["484000"]), 484_000);
    for (const bad of [undefined, "", "0", "-5", "1e6", "abc", "12345678901"]) assert.equal(parseSeenPrice(bad), null, String(bad));
  });

  it("price request input: placeholder, inline errors (no min / max, only > 0)", () => {
    assert.equal(priceRequestPlaceholder(484_000), "Vd 435.000");
    assert.equal(priceRequestPlaceholder(500), "Nhập giá đề xuất");
    assert.equal(priceRequestError(0, 484_000, false), null);
    assert.equal(priceRequestError(0, 484_000, true), "Giá phải lớn hơn 0đ");
    assert.equal(priceRequestError(484_000, 484_000, true), null);
    assert.equal(priceRequestError(500_000, 484_000, true), null);
    assert.equal(priceRequestError(400_000, 484_000, true), null);
  });

  it("partner bar session end carries the day (UTC+7); orders: price_requested → 'Xem đơn'", () => {
    const now = Date.parse("2026-12-10T03:00:00.000Z"); // 10:00 T5 10/12 VN
    assert.equal(sessionEndsLabel("2026-12-10T10:00:00.000Z", now), "17:00");
    assert.equal(sessionEndsLabel("2026-12-11T04:01:00.000Z", now), "11:01 ngày mai");
    assert.equal(sessionEndsLabel("2026-12-10T17:30:00.000Z", now), "00:30 ngày mai"); // past VN midnight
    assert.equal(sessionEndsLabel("2026-12-12T04:01:00.000Z", now), "11:01 T7, 12/12");
    assert.equal(canContinue("price_requested"), false);
    assert.deepEqual(orderAction("price_requested"), { label: "Xem đơn", primary: false });
    for (const st of ["holding", "awaiting_payment", "underpaid"]) assert.deepEqual(orderAction(st), { label: "Tiếp tục thanh toán", primary: true });
    assert.deepEqual(orderAction("confirmed"), { label: "Xem chi tiết", primary: false });
  });

  it("previewCommission rounds to 1.000đ; priceRequestText; absolute check-in link only for /nhan-phong/<22>", () => {
    assert.equal(previewCommission(455_000, 1000), 46_000);
    assert.equal(previewCommission(0, 1000), 0);
    const rejected = priceRequestText({ status: "rejected", proposedPrice: 400_000, proposedCommission: 40_000, systemTotal: 500_000, reason: "Cuối tuần", expiresAt: null });
    assert.match(rejected.detail, /Cuối tuần/);
    assert.equal(absoluteCheckinLink(ORIGIN, `/nhan-phong/${KEY}`), `${ORIGIN}/nhan-phong/${KEY}`);
    assert.equal(absoluteCheckinLink(ORIGIN, "https://evil.example/x"), null);
    assert.equal(absoluteCheckinLink(ORIGIN, null), null);
  });
});

describe("PTN-P partner screens: one destination per state", () => {
  const can = (o = {}) => ({ editGuest: false, claimPaid: false, cancel: false, requestPrice: false, ...o });
  const ses = (status, o = {}) => ({ status, amountDue: 400000, paidAmount: 0, priceRequest: null, can: can(status === "awaiting_payment" ? { editGuest: true, claimPaid: true, cancel: true, requestPrice: true } : {}), ...o });
  const off = { editing: false, asking: false };

  it("holding is always the guest + bill form", () => {
    assert.equal(partnerScreen(ses("holding"), off), "form");
  });
  it("Request giá khác from holding: the save moves it to awaiting_payment but the form stays open (was: jumped to QR)", () => {
    assert.equal(keepPartnerUi("holding", "awaiting_payment"), true);
    assert.equal(partnerScreen(ses("awaiting_payment"), { editing: true, asking: true }), "form");
    assert.equal(partnerScreen(ses("awaiting_payment"), { editing: true, asking: false }), "form", "closing the price form stays on step 1");
  });
  it("awaiting_payment without edit is the payment step; underpaid too", () => {
    assert.equal(partnerScreen(ses("awaiting_payment"), off), "pay");
    assert.equal(partnerScreen(ses("underpaid", { paidAmount: 100000 }), { editing: true, asking: true }), "pay");
  });
  it("editing is refused when agent-core says the guest can no longer be edited", () => {
    assert.equal(partnerScreen(ses("awaiting_payment", { can: can({ editGuest: false }) }), { editing: true, asking: true }), "pay");
  });
  it("request sent → waiting for the owner; approved → back to paying at the new price, flags reset", () => {
    assert.equal(partnerScreen(ses("price_requested"), { editing: true, asking: true }), "price_waiting");
    assert.equal(keepPartnerUi("awaiting_payment", "price_requested"), false);
    assert.equal(keepPartnerUi("price_requested", "awaiting_payment"), false);
  });
  it("rejected / expired request ends with its own screen; other ends are generic", () => {
    assert.equal(partnerScreen(ses("cancelled", { priceRequest: { status: "rejected" } }), off), "price_ended");
    assert.equal(partnerScreen(ses("expired", { priceRequest: { status: "expired" } }), off), "price_ended");
    assert.equal(partnerScreen(ses("cancelled"), off), "ended");
    assert.equal(keepPartnerUi("awaiting_payment", "cancelled"), false);
  });
  it("❌ with nothing paid → back to awaiting_payment: the reason pops up once, then the guest + bill step", () => {
    const rejected = ses("awaiting_payment", { priceRequest: { status: "rejected", reason: "Giá đề xuất quá thấp", expiresAt: "2026-12-14T10:20:00.000Z" } });
    assert.equal(keepPartnerUi("price_requested", "awaiting_payment"), false);
    const key = rejectedPopupKey("tok_abcdefghijklmnop", rejected);
    assert.match(key, /^bk-pr-rejected:tok_abcdefgh:/);
    assert.equal(partnerScreen(rejected, { editing: true, asking: false }), "form"); // popup open = form behind it
    assert.equal(rejectedPopupKey("t", ses("price_requested", { priceRequest: { status: "pending" } })), null);
    assert.equal(rejectedPopupKey("t", ses("cancelled", { priceRequest: { status: "rejected" } })), null); // refund path ends
    assert.equal(partnerScreen(ses("cancelled", { priceRequest: { status: "rejected" } }), off), "price_ended");
  });
  it("money in full beats everything; claimed / confirmed have their screens", () => {
    assert.equal(partnerScreen(ses("awaiting_payment", { paidAmount: 400000 }), { editing: true, asking: true }), "paid_waiting");
    assert.equal(partnerScreen(ses("payment_claimed"), off), "waiting");
    assert.equal(partnerScreen(ses("confirmed", { paidAmount: 400000 }), off), "done");
  });
});
