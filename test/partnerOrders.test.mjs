/**
 * PTN-O — "Đơn của tôi" on the landing: the three BFF routes to Admin (cookie forward, 401 clears the cookie, ETag
 * pass-through, cancel needs same-origin + Idempotency-Key), the safe `next` of the partner login, the tab / badge
 * helpers, the adaptive poll interval and the request → /dat-phong link.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { setBffTestEnv } from "../src/lib/server/bff.ts";
import * as list from "../src/app/api/doi-tac/requests/route.ts";
import * as detail from "../src/app/api/doi-tac/requests/[id]/route.ts";
import * as cancel from "../src/app/api/doi-tac/requests/[id]/cancel/route.ts";
import {
  changeNotice,
  commissionState,
  holdLine,
  orderTab,
  orderTimeline,
  pollDelayMs,
  safeNext,
  searchHref,
  stayCriteria,
  STATUS_BADGE,
} from "../src/lib/booking/partnerOrders.ts";

const ORIGIN = "https://saigonliving.test";
const JWT = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.c2lnbmF0dXJlLXBhcnRuZXI";
const ETAG = 'W/"brq-abc123"';
const calls = [];
let adminStatus = 200;

const order = (o = {}) => ({
  id: "brq_1",
  ref: "YC-0001",
  status: "pending",
  bookingType: "overnight",
  checkinAt: "2026-12-10T15:00:00.000Z",
  checkoutAt: "2026-12-11T03:00:00.000Z",
  numGuests: 2,
  isSplit: false,
  segments: [{ index: 0, room: { id: "haven-101", name: "Haven 101", roomClass: "haven" }, checkinAt: "2026-12-10T15:00:00.000Z", checkoutAt: "2026-12-11T03:00:00.000Z", nights: 1 }],
  guest: { name: "An" },
  pricing: { listPrice: 500_000, guestTotal: 500_000, commissionBps: 1000, commission: 50_000 },
  bookingIds: [],
  expiresAt: "2026-12-10T14:00:00.000Z",
  hold: { holdIds: ["h1"], holdUntil: "2026-12-10T14:00:00.000Z", active: true },
  createdAt: "2026-12-10T12:00:00.000Z",
  updatedAt: "2026-12-10T12:00:00.000Z",
  version: 1,
  ...o,
});

function fakeAdmin() {
  return {
    async fetch(req) {
      const u = new URL(req.url);
      const body = req.method === "POST" ? await req.clone().json().catch(() => null) : null;
      calls.push({ method: req.method, path: u.pathname, search: u.search, cookie: req.headers.get("cookie"), inm: req.headers.get("if-none-match"), idem: req.headers.get("idempotency-key"), body });
      const json = (b, status = 200, headers = {}) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json", ...headers } });
      if (req.headers.get("cookie") !== `everyinn_admin_session=${JWT}`) return json({ error: "Unauthorized" }, 401);
      if (adminStatus !== 200) return json({ error: "Phiên bản đã thay đổi", code: "VERSION_CONFLICT" }, adminStatus);
      if (u.pathname === "/api/partner/booking-requests") {
        if (req.headers.get("if-none-match") === ETAG) return new Response(null, { status: 304, headers: { etag: ETAG } });
        return json({ requests: [order()], nextCursor: { before: "2026-12-10T12:00:00.000Z|brq_1" }, counts: { pending: 1, reviewing: 0, open: 1 } }, 200, { etag: ETAG });
      }
      const m = /^\/api\/partner\/booking-requests\/([^/]+)(\/cancel)?$/.exec(u.pathname);
      if (m && m[1] === "missing") return json({ error: "Not found" }, 404);
      if (m && !m[2]) return json({ request: order({ id: decodeURIComponent(m[1]) }) });
      if (m && m[2]) return json({ request: order({ id: decodeURIComponent(m[1]), status: "cancelled", version: 2 }) });
      return json({ error: "Not found" }, 404);
    },
  };
}

const env = (extra = {}) => ({ ADMIN: fakeAdmin(), PARTNER_BOOKING_ENABLED: "true", ...extra });
const req = (method, path, body, headers = {}) =>
  new Request(`${ORIGIN}${path}`, { method, headers: { origin: ORIGIN, ...(body ? { "content-type": "application/json" } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
const withPartner = { cookie: `other=1; ei_partner=${JWT}` };
const params = (id) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  calls.length = 0;
  adminStatus = 200;
  setBffTestEnv(env());
});

describe("GET /api/doi-tac/requests", () => {
  it("forwards the partner JWT as the Admin session cookie, maps cursor → before, relays ETag + nextCursor", async () => {
    const res = await list.GET(req("GET", "/api/doi-tac/requests?status=open&cursor=2026-12-10T12:00:00.000Z|brq_9", undefined, withPartner));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("etag"), ETAG);
    assert.match(res.headers.get("cache-control"), /no-store/);
    const b = await res.json();
    assert.equal(b.ok, true);
    assert.equal(b.data.requests[0].ref, "YC-0001");
    assert.equal(b.data.nextCursor, "2026-12-10T12:00:00.000Z|brq_1");
    assert.equal(b.data.counts.open, 1);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/api/partner/booking-requests");
    assert.equal(calls[0].cookie, `everyinn_admin_session=${JWT}`);
    const q = new URLSearchParams(calls[0].search);
    assert.equal(q.get("status"), "open");
    assert.equal(q.get("before"), "2026-12-10T12:00:00.000Z|brq_9");
    assert.equal(q.get("partnerId"), null);
  });

  it("passes If-None-Match through and answers 304 with the ETag", async () => {
    const res = await list.GET(req("GET", "/api/doi-tac/requests?status=all", undefined, { ...withPartner, "if-none-match": ETAG }));
    assert.equal(res.status, 304);
    assert.equal(res.headers.get("etag"), ETAG);
    assert.equal(calls[0].inm, ETAG);
  });

  it("no partner cookie → 401 without calling Admin", async () => {
    const res = await list.GET(req("GET", "/api/doi-tac/requests"));
    assert.equal(res.status, 401);
    assert.equal((await res.json()).error.code, "PARTNER_LOGIN_REQUIRED");
    assert.equal(calls.length, 0);
  });

  it("Admin 401 (session gone) → 401 and the ei_partner cookie is cleared", async () => {
    const res = await list.GET(req("GET", "/api/doi-tac/requests", undefined, { cookie: "ei_partner=eyJhbGciOiJIUzI1NiJ9.stale.stale-signature" }));
    assert.equal(res.status, 401);
    assert.match(res.headers.get("set-cookie") ?? "", /ei_partner=;.*Max-Age=0/);
  });

  it("unknown status filter → 400; flag off → 503 FEATURE_DISABLED", async () => {
    assert.equal((await list.GET(req("GET", "/api/doi-tac/requests?status=bogus", undefined, withPartner))).status, 400);
    setBffTestEnv(env({ PARTNER_BOOKING_ENABLED: "false" }));
    const res = await list.GET(req("GET", "/api/doi-tac/requests", undefined, withPartner));
    assert.equal(res.status, 503);
    assert.equal((await res.json()).error.code, "FEATURE_DISABLED");
    assert.equal(calls.length, 0);
  });
});

describe("GET /api/doi-tac/requests/[id]", () => {
  it("forwards the cookie and returns { request }", async () => {
    const res = await detail.GET(req("GET", "/api/doi-tac/requests/brq_7", undefined, withPartner), params("brq_7"));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).data.request.id, "brq_7");
    assert.equal(calls[0].path, "/api/partner/booking-requests/brq_7");
    assert.equal(calls[0].cookie, `everyinn_admin_session=${JWT}`);
  });

  it("invalid id → 404 without calling Admin; Admin 404 → 404", async () => {
    assert.equal((await detail.GET(req("GET", "/api/doi-tac/requests/x", undefined, withPartner), params("../etc"))).status, 404);
    assert.equal(calls.length, 0);
    assert.equal((await detail.GET(req("GET", "/api/doi-tac/requests/missing", undefined, withPartner), params("missing"))).status, 404);
  });
});

describe("POST /api/doi-tac/requests/[id]/cancel", () => {
  const key = { "idempotency-key": "ptn-cancel-abcdef123456" };

  it("forwards expectedVersion + the Idempotency-Key with the partner session", async () => {
    const res = await cancel.POST(req("POST", "/api/doi-tac/requests/brq_1/cancel", { expectedVersion: 1 }, { ...withPartner, ...key }), params("brq_1"));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).data.request.status, "cancelled");
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].path, "/api/partner/booking-requests/brq_1/cancel");
    assert.equal(calls[0].idem, key["idempotency-key"]);
    assert.equal(calls[0].cookie, `everyinn_admin_session=${JWT}`);
    assert.deepEqual(calls[0].body, { expectedVersion: 1 });
  });

  it("needs an Idempotency-Key (400) and a same-origin request (403)", async () => {
    const noKey = await cancel.POST(req("POST", "/api/doi-tac/requests/brq_1/cancel", { expectedVersion: 1 }, withPartner), params("brq_1"));
    assert.equal(noKey.status, 400);
    assert.equal((await noKey.json()).error.code, "IDEMPOTENCY_KEY_REQUIRED");
    const cross = await cancel.POST(req("POST", "/api/doi-tac/requests/brq_1/cancel", { expectedVersion: 1 }, { ...withPartner, ...key, origin: "https://evil.example" }), params("brq_1"));
    assert.equal(cross.status, 403);
    assert.equal(calls.length, 0);
  });

  it("missing expectedVersion → 400; Admin 409 → 409 (the page refetches)", async () => {
    assert.equal((await cancel.POST(req("POST", "/api/doi-tac/requests/brq_1/cancel", {}, { ...withPartner, ...key }), params("brq_1"))).status, 400);
    adminStatus = 409;
    const res = await cancel.POST(req("POST", "/api/doi-tac/requests/brq_1/cancel", { expectedVersion: 1 }, { ...withPartner, ...key }), params("brq_1"));
    assert.equal(res.status, 409);
    assert.equal((await res.json()).error.code, "VERSION_CONFLICT");
  });

  it("Admin 401 → 401 + cookie cleared", async () => {
    const res = await cancel.POST(req("POST", "/api/doi-tac/requests/brq_1/cancel", { expectedVersion: 1 }, { cookie: "ei_partner=eyJhbGciOiJIUzI1NiJ9.stale.stale-signature", ...key }), params("brq_1"));
    assert.equal(res.status, 401);
    assert.match(res.headers.get("set-cookie") ?? "", /ei_partner=;/);
  });
});

describe("safeNext (partner login redirect)", () => {
  it("keeps same-origin booking / order paths", () => {
    assert.equal(safeNext("/doi-tac/don"), "/doi-tac/don");
    assert.equal(safeNext("/doi-tac/don?id=brq_1"), "/doi-tac/don?id=brq_1");
    assert.equal(safeNext("/dat-phong?loai=qua-dem&ngay=2026-12-10"), "/dat-phong?loai=qua-dem&ngay=2026-12-10");
    assert.equal(safeNext("/dat-phong/tok123"), "/dat-phong/tok123");
  });
  it("rejects other hosts, schemes and paths", () => {
    for (const bad of ["https://evil.example/doi-tac/don", "//evil.example/dat-phong", "/\\evil.example", "javascript:alert(1)", "/admin", "/doi-tac", "/doi-tac/don/../../x", "dat-phong", "", null, 42, "/dat-phong\n"]) {
      assert.equal(safeNext(bad), "/dat-phong", String(bad));
    }
    assert.equal(safeNext("https://evil.example", "/dat-phong?khach=2"), "/dat-phong?khach=2");
  });
});

describe("status grouping & labels", () => {
  it("buckets statuses into the three tabs", () => {
    assert.equal(orderTab("pending"), "open");
    assert.equal(orderTab("reviewing"), "open");
    assert.equal(orderTab("approved"), "created");
    for (const s of ["rejected", "cancelled", "expired"]) assert.equal(orderTab(s), "closed");
  });
  it("badge labels", () => {
    assert.deepEqual(
      Object.fromEntries(Object.entries(STATUS_BADGE).map(([k, v]) => [k, v.label])),
      { pending: "Chờ duyệt", reviewing: "Chủ đang xử lý", approved: "Đã tạo đơn", rejected: "Từ chối", cancelled: "Đã huỷ", expired: "Hết hạn" },
    );
  });
  it("announces status changes of known requests only", () => {
    assert.equal(changeNotice(undefined, order({ status: "approved" })), null);
    assert.equal(changeNotice("pending", order({ status: "pending" })), null);
    assert.equal(changeNotice("pending", order({ status: "approved", bookingIds: ["EI-0042"] })), "YC-0001 đã được duyệt — EI-0042");
    assert.match(changeNotice("reviewing", order({ status: "rejected", decision: { at: "x", via: "admin", rejectLabel: "Hết phòng", rejectReason: null } })), /bị từ chối — Hết phòng/);
  });
  it("commission state: tạm tính while open, from the bookings once created, không tính when closed", () => {
    assert.equal(commissionState(order()), "provisional");
    assert.equal(commissionState(order({ status: "rejected" })), "void");
    assert.equal(commissionState(order({ status: "approved", commissionSummary: { provisional: 0, earned: 50_000, void: 0, status: "earned" } })), "earned");
  });
  it("timeline ends with the decision and its reason", () => {
    const t = orderTimeline(order({ status: "rejected", review: { by: null, at: "2026-12-10T12:05:00.000Z" }, decision: { at: "2026-12-10T12:10:00.000Z", via: "telegram", rejectLabel: "Hết phòng", rejectReason: "kín phòng" } }));
    assert.deepEqual(t.map((s) => s.state), ["done", "done", "bad"]);
    assert.equal(t.at(-1).label, "Từ chối: Hết phòng — kín phòng");
  });
  it("hold line in VN time", () => {
    assert.deepEqual(holdLine({ holdIds: [], holdUntil: "2026-12-10T14:00:00.000Z", active: true }, Date.parse("2026-12-10T13:00:00.000Z")), { active: true, text: "🔒 Giữ phòng tới 21:00" });
    assert.deepEqual(holdLine({ holdIds: [], holdUntil: null, active: false }), { active: false, text: "Đã thả giữ phòng" });
    assert.equal(holdLine(null), null);
  });
});

describe("adaptive poll interval", () => {
  it("20 s → 40 s after 3 quiet polls → 60 s after 6", () => {
    assert.deepEqual([0, 1, 2, 3, 5, 6, 50].map(pollDelayMs), [20_000, 20_000, 20_000, 40_000, 40_000, 60_000, 60_000]);
  });
});

describe("request → /dat-phong search (Đặt lại / Đặt thêm đơn khác)", () => {
  it("overnight 22h–10h → the night date + shift", () => {
    assert.deepEqual(stayCriteria(order()), { kind: "overnight", date: "2026-12-10", shift: "22-10", guests: 2 });
    assert.equal(searchHref(order()), "/dat-phong?loai=qua-dem&ngay=2026-12-10&khach=2&ca=22-10");
  });
  it("overnight 24h–12h starts after midnight but keeps the night before; add-on hours are stripped", () => {
    const c = stayCriteria({ bookingType: "overnight", checkinAt: "2026-12-10T16:00:00.000Z", checkoutAt: "2026-12-11T06:00:00.000Z", numGuests: 1, earlyCheckinHours: 1, lateCheckoutHours: 1 });
    assert.deepEqual(c, { kind: "overnight", date: "2026-12-10", shift: "24-12", guests: 1 });
  });
  it("hourly and dayuse; session `shift` wins", () => {
    assert.deepEqual(stayCriteria({ bookingType: "hourly", checkinAt: "2026-12-10T07:00:00.000Z", checkoutAt: "2026-12-10T11:00:00.000Z", numGuests: 2 }), { kind: "hourly", date: "2026-12-10", start: "14:00", hours: 4, guests: 2 });
    assert.deepEqual(stayCriteria({ bookingType: "dayuse", checkinAt: "2026-12-10T08:00:00.000Z", checkoutAt: "2026-12-12T05:00:00.000Z", numGuests: 3 }), { kind: "dayuse", date: "2026-12-10", out: "2026-12-12", guests: 3 });
    assert.equal(stayCriteria({ bookingType: "overnight", shift: "21-9", checkinAt: "2026-12-10T14:00:00.000Z", checkoutAt: "2026-12-11T02:00:00.000Z", numGuests: 2 }).shift, "21-9");
    assert.equal(searchHref(null), "/dat-phong");
  });
});
