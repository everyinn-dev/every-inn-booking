/**
 * PTN-L — partners booking on the landing: cookie handling, Admin login (partner role only), phone check (fails
 * closed), PARTNER_AUTH_REQUIRED + asGuest, the WEB_BOOKING_ENABLED × PARTNER_BOOKING_ENABLED gating matrix, actor
 * header forwarding to agent-core / Booking Core, the partner request routes and the partner amounts formatting.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { setBffTestEnv } from "../src/lib/server/bff.ts";
import { resetStorefrontCache } from "../src/lib/server/storefront.ts";
import { mockAgentCore, mockBookingCore } from "../src/lib/server/devMock.ts";
import {
  adminJwtFromSetCookie,
  bookingAccess,
  clearPartnerCookie,
  isPartnerPhone,
  partnerCookie,
  readPartnerCookie,
} from "../src/lib/server/partnerAuth.ts";
import { bpsLabel, commissionText, partnerAmountLines, requestStatusText, showSplitHint } from "../src/lib/booking/partnerView.ts";
import * as login from "../src/app/api/doi-tac/login/route.ts";
import * as logout from "../src/app/api/doi-tac/logout/route.ts";
import * as me from "../src/app/api/doi-tac/me/route.ts";
import * as splitStay from "../src/app/api/doi-tac/split-stay/route.ts";
import * as availability from "../src/app/api/guest/availability/route.ts";
import * as sessions from "../src/app/api/guest/sessions/route.ts";
import * as session from "../src/app/api/guest/sessions/[token]/route.ts";
import * as live from "../src/app/api/guest/sessions/[token]/live/route.ts";
import * as submit from "../src/app/api/guest/sessions/[token]/submit-request/route.ts";
import * as cancelReq from "../src/app/api/guest/sessions/[token]/cancel-request/route.ts";
import * as requestRoute from "../src/app/api/guest/sessions/[token]/request/route.ts";

const ORIGIN = "https://saigonliving.test";
const JWT = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.c2lnbmF0dXJlLXBhcnRuZXI";
const PARTNER_PHONE = "0911222333";
const TOKEN = `tok${"a".repeat(40)}`;
const calls = [];
let limited = false;
let meStatus = 200;
const limiter = { limit: async () => ({ success: !limited }) };

/** Admin Worker fake: login / partner me / phone-check. */
function fakeAdmin() {
  return {
    async fetch(req) {
      const u = new URL(req.url);
      const body = req.method === "POST" ? await req.clone().json().catch(() => null) : null;
      calls.push({ label: "admin", path: u.pathname, headers: Object.fromEntries(req.headers), body });
      const json = (b, status = 200, headers = {}) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json", ...headers } });
      if (u.pathname === "/api/auth/login") {
        if (body.password !== "dung-mat-khau") return json({ error: "Số điện thoại hoặc mật khẩu không chính xác." }, 401);
        if (body.phone === "0900000403") return json({ error: "Cổng đối tác chưa được mở. Vui lòng liên hệ Every Inn." }, 403);
        if (body.phone === "0900000444") return json({ error: "Tài khoản housekeeping chưa được mở. Vui lòng liên hệ quản lý." }, 403);
        const role = body.phone === PARTNER_PHONE ? "partner" : "manager";
        return json({ success: true, staff: { id: 42, fullName: "Lan Sales", role } }, 200, { "set-cookie": `everyinn_admin_session=${JWT}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400` });
      }
      if (u.pathname === "/api/partner/me") {
        if (req.headers.get("cookie") !== `everyinn_admin_session=${JWT}`) return json({ error: "x" }, 401);
        if (meStatus !== 200) return json({ error: "x" }, meStatus);
        return json({ id: 42, name: "Lan Sales", phone: PARTNER_PHONE });
      }
      if (u.pathname === "/api/partner/phone-check") {
        if (req.headers.get("x-ei-internal") !== "s3cret") return json({ error: "Not found" }, 404);
        return json({ partner: body.phone === PARTNER_PHONE });
      }
      return json({ error: "Not found" }, 404);
    },
  };
}

