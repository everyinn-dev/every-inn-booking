/**
 * PTN-P — partner view helpers (pure: shared by the /partner components and the Node tests). Every number comes
 * from Core / agent-core; the only local arithmetic is the commission PREVIEW while typing a requested price
 * (agent-core / Core compute the real one).
 */
import { dayOf, timeOf, vnd } from "@/shared/booking-kit/format";
import type { PartnerBill, PartnerBillLine, PriceRequestView, SearchRoom, SessionView } from "@/shared/booking-kit/types";

export interface PartnerPricing {
  listPrice: number;
  promotionDiscount: number;
  guestTotal: number;
  commission: number;
  commissionBps: number;
}

export type PartnerSearchRoom = SearchRoom & { price: (NonNullable<SearchRoom["price"]> & { partnerPricing?: PartnerPricing | null }) | null };

/** "10%" from basis points (1000 → "10%", 750 → "7,5%"). */
export function bpsLabel(bps: number): string {
  const pct = Math.round(bps) / 100;
  return `${Number.isInteger(pct) ? pct : pct.toFixed(1).replace(".", ",")}%`;
}

/** "Hoa hồng của bạn: 62.900đ" */
export function commissionText(p: PartnerPricing | null | undefined): string | null {
  return p ? `Hoa hồng của bạn: ${vnd(p.commission)}` : null;
}

/** Preview only (same rule as agent-core: bps of the price, rounded to 1 000đ). */
export const previewCommission = (price: number, bps: number) => (price > 0 ? Math.round((price * bps) / 10_000 / 1000) * 1000 : 0);

export const DEFAULT_COMMISSION_NOTE = "Hoa hồng hoàn sau khi khách trả phòng, xem mục Thu nhập; đơn huỷ / no-show không tính.";

export interface BillRow {
  label: string;
  value: string;
  kind?: "head" | "discount" | "surcharge" | "total" | "pay" | "commission" | "muted";
  note?: string;
}

const KIND: Record<string, string> = { hourly: "Theo giờ", overnight: "Qua đêm", dayuse: "Theo ngày" };

