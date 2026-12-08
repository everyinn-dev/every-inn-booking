/**
 * PTN-O — "Đơn của tôi" on the landing (/doi-tac/don): the partner follows their booking requests here instead of in
 * Admin. Pure (no React, no server imports) so the page, the booking flow and the Node tests share it.
 *  - the request DTO as Admin relays it from Booking Core (subset the page reads)
 *  - tabs / status badges / commission + hold lines
 *  - adaptive polling interval (20 → 40 → 60 s while nothing changes)
 *  - request / session → the /dat-phong search link ("Đặt lại", "Đặt thêm đơn khác")
 *  - safe same-origin `next` for the /doi-tac login
 */
import { criteriaToQuery, vnDate, vnTime, type SearchCriteria } from "@/shared/booking-kit/stay";

export type OrderStatus = "pending" | "reviewing" | "approved" | "rejected" | "cancelled" | "expired";
export type CommissionStatus = "provisional" | "earned" | "void";

export interface OrderAmounts {
  listPrice: number;
  serviceFee?: number;
  guestTotal: number;
  commissionBps: number;
  commission: number;
}

export interface OrderSegment {
  index: number;
  room: { id: string; name: string; roomNumber?: string; roomClass: string };
  checkinAt: string;
  checkoutAt: string;
  nights: number;
}

export interface OrderBooking {
  id: string;
  roomName: string | null;
  roomNumber: string | null;
  checkinAt: string;
  checkoutAt: string;
  status: string;
  totalPrice: number;
  commission: number;
  commissionStatus: CommissionStatus;
}