/** agent-core fake = devMock + the partner request routes; records the identity headers. */
function fakeAgent() {
  const inner = mockAgentCore();
  return {
    async fetch(req) {
      const u = new URL(req.url);
      const body = req.method === "GET" ? null : await req.clone().json().catch(() => null);
      calls.push({ label: "agent", method: req.method, path: u.pathname, role: req.headers.get("x-ei-actor-role"), actorId: req.headers.get("x-ei-actor-id"), actorName: req.headers.get("x-ei-actor-name"), idem: req.headers.get("idempotency-key"), body });
      const m = /^\/internal\/v1\/web\/sessions\/([^/]+)\/(submit-request|request|cancel-request)$/.exec(u.pathname);
      if (m) {
        if (req.headers.get("x-ei-actor-role") !== "partner") return Response.json({ error: { code: "SESSION_NOT_FOUND", message: "x" } }, { status: 404 });
        if (m[2] === "submit-request" && body.expectedGuestTotal !== 566_100) return Response.json({ error: { code: "PRICE_CHANGED", message: "Giá vừa thay đổi." } }, { status: 409 });
        return Response.json({ session: { ref: "ses_x", audience: "partner", status: m[2] === "cancel-request" ? "cancelled" : "request_submitted", request: { id: "rq_1", ref: "YC-1", status: m[2] === "cancel-request" ? "cancelled" : "pending", version: 2 } } });
      }
      return inner.fetch(req);
    },
  };
}

function bookingRecorder() {
  const inner = mockBookingCore();
  return {
    async fetch(req) {
      const u = new URL(req.url);
      const body = req.method === "GET" ? null : await req.clone().json().catch(() => null);
      calls.push({ label: "booking", path: u.pathname, role: req.headers.get("x-ei-actor-role"), actorId: req.headers.get("x-ei-actor-id"), body });
      if (u.pathname === "/internal/v1/availability/split-stay") return Response.json({ propertyId: body.propertyId, checkinAt: body.checkinAt, checkoutAt: body.checkoutAt, numGuests: 2, computedAt: new Date().toISOString(), mode: "plan", continuousAvailable: 1, plans: [] });
      return inner.fetch(req);
    },
  };
}