function shortDay(iso: string) {
  const d = new Date(Date.parse(iso) + 7 * 3_600_000);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Money statuses where the partner could still be asked to pay (agent-core `can.claimPaid` covers these). */
const PAY_STATUSES = new Set(["awaiting_payment", "payment_claimed", "underpaid"]);

/**
 * The money is in, only the owner's confirm is left: paid ≥ due, or — where the session view says so — agent-core's
 * `can.claimPaid` is false on a pay status after money arrived (agent-core sets it false exactly when paid ≥ due).
 */
export function paidInFull(s: Pick<SessionView, "amountDue" | "paidAmount"> & { status?: string; can?: { claimPaid: boolean } }): boolean {
  if (s.paidAmount <= 0) return false;
  if (s.amountDue > 0 && s.paidAmount >= s.amountDue) return true;
  return !!s.status && PAY_STATUSES.has(s.status) && s.can?.claimPaid === false && s.status !== "underpaid";
}

/** Waiting for the owner's confirm after the full amount arrived (no pay button / QR / transfer code any more). */
export const awaitingConfirmAfterPaid = (s: Pick<SessionView, "amountDue" | "paidAmount" | "status" | "can">) => PAY_STATUSES.has(s.status) && paidInFull(s);

/**
 * PTN-P one screen per session state, so every button has one destination:
 *   holding                              → "form"  (guest + bill: Thanh toán | Request giá khác | Bỏ phòng)
 *   awaiting_payment + editing/asking    → "form"  (back from paying, or the price form is open)
 *   awaiting_payment / underpaid         → "pay"   (QR + "Tôi đã chuyển khoản" + "← Sửa thông tin khách / bill")
 *   price_requested                      → "price_waiting" (manager ✅/❌ on Telegram, only "Huỷ")
 *   payment_claimed / confirming / late  → "waiting";  confirmed → "done";  price rejected / expired → "price_ended"
 * Paid in full beats everything ("paid_waiting": no QR / form any more).
 */
export type PartnerScreen = "paid_waiting" | "form" | "pay" | "price_waiting" | "waiting" | "done" | "price_ended" | "ended";
export function partnerScreen(s: Pick<SessionView, "status" | "amountDue" | "paidAmount" | "can" | "priceRequest">, ui: { editing: boolean; asking: boolean }): PartnerScreen {
  if (awaitingConfirmAfterPaid(s)) return "paid_waiting";
  if (s.status === "holding") return "form";
  if (s.status === "awaiting_payment" && s.can.editGuest && (ui.editing || ui.asking)) return "form";
  if (s.status === "awaiting_payment" || s.status === "underpaid") return "pay";
  if (s.status === "price_requested") return "price_waiting";
  if (s.status === "payment_claimed" || s.status === "confirming" || s.status === "late_payment") return "waiting";
  if (s.status === "confirmed") return "done";
  const pr = s.priceRequest;
  if (pr && (pr.status === "rejected" || pr.status === "expired")) return "price_ended";
  return "ended";
}

/**
 * Keep the "editing / price form open" flags across a status change? Only for the partner's own save
 * (holding → awaiting_payment, or a guest edit that stays awaiting_payment). Anything else — the request was sent,
 * the owner answered (price_requested → awaiting_payment at the new price), money arrived, the hold ended — starts
 * from that state's own screen.
 */
/** sessionStorage key of the "chủ không duyệt giá" popup for the latest rejected request (null when none to show). */
export function rejectedPopupKey(token: string, s: Pick<SessionView, "status" | "priceRequest"> | null): string | null {
  const pr = s?.priceRequest;
  return s && s.status === "awaiting_payment" && pr?.status === "rejected" ? `bk-pr-rejected:${token.slice(0, 12)}:${pr.expiresAt}` : null;
}

export const keepPartnerUi = (prev: string | undefined, next: string | undefined) => prev !== "price_requested" && (next === "holding" || next === "awaiting_payment");

/** "Home đã nhận đủ 10.000đ — đang chờ xác nhận đơn" */
export const paidFullText = (paid: number) => `Home đã nhận đủ ${vnd(paid)} — đang chờ xác nhận đơn`;

/** A Core bill line that IS the segment's promotion (shown once, as the styled discount row). */
function isPromotionLine(l: PartnerBillLine, promo: { name: string; discount: number }): boolean {
  if (l.code === "promotion") return true;
  if (l.amount >= 0) return false;
  return l.label.trim() === promo.name.trim() || Math.abs(l.amount) === promo.discount;
}

/**
 * The detailed bill: per segment (room, times, type, list price, its lines, promotion), surcharges, TOTAL, what the
 * partner pays now (= the total), the commission. An approved price shows the system total next to it.
 * Core's lines already carry the promotion as a negative line: it is shown once, as the styled discount row.
 * Paid in full (waiting for the owner's confirm) → "Home đã nhận đủ …" instead of "Bạn thanh toán ngay".
 */
export function billRows(
  s: Pick<SessionView, "amountDue" | "paidAmount" | "remaining"> & { status?: string; can?: { claimPaid: boolean }; bill?: PartnerBill | null; commission?: { bps: number; amount: number; note: string } },
): BillRow[] {
  const b = s.bill;
  const rows: BillRow[] = [];
  if (b) {
    for (const seg of b.segments) {
      rows.push({ label: seg.roomLabel, value: "", kind: "head", note: `${KIND[seg.bookingType] ?? seg.bookingType} · ${timeOf(seg.checkinAt)} ${shortDay(seg.checkinAt)} → ${timeOf(seg.checkoutAt)} ${shortDay(seg.checkoutAt)}` });
      const promo = seg.promotion && seg.promotion.discount > 0 ? seg.promotion : null;
      const own = promo ? seg.lines.filter((l) => !isPromotionLine(l, promo)) : seg.lines;
      const lines = own.length ? own : [{ code: "base", label: "Giá niêm yết", amount: seg.listPrice }];
      for (const l of lines) rows.push({ label: l.label, value: vnd(l.amount) });
      if (promo) rows.push({ label: promo.name, value: `−${vnd(promo.discount)}`, kind: "discount", note: "Ưu đãi công khai đang áp dụng" });
    }
    for (const x of b.surcharges) rows.push({ label: x.label, value: vnd(x.amount), kind: "surcharge" });
    if (b.priceOverride) {
      rows.push({ label: "Giá hệ thống", value: vnd(b.priceOverride.systemTotal), kind: "muted" });
      rows.push({ label: "Giá chủ đã duyệt", value: vnd(b.priceOverride.price), kind: "discount" });
    }
  }
  rows.push({ label: "Tổng đơn (giá bán khách)", value: vnd(b?.total ?? s.amountDue), kind: "total" });
  if (s.status === "confirmed" && paidInFull(s)) {
    rows.push({ label: "Đã thanh toán", value: vnd(s.paidAmount), kind: "pay" });
  } else if (paidInFull(s)) {
    rows.push({ label: "Home đã nhận đủ", value: vnd(s.paidAmount), kind: "pay", note: "Đang chờ xác nhận đơn — bạn không cần chuyển thêm." });
  } else {
    if (s.paidAmount > 0) rows.push({ label: "Đã nhận", value: vnd(s.paidAmount) });
    const topUp = s.paidAmount > 0 && s.remaining > 0;
    rows.push({ label: topUp ? "Bạn chuyển thêm" : "Bạn thanh toán ngay", value: vnd(topUp ? s.remaining : s.amountDue), kind: "pay" });
  }
  if (s.commission) rows.push({ label: `Hoa hồng bạn nhận (${bpsLabel(s.commission.bps)})`, value: vnd(s.commission.amount), kind: "commission", note: s.commission.note || DEFAULT_COMMISSION_NOTE });
  return rows;
}

// ── price watch (prices follow the owner's promotions) ────────────────────────────────────────

/** "Giá vừa cập nhật: 520.000đ → 480.000đ" on the selected room after a silent refresh, else null. */
export function priceUpdatedText(before: number | null | undefined, now: number | null | undefined): string | null {
  if (!before || !now || before === now) return null;
  return `Giá vừa cập nhật: ${vnd(before)} → ${vnd(now)}`;
}

/** After the hold: the price the partner saw on the search page vs the held total (Core), else null. */
export function heldPriceText(seen: number | null | undefined, held: number | null | undefined): string | null {
  if (!seen || !held || seen === held) return null;
  return `Giá đã cập nhật theo ưu đãi hiện tại: ${vnd(seen)} → ${vnd(held)}`;
}

/** `?gia=` on the checkout URL (the total displayed when the partner pressed "Giữ phòng"). */
export function parseSeenPrice(v: string | string[] | null | undefined): number | null {
  const raw = Array.isArray(v) ? v[0] : v;
  if (!raw || !/^\d{1,10}$/.test(raw)) return null;
  const n = Number(raw);
  return n > 0 ? n : null;
}

// ── "Request giá khác" input ───────────────────────────────────────────────────────────────────

/** An example (90 % of the system total, rounded down to 1 000đ), else a plain instruction. Any price may be asked. */
export function priceRequestPlaceholder(total: number): string {
  const ex = Math.floor((total * 0.9) / 1000) * 1000;
  return ex > 0 ? `Vd ${vnd(ex).replace(/đ$/, "")}` : "Nhập giá đề xuất";
}

/** Inline error for a typed price (null while empty or valid). Owner 14/12: no min / max, only > 0. */
export function priceRequestError(price: number, _total: number, typed: boolean): string | null {
  if (!typed) return null;
  if (price <= 0) return "Giá phải lớn hơn 0đ";
  return null;
}

// ── partner bar ──────────────────────────────────────────────────────────────────────────────

const VN = 7 * 3_600_000;
const vnDay = (ms: number) => Math.floor((ms + VN) / 86_400_000);

/** "11:01" today, "11:01 ngày mai", else "11:01 T6, 11/12" (business time UTC+7). */
export function sessionEndsLabel(iso: string, now: number = Date.now()): string {
  const at = Date.parse(iso);
  const d = vnDay(at) - vnDay(now);
  if (d === 0) return timeOf(iso);
  if (d === 1) return `${timeOf(iso)} ngày mai`;
  return `${timeOf(iso)} ${dayOf(iso)}`;
}

/** The price-request banner (waiting / approved / rejected / expired). */
export function priceRequestText(pr: PriceRequestView): { title: string; detail: string; tone: "info" | "success" | "danger" | "muted" } {
  switch (pr.status) {
    case "pending":
      return { title: `Đang chờ chủ duyệt giá ${vnd(pr.proposedPrice)}`, detail: `Phòng được giữ tới ${timeOf(pr.expiresAt)}. Chưa có mã thanh toán cho tới khi chủ trả lời.`, tone: "info" };
    case "approved":
      return { title: `Chủ đã duyệt giá ${vnd(pr.proposedPrice)}`, detail: "Bill đã cập nhật giá cuối — bạn thanh toán để chốt phòng.", tone: "success" };
    case "rejected":
      return { title: `Chủ không duyệt giá ${vnd(pr.proposedPrice)}`, detail: pr.reason?.trim() ? `Lý do: ${pr.reason.trim()}` : "Chủ chưa ghi lý do.", tone: "danger" };
    case "expired":
      return { title: "Chủ chưa phản hồi kịp", detail: "Hết 20 phút chờ duyệt nên phòng đã được trả lại.", tone: "muted" };
    case "cancelled":
      return { title: "Request giá đã đóng", detail: pr.reason?.trim() || "Đơn đã huỷ.", tone: "muted" };
  }
}

/** Absolute check-in link from agent-core's `/nhan-phong/<key>` path (null for anything else). */
export function absoluteCheckinLink(origin: string, path: string | null | undefined): string | null {
  if (!path || !/^\/nhan-phong\/[A-Za-z0-9_-]{22}$/.test(path)) return null;
  return `${origin.replace(/\/$/, "")}${path}`;
}

// ── "Đơn của tôi" ─────────────────────────────────────────────────────────────────────────────

export type OrderBucket = "active" | "confirmed" | "ended";
export const ORDER_TABS: { id: OrderBucket; label: string }[] = [
  { id: "active", label: "Đang xử lý" },
  { id: "confirmed", label: "Đã xác nhận" },
  { id: "ended", label: "Đã kết thúc" },
];

export function orderTone(status: string): "warn" | "info" | "success" | "danger" | "muted" {
  if (status === "confirmed") return "success";
  if (status === "price_requested" || status === "payment_claimed" || status === "confirming") return "info";
  if (status === "holding" || status === "awaiting_payment" || status === "underpaid" || status === "late_payment") return "warn";
  if (status === "conflict") return "danger";
  return "muted";
}

/** "Tiếp tục thanh toán" only while the partner still has something to pay / fill in. */
export const canContinue = (status: string) => status === "holding" || status === "awaiting_payment" || status === "underpaid";

/** The row button on "Đơn của tôi". */
export function orderAction(status: string): { label: string; primary: boolean } {
  if (canContinue(status)) return { label: "Tiếp tục thanh toán", primary: true };
  if (status === "price_requested") return { label: "Xem đơn", primary: false };
  return { label: "Xem chi tiết", primary: false };
}

// ── split stay (Core SPL-1, partner pricing per plan) ──────────────────────────────────────────

export interface SplitStayPlan {
  rank: number;
  kind: "same_class" | "mixed_class";
  moves: number;
  classChanges: number;
  segments: { index: number; room: { id: string; roomNumber: string; name: string; roomClass: string }; checkinAt: string; checkoutAt: string; nights: number; price: { subtotal: number }; partnerPricing?: PartnerPricing }[];
  totals: { nights: number; subtotal: number; partnerPricing?: PartnerPricing };
}

export interface SplitStayResult {
  propertyId: string;
  checkinAt: string;
  checkoutAt: string;
  mode: "plan" | "validate";
  continuousAvailable?: number;
  plans: SplitStayPlan[];
}

/** The split hint shows when fewer than 3 rooms are free for the whole stay. */
export const showSplitHint = (r: { continuousAvailable?: number } | null | undefined) => !!r && typeof r.continuousAvailable === "number" && r.continuousAvailable < 3;

export const planKindLabel = (p: SplitStayPlan) => (p.kind === "same_class" ? "Cùng hạng phòng" : "Đổi hạng phòng");

/** Body segments for POST /api/partner/sessions from a chosen plan. */
export const planSegments = (p: SplitStayPlan) => p.segments.map((s) => ({ roomId: s.room.id, checkinAt: s.checkinAt, checkoutAt: s.checkoutAt }));