export interface Order {
  id: string;
  ref: string;
  status: OrderStatus;
  isOpen?: boolean;
  bookingType: "hourly" | "overnight" | "dayuse";
  checkinAt: string;
  checkoutAt: string;
  numGuests: number;
  earlyCheckinHours?: number | null;
  lateCheckoutHours?: number | null;
  isSplit: boolean;
  segments: OrderSegment[];
  guest: { name: string; phone?: string | null };
  note?: string | null;
  pricing: OrderAmounts;
  original?: { checkinAt: string; checkoutAt: string; numGuests: number; segments: { roomId: string; checkinAt: string; checkoutAt: string }[]; guest: { name: string; phone?: string | null }; note?: string | null; guestTotal: number } | null;
  edited?: boolean;
  review?: { by: { id: number; name: string | null } | null; at: string | null } | null;
  decision?: { via: string | null; at: string; rejectLabel: string | null; rejectReason: string | null } | null;
  bookingIds: string[];
  bookings?: OrderBooking[];
  commissionSummary?: { provisional: number; earned: number; void: number; status: CommissionStatus | null };
  expiresAt: string;
  hold?: { holdIds: string[]; holdUntil: string | null; active: boolean } | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface OrderList {
  requests: Order[];
  nextCursor: string | null;
  counts: { pending: number; reviewing: number; open: number };
}

// ── tabs & labels ──────────────────────────────────────────────────────────────────────────────

export type OrderTab = "open" | "created" | "closed";

export const ORDER_TABS: { key: OrderTab; label: string; filter: string }[] = [
  { key: "open", label: "Đang chờ", filter: "open" },
  { key: "created", label: "Đã tạo đơn", filter: "approved" },
  // Core "closed" also holds approved rows: the page buckets them by status (they land in "Đã tạo đơn")
  { key: "closed", label: "Đã đóng", filter: "closed" },
];

export function orderTab(status: OrderStatus): OrderTab {
  if (status === "pending" || status === "reviewing") return "open";
  return status === "approved" ? "created" : "closed";
}

export const STATUS_BADGE: Record<OrderStatus, { label: string; tone: "warn" | "info" | "success" | "danger" | "muted" }> = {
  pending: { label: "Chờ duyệt", tone: "warn" },
  reviewing: { label: "Chủ đang xử lý", tone: "info" },
  approved: { label: "Đã tạo đơn", tone: "success" },
  rejected: { label: "Từ chối", tone: "danger" },
  cancelled: { label: "Đã huỷ", tone: "muted" },
  expired: { label: "Hết hạn", tone: "muted" },
};

/** Booking Core booking status → partner wording (unknown → as is). */
export function bookingStatusLabel(status: string): string {
  return ({ pending: "Chờ xác nhận", confirmed: "Đã xác nhận", cancelled: "Đã huỷ", no_show: "Khách không đến" } as Record<string, string>)[status] ?? status;
}

export const COMMISSION_LABEL: Record<CommissionStatus, string> = { provisional: "tạm tính", earned: "đủ điều kiện", void: "không tính" };

/** Commission line state: from the bookings once created, else "tạm tính" while open, "không tính" when closed. */
export function commissionState(o: Pick<Order, "status" | "commissionSummary" | "bookings">): CommissionStatus {
  const s = o.commissionSummary?.status;
  if (s) return s;
  if (o.bookings?.length) {
    if (o.bookings.some((b) => b.commissionStatus === "earned")) return "earned";
    if (o.bookings.every((b) => b.commissionStatus === "void")) return "void";
    return "provisional";
  }
  return o.status === "rejected" || o.status === "cancelled" || o.status === "expired" ? "void" : "provisional";
}

/** Commission amount to show: the bookings' sum when they exist, else the request's quote. */
export function commissionAmount(o: Pick<Order, "pricing" | "commissionSummary" | "bookings">): number {
  const cs = o.commissionSummary;
  if (cs && cs.provisional + cs.earned + cs.void > 0) return cs.status === "void" ? cs.void : cs.provisional + cs.earned;
  return o.pricing.commission;
}

const VN = 7 * 3_600_000;
const pad = (n: number) => String(n).padStart(2, "0");

/** "🔒 Giữ phòng tới HH:MM" (+ " dd/MM" when not today, VN time) / "Đã thả giữ phòng" / null (no hold). */
export function holdLine(hold: Order["hold"], nowMs: number = Date.now()): { active: boolean; text: string } | null {
  if (!hold) return null;
  if (!hold.active) return { active: false, text: "Đã thả giữ phòng" };
  const until = hold.holdUntil ? Date.parse(hold.holdUntil) : NaN;
  if (!Number.isFinite(until)) return { active: true, text: "🔒 Đang giữ phòng" };
  const sameDay = vnDate(until) === vnDate(nowMs);
  const d = new Date(until + VN);
  return { active: true, text: `🔒 Giữ phòng tới ${vnTime(until)}${sameDay ? "" : ` ${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}`}` };
}

/** Timeline steps for the detail panel (Đã gửi → Chủ đang xử lý → Đã tạo đơn / Từ chối / Hết hạn / Đã huỷ). */
export function orderTimeline(o: Order): { label: string; at: string | null; state: "done" | "current" | "todo" | "bad" }[] {
  const steps: { label: string; at: string | null; state: "done" | "current" | "todo" | "bad" }[] = [{ label: "Đã gửi yêu cầu", at: o.createdAt, state: "done" }];
  const reviewed = o.status !== "pending" || !!o.review?.at;
  if (o.status === "pending") steps.push({ label: "Chờ chủ nhà xử lý", at: null, state: "current" });
  else if (reviewed && (o.review?.at || o.status === "reviewing")) steps.push({ label: "Chủ nhà đang xử lý", at: o.review?.at ?? null, state: o.status === "reviewing" ? "current" : "done" });
  const at = o.decision?.at ?? null;
  switch (o.status) {
    case "pending":
    case "reviewing":
      steps.push({ label: "Tạo đơn", at: null, state: "todo" });
      break;
    case "approved":
      steps.push({ label: `Đã tạo đơn${o.bookingIds.length ? ` ${o.bookingIds.join(", ")}` : ""}`, at, state: "done" });
      break;
    case "rejected": {
      const why = [o.decision?.rejectLabel, o.decision?.rejectReason].filter((x) => !!x && x.trim()).join(" — ");
      steps.push({ label: `Từ chối${why ? `: ${why}` : ""}`, at, state: "bad" });
      break;
    }
    case "expired":
      steps.push({ label: "Hết hạn — chủ nhà chưa duyệt kịp", at: at ?? o.expiresAt, state: "bad" });
      break;
    case "cancelled":
      steps.push({ label: "Bạn đã huỷ yêu cầu", at: at ?? o.updatedAt, state: "bad" });
      break;
  }
  return steps;
}

/** What the owner changed vs what the partner sent (empty when not edited / the DTO has no `original`). */
export function ownerChanges(o: Order): string[] {
  const was = o.original;
  if (!o.edited || !was) return [];
  const out: string[] = [];
  const now = o.segments.map((s) => `${s.room.id}|${s.checkinAt}|${s.checkoutAt}`).join(",");
  const before = was.segments.map((s) => `${s.roomId}|${s.checkinAt}|${s.checkoutAt}`).join(",");
  if (now !== before) out.push("Phòng / giờ lưu trú");
  if (was.numGuests !== o.numGuests) out.push(`Số khách ${was.numGuests} → ${o.numGuests}`);
  if (was.guest.name !== o.guest.name || (was.guest.phone ?? null) !== (o.guest.phone ?? null)) out.push("Thông tin khách");
  if ((was.note ?? null) !== (o.note ?? null)) out.push("Ghi chú");
  if (was.guestTotal !== o.pricing.guestTotal) out.push(`Khách trả ${fmt(was.guestTotal)} → ${fmt(o.pricing.guestTotal)}`);
  return out;
}
const fmt = (n: number) => `${Math.round(n).toLocaleString("vi-VN").replace(/,/g, ".")}đ`;

/** Toast text when a known request moved to another status (null = nothing worth announcing). */
export function changeNotice(prev: OrderStatus | undefined, next: Order): string | null {
  if (!prev || prev === next.status) return null;
  switch (next.status) {
    case "approved":
      return `${next.ref} đã được duyệt${next.bookingIds.length ? ` — ${next.bookingIds.join(", ")}` : ""}`;
    case "reviewing":
      return `${next.ref}: chủ nhà đang xử lý`;
    case "rejected":
      return `${next.ref} bị từ chối${next.decision?.rejectLabel ? ` — ${next.decision.rejectLabel}` : ""}`;
    case "expired":
      return `${next.ref} đã hết hạn`;
    case "cancelled":
      return `${next.ref} đã huỷ`;
    default:
      return null;
  }
}

// ── polling ────────────────────────────────────────────────────────────────────────────────────

/** Adaptive poll delay: 20 s after a change, 40 s after 3 unchanged polls, 60 s after 6. */
export function pollDelayMs(unchanged: number): number {
  if (unchanged >= 6) return 60_000;
  if (unchanged >= 3) return 40_000;
  return 20_000;
}

// ── links back into the booking flow ───────────────────────────────────────────────────────────

/** A stay (request or session) → the /dat-phong search criteria it was made with. */
export function stayCriteria(s: { bookingType: string; shift?: string | null; checkinAt: string; checkoutAt: string; numGuests: number; earlyCheckinHours?: number | null; earlyHours?: number | null; lateCheckoutHours?: number | null; lateHours?: number | null }): SearchCriteria | null {
  const inMs = Date.parse(s.checkinAt);
  const outMs = Date.parse(s.checkoutAt);
  if (!Number.isFinite(inMs) || !Number.isFinite(outMs) || outMs <= inMs) return null;
  const guests = Math.min(4, Math.max(1, Math.round(s.numGuests) || 2));
  if (s.bookingType === "hourly") {
    return { kind: "hourly", date: vnDate(inMs), start: vnTime(inMs), hours: Math.min(12, Math.max(3, Math.round((outMs - inMs) / 3_600_000))), guests };
  }
  if (s.bookingType === "dayuse") return { kind: "dayuse", date: vnDate(inMs), out: vnDate(outMs), guests };
  if (s.bookingType !== "overnight") return null;
  // overnight: strip the add-on hours to get the base shift; a 00:00 start belongs to the previous night date
  const baseIn = inMs + Math.max(0, s.earlyCheckinHours ?? s.earlyHours ?? 0) * 3_600_000;
  const baseOut = outMs - Math.max(0, s.lateCheckoutHours ?? s.lateHours ?? 0) * 3_600_000;
  const inHour = Number(vnTime(baseIn).slice(0, 2));
  const night = inHour < 6 ? vnDate(baseIn - 24 * 3_600_000) : vnDate(baseIn);
  const shift = s.shift ?? `${inHour === 0 ? 24 : inHour}-${Number(vnTime(baseOut).slice(0, 2))}`;
  return { kind: "overnight", date: night, shift, guests };
}

/** "/dat-phong?loai=…" for the same search (plain "/dat-phong" when it cannot be rebuilt). */
export function searchHref(s: Parameters<typeof stayCriteria>[0] | null | undefined): string {
  const c = s ? stayCriteria(s) : null;
  return c ? `/dat-phong?${criteriaToQuery(c)}` : "/dat-phong";
}

export const ORDERS_PATH = "/doi-tac/don";
export const orderHref = (id?: string | null) => (id ? `${ORDERS_PATH}?id=${encodeURIComponent(id)}` : ORDERS_PATH);

/**
 * Safe post-login target: a same-origin path under /dat-phong or /doi-tac/don only (no scheme, no "//host",
 * no backslash / control characters). Anything else → the fallback.
 */
export function safeNext(next: unknown, fallback = "/dat-phong"): string {
  if (typeof next !== "string" || next.length > 512) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(next)) return fallback;
  let u: URL;
  try {
    u = new URL(next, "https://landing.invalid");
  } catch {
    return fallback;
  }
  if (u.origin !== "https://landing.invalid") return fallback;
  const okPath = u.pathname === "/dat-phong" || u.pathname.startsWith("/dat-phong/") || u.pathname === ORDERS_PATH;
  return okPath ? `${u.pathname}${u.search}${u.hash}` : fallback;
}

/** Cheap check of a request id before it goes into a URL path (mirrors Admin's REQUEST_ID_RE). */
export const ORDER_ID_RE = /^[A-Za-z0-9._:-]{3,80}$/;