function env(extra = {}) {
  return {
    BOOKING_CORE: bookingRecorder(),
    AGENT_CORE: fakeAgent(),
    ADMIN: fakeAdmin(),
    PARTNER_INTERNAL_SECRET: "s3cret",
    WEB_BOOKING_ENABLED: "true",
    PARTNER_BOOKING_ENABLED: "true",
    SEARCH_RL: limiter,
    HOLD_RL: limiter,
    PAID_RL: limiter,
    LOOKUP_RL: limiter,
    PARTNER_AUTH_RL: limiter,
    ...extra,
  };
}
const req = (method, path, body, headers = {}) =>
  new Request(`${ORIGIN}${path}`, { method, headers: { origin: ORIGIN, "cf-connecting-ip": "203.0.113.9", ...(body ? { "content-type": "application/json" } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
const withPartner = { cookie: `other=1; ei_partner=${JWT}` };
const ctx = (token) => ({ params: Promise.resolve({ token }) });
const nextNight = () => new Date(Date.now() + 7 * 3600_000 + 3 * 86_400_000).toISOString().slice(0, 10);
const plusDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const hold = (extra = {}) => ({ kind: "overnight", date: nextNight(), shift: "22-10", guests: 2, roomId: "sig-102", clientNonce: "partner-nonce-01", ...extra });

beforeEach(() => {
  calls.length = 0;
  limited = false;
  meStatus = 200;
  resetStorefrontCache();
  setBffTestEnv(env());
});

describe("cookie handling", () => {
  it("ei_partner is HttpOnly, Secure, SameSite=Lax, Path=/, 1 day; clearing sets Max-Age=0", () => {
    const c = partnerCookie(JWT);
    assert.match(c, new RegExp(`^ei_partner=${JWT.replace(/\./g, "\\.")};`));
    for (const part of ["HttpOnly", "Secure", "SameSite=Lax", "Path=/", "Max-Age=86400"]) assert.ok(c.includes(part), part);
    assert.match(clearPartnerCookie(), /^ei_partner=; .*Max-Age=0/);
  });

  it("reads ei_partner among other cookies; rejects junk; takes the Admin JWT out of Set-Cookie", () => {
    assert.equal(readPartnerCookie(`a=1; ei_partner=${JWT}; b=2`), JWT);
    assert.equal(readPartnerCookie("a=1"), null);
    assert.equal(readPartnerCookie("ei_partner=<script>"), null);
    assert.equal(readPartnerCookie(null), null);
    const h = new Headers();
    h.append("set-cookie", "x=1; Path=/");
    h.append("set-cookie", `everyinn_admin_session=${JWT}; Path=/; HttpOnly`);
    assert.equal(adminJwtFromSetCookie(h), JWT);
    assert.equal(adminJwtFromSetCookie(new Headers()), null);
  });
});

describe("POST /api/doi-tac/login", () => {
  it("a partner gets { partner: { name } } + the ei_partner cookie", async () => {
    const res = await login.POST(req("POST", "/api/doi-tac/login", { phone: PARTNER_PHONE, password: "dung-mat-khau" }));
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).data, { partner: { name: "Lan Sales" } });
    const set = res.headers.get("set-cookie");
    assert.match(set, /ei_partner=/);
    assert.match(set, /HttpOnly/);
  });

  it("any other role, a wrong password or a non-portal 403 → the same generic 401, no cookie", async () => {
    for (const body of [
      { phone: "0900000001", password: "dung-mat-khau" },
      { phone: PARTNER_PHONE, password: "sai" },
      { phone: "0900000444", password: "dung-mat-khau" },
    ]) {
      const res = await login.POST(req("POST", "/api/doi-tac/login", body));
      assert.equal(res.status, 401, JSON.stringify(body));
      const j = await res.json();
      assert.equal(j.error.message, "Số điện thoại hoặc mật khẩu không đúng");
      assert.doesNotMatch(JSON.stringify(j), /manager|housekeeping|role/i);
      assert.equal(res.headers.get("set-cookie"), null);
    }
  });

  it("portal closed at Admin → 403 'Cổng đối tác chưa mở'; rate limit → 429; foreign origin → 403; flag off → 503", async () => {
    const closed = await login.POST(req("POST", "/api/doi-tac/login", { phone: "0900000403", password: "dung-mat-khau" }));
    assert.equal(closed.status, 403);
    assert.equal((await closed.json()).error.message, "Cổng đối tác chưa mở");
    limited = true;
    assert.equal((await login.POST(req("POST", "/api/doi-tac/login", { phone: PARTNER_PHONE, password: "dung-mat-khau" }))).status, 429);
    limited = false;
    assert.equal((await login.POST(req("POST", "/api/doi-tac/login", { phone: PARTNER_PHONE, password: "x" }, { origin: "https://evil.example" }))).status, 403);
    setBffTestEnv(env({ PARTNER_BOOKING_ENABLED: "false" }));
    assert.equal((await login.POST(req("POST", "/api/doi-tac/login", { phone: PARTNER_PHONE, password: "dung-mat-khau" }))).status, 503);
  });

  it("me / logout: name for a valid cookie, null + cleared cookie when Admin says 401/403/404", async () => {
    const ok = await me.GET(req("GET", "/api/doi-tac/me", undefined, withPartner));
    assert.deepEqual((await ok.json()).data, { partner: { name: "Lan Sales" } });
    for (const s of [401, 403, 404]) {
      meStatus = s;
      const stale = await me.GET(req("GET", "/api/doi-tac/me", undefined, withPartner));
      assert.deepEqual((await stale.json()).data, { partner: null });
      assert.match(stale.headers.get("set-cookie"), /ei_partner=; .*Max-Age=0/);
    }
    const out = await logout.POST(req("POST", "/api/doi-tac/logout", {}));
    assert.match(out.headers.get("set-cookie"), /Max-Age=0/);
  });
});

describe("phone check", () => {
  it("fails closed: no secret, 404, a thrown fetch or no binding → false; only { partner: true } → true", async () => {
    assert.equal(await isPartnerPhone(env({ PARTNER_INTERNAL_SECRET: undefined }), PARTNER_PHONE), false);
    assert.equal(calls.filter((c) => c.label === "admin").length, 0, "no secret → Admin is not even asked");
    assert.equal(await isPartnerPhone(env({ PARTNER_INTERNAL_SECRET: "wrong" }), PARTNER_PHONE), false);
    assert.equal(await isPartnerPhone(env({ ADMIN: { fetch: async () => { throw new Error("down"); } } }), PARTNER_PHONE), false);
    assert.equal(await isPartnerPhone(env({ ADMIN: undefined }), PARTNER_PHONE), false);
    assert.equal(await isPartnerPhone(env(), "0906314109"), false);
    assert.equal(await isPartnerPhone(env(), PARTNER_PHONE), true);
    assert.equal(calls.at(-1).headers["x-ei-internal"], "s3cret");
  });
});

describe("hold: PARTNER_AUTH_REQUIRED, asGuest, partner session", () => {
  it("a partner's phone without the cookie → 401 PARTNER_AUTH_REQUIRED (no hold); asGuest → normal guest hold", async () => {
    const res = await sessions.POST(req("POST", "/api/guest/sessions", hold({ phone: PARTNER_PHONE })));
    assert.equal(res.status, 401);
    assert.equal((await res.json()).error.code, "PARTNER_AUTH_REQUIRED");
    assert.equal(calls.filter((c) => c.label === "agent").length, 0);
    const guest = await sessions.POST(req("POST", "/api/guest/sessions", hold({ phone: PARTNER_PHONE, asGuest: true })));
    assert.equal(guest.status, 201);
    const sent = calls.find((c) => c.label === "agent" && c.path === "/internal/v1/web/sessions");
    assert.equal(sent.role, null, "a guest hold carries no partner identity");
    assert.equal(sent.body.phone, PARTNER_PHONE);
  });

  it("an ordinary phone → guest hold; the phone check is rate-limited per IP + phone", async () => {
    assert.equal((await sessions.POST(req("POST", "/api/guest/sessions", hold({ phone: "0906314109" })))).status, 201);
    let n = 0;
    setBffTestEnv(env({ PARTNER_AUTH_RL: { limit: async ({ key }) => (n++, { success: !key.includes("314109") }) } }));
    const slow = await sessions.POST(req("POST", "/api/guest/sessions", hold({ phone: "0906314109", clientNonce: "partner-nonce-02" })));
    assert.equal(slow.status, 429);
    assert.equal(n, 1);
  });

  it("with the partner cookie → agent-core gets x-ei-actor-role partner / id / encoded name, and the partner's phone", async () => {
    const res = await sessions.POST(req("POST", "/api/guest/sessions", hold({ phone: "0906314109" }), withPartner));
    assert.equal(res.status, 201);
    const sent = calls.find((c) => c.label === "agent" && c.path === "/internal/v1/web/sessions");
    assert.equal(sent.role, "partner");
    assert.equal(sent.actorId, "42");
    assert.equal(sent.actorName, encodeURIComponent("Lan Sales"));
    assert.equal(sent.body.phone, PARTNER_PHONE);
    assert.equal(calls.some((c) => c.path === "/api/partner/phone-check"), false);
  });

  it("partner split stay: valid segments are forwarded; a gap between segments → 400", async () => {
    const d = nextNight();
    const out = plusDays(d, 3);
    const ci = new Date(`${d}T15:00:00+07:00`).toISOString();
    const mid = new Date(`${plusDays(d, 1)}T12:00:00+07:00`).toISOString();
    const co = new Date(`${out}T12:00:00+07:00`).toISOString();
    const base = { kind: "dayuse", date: d, out, guests: 2, clientNonce: "partner-nonce-03" };
    const ok = await sessions.POST(req("POST", "/api/guest/sessions", { ...base, segments: [{ roomId: "sig-102", checkinAt: ci, checkoutAt: mid }, { roomId: "sig-302", checkinAt: mid, checkoutAt: co }] }, withPartner));
    assert.equal(ok.status, 201);
    const sent = calls.find((c) => c.label === "agent" && c.path === "/internal/v1/web/sessions");
    assert.equal(sent.body.segments.length, 2);
    assert.equal(sent.body.roomId, "sig-102");
    const gap = await sessions.POST(req("POST", "/api/guest/sessions", { ...base, segments: [{ roomId: "sig-102", checkinAt: ci, checkoutAt: mid }, { roomId: "sig-302", checkinAt: new Date(Date.parse(mid) + 3600_000).toISOString(), checkoutAt: co }] }, withPartner));
    assert.equal(gap.status, 400);
  });

  it("a stale cookie (Admin 401) on a booking route is cleared and the request continues as a guest", async () => {
    meStatus = 401;
    const res = await session.GET(req("GET", `/api/guest/sessions/${TOKEN}`, undefined, withPartner), ctx(TOKEN));
    assert.match(res.headers.get("set-cookie") ?? "", /ei_partner=; .*Max-Age=0/);
    assert.equal(calls.find((c) => c.label === "agent").role, null);
  });
});

describe("gating matrix (WEB_BOOKING_ENABLED × PARTNER_BOOKING_ENABLED)", () => {
  it("bookingAccess()", () => {
    assert.equal(bookingAccess(true, true, false), "open");
    assert.equal(bookingAccess(true, false, false), "open");
    assert.equal(bookingAccess(true, true, true), "open");
    assert.equal(bookingAccess(false, true, true), "partner");
    assert.equal(bookingAccess(false, true, false), "login");
    assert.equal(bookingAccess(false, false, true), "off");
    assert.equal(bookingAccess(false, false, false), "off");
  });

  it("guests off, partners on: 503 FEATURE_DISABLED without the cookie, partner pricing with it", async () => {
    setBffTestEnv(env({ WEB_BOOKING_ENABLED: "false" }));
    const body = { kind: "overnight", date: nextNight(), shift: "22-10", guests: 2 };
    const guest = await availability.POST(req("POST", "/api/guest/availability", body));
    assert.equal(guest.status, 503);
    assert.equal((await guest.json()).error.code, "FEATURE_DISABLED");
    const held = await sessions.POST(req("POST", "/api/guest/sessions", hold({ phone: "0906314109" })));
    assert.equal(held.status, 503);
    const partner = await availability.POST(req("POST", "/api/guest/availability", body, withPartner));
    assert.equal(partner.status, 200);
    const core = calls.find((c) => c.label === "booking" && c.path === "/internal/v1/availability/search");
    assert.equal(core.role, "partner");
    assert.equal(core.actorId, "42");
    assert.deepEqual((await partner.json()).data.partner, { name: "Lan Sales" });
  });

  it("both off: 503 even with a partner cookie (Admin not asked); partner flag off ignores the cookie", async () => {
    setBffTestEnv(env({ WEB_BOOKING_ENABLED: "false", PARTNER_BOOKING_ENABLED: "false" }));
    const res = await availability.POST(req("POST", "/api/guest/availability", { kind: "overnight", date: nextNight(), shift: "22-10", guests: 2 }, withPartner));
    assert.equal(res.status, 503);
    assert.equal(calls.filter((c) => c.label === "admin").length, 0);
    setBffTestEnv(env({ PARTNER_BOOKING_ENABLED: "false" }));
    await availability.POST(req("POST", "/api/guest/availability", { kind: "overnight", date: nextNight(), shift: "22-10", guests: 2 }, withPartner));
    assert.equal(calls.find((c) => c.label === "booking" && c.path === "/internal/v1/availability/search").role, "receptionist");
  });
});

describe("partner session routes", () => {
  it("GET / live forward the partner identity", async () => {
    await session.GET(req("GET", `/api/guest/sessions/${TOKEN}`, undefined, withPartner), ctx(TOKEN));
    await live.GET(req("GET", `/api/guest/sessions/${TOKEN}/live?v=0`, undefined, withPartner), ctx(TOKEN));
    const agentCalls = calls.filter((c) => c.label === "agent");
    assert.equal(agentCalls.length, 2);
    for (const c of agentCalls) assert.equal(c.role, "partner");
  });

  it("partner PATCH sends { guestName, … } without promo / voucher; guestName is required", async () => {
    await session.PATCH(req("PATCH", `/api/guest/sessions/${TOKEN}`, { guest: { name: "Khách A", phone: "0906000111" }, promotionCode: "BANBE100K", voucherId: "vch_1" }, withPartner), ctx(TOKEN));
    const sent = calls.find((c) => c.label === "agent" && c.method === "PATCH");
    assert.equal(sent.body.guestName, "Khách A");
    assert.equal(sent.body.guestPhone, "0906000111");
    assert.equal("promotionCode" in sent.body || "voucherId" in sent.body || "guest" in sent.body, false);
    const missing = await session.PATCH(req("PATCH", `/api/guest/sessions/${TOKEN}`, { guest: {} }, withPartner), ctx(TOKEN));
    assert.equal(missing.status, 400);
  });

  it("submit-request: 401 without the cookie; Idempotency-Key required + forwarded; PRICE_CHANGED passes through", async () => {
    const anon = await submit.POST(req("POST", `/api/guest/sessions/${TOKEN}/submit-request`, { expectedGuestTotal: 566100 }, { "idempotency-key": "ptn-key-0001" }), ctx(TOKEN));
    assert.equal(anon.status, 401);
    const noKey = await submit.POST(req("POST", `/api/guest/sessions/${TOKEN}/submit-request`, { expectedGuestTotal: 566100 }, withPartner), ctx(TOKEN));
    assert.equal(noKey.status, 400);
    const ok = await submit.POST(req("POST", `/api/guest/sessions/${TOKEN}/submit-request`, { expectedGuestTotal: 566100 }, { ...withPartner, "idempotency-key": "ptn-key-0002" }), ctx(TOKEN));
    assert.equal(ok.status, 200);
    const sent = calls.find((c) => c.label === "agent" && c.path.endsWith("/submit-request"));
    assert.equal(sent.idem, "ptn-key-0002");
    assert.equal(sent.role, "partner");
    const changed = await submit.POST(req("POST", `/api/guest/sessions/${TOKEN}/submit-request`, { expectedGuestTotal: 500000 }, { ...withPartner, "idempotency-key": "ptn-key-0003" }), ctx(TOKEN));
    assert.equal(changed.status, 409);
    assert.equal((await changed.json()).error.code, "PRICE_CHANGED");
  });

  it("request / cancel-request are partner-only and forward expectedVersion", async () => {
    assert.equal((await requestRoute.GET(req("GET", `/api/guest/sessions/${TOKEN}/request`), ctx(TOKEN))).status, 401);
    assert.equal((await requestRoute.GET(req("GET", `/api/guest/sessions/${TOKEN}/request`, undefined, withPartner), ctx(TOKEN))).status, 200);
    const res = await cancelReq.POST(req("POST", `/api/guest/sessions/${TOKEN}/cancel-request`, { expectedVersion: 2 }, { ...withPartner, "idempotency-key": "ptn-key-0004" }), ctx(TOKEN));
    assert.equal(res.status, 200);
    assert.equal(calls.find((c) => c.path.endsWith("/cancel-request")).body.expectedVersion, 2);
  });

  it("split-stay: partner only, Core gets dayuse instants + the partner actor", async () => {
    const d = nextNight();
    const body = { date: d, out: plusDays(d, 3), guests: 2 };
    assert.equal((await splitStay.POST(req("POST", "/api/doi-tac/split-stay", body))).status, 401);
    const res = await splitStay.POST(req("POST", "/api/doi-tac/split-stay", body, withPartner));
    assert.equal(res.status, 200);
    const core = calls.find((c) => c.path === "/internal/v1/availability/split-stay");
    assert.equal(core.role, "partner");
    assert.equal(core.body.propertyId, "prop-01");
    assert.equal(core.body.checkinAt, new Date(`${d}T15:00:00+07:00`).toISOString());
    const oneNight = await splitStay.POST(req("POST", "/api/doi-tac/split-stay", { ...body, out: plusDays(d, 1) }, withPartner));
    assert.equal(oneNight.status, 400);
  });
});

describe("partner amounts formatting", () => {
  const p = { listPrice: 629000, promotionDiscount: 62900, serviceFee: 0, serviceFeeBps: 0, guestTotal: 566100, commissionBps: 1000, commission: 57000 };

  it("Giá web, promotion line only when > 0, Tổng khách trả, Hoa hồng (10%)", () => {
    const lines = partnerAmountLines(p);
    assert.deepEqual(lines.map((l) => l.label), ["Giá web", "Ưu đãi đang áp dụng", "Tổng khách trả", "Hoa hồng của bạn (10%)"]);
    assert.equal(lines[0].value, "629.000đ");
    assert.equal(lines[1].value, "−62.900đ");
    assert.equal(lines[2].value, "566.100đ");
    assert.equal(lines[3].value, "57.000đ");
    assert.deepEqual(partnerAmountLines({ ...p, promotionDiscount: 0 }).map((l) => l.label), ["Giá web", "Tổng khách trả", "Hoa hồng của bạn (10%)"]);
    assert.equal(commissionText(p), "Hoa hồng của bạn: 57.000đ");
    assert.equal(commissionText(null), null);
    assert.equal(bpsLabel(750), "7,5%");
  });

  it("request status texts", () => {
    const base = { id: "rq", ref: "YC-1", holdUntil: "2026-12-08T05:30:00.000Z", holdActive: true, rejectReason: null, bookingCodes: [], version: 1 };
    assert.equal(requestStatusText({ ...base, status: "pending" }).title, "Đã gửi — chờ chủ nhà duyệt");
    assert.equal(requestStatusText({ ...base, status: "pending" }).detail, "Đang giữ phòng tới 12:30");
    assert.match(requestStatusText({ ...base, status: "reviewing", holdActive: false }).detail, /Đã thả giữ phòng/);
    assert.equal(requestStatusText({ ...base, status: "approved", bookingCodes: ["EI-1", "EI-2"] }).title, "✅ Đã tạo đơn EI-1, EI-2");
    assert.equal(requestStatusText({ ...base, status: "rejected", rejectReason: "Hết phòng" }).title, "❌ Từ chối: Hết phòng");
    assert.equal(showSplitHint({ continuousAvailable: 2 }), true);
    assert.equal(showSplitHint({ continuousAvailable: 3 }), false);
  });
});
