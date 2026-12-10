/**
 * PTN-P — partner view helpers (pure: shared by the /partner components and the Node tests). Every number comes
 * from Core / agent-core; the only local arithmetic is the commission PREVIEW while typing a requested price
 * (agent-core / Core compute the real one).
 */
import { timeOf, vnd } from "@/shared/booking-kit/format";
import type { PartnerBill, PriceRequestView, SearchRoom, SessionView } from "@/shared/booking-kit/types";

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

/**
 * The detailed bill: per segment (room, times, type, list price, its lines, promotion), surcharges, TOTAL, what the
 * partner pays now (= the total), the commission. An approved price shows the system total next to it.
 */
export function billRows(s: Pick<SessionView, "amountDue" | "paidAmount" | "remaining"> & { bill?: PartnerBill | null; commission?: { bps: number; amount: number; note: string } }): BillRow[] {
  const b = s.bill;
  const rows: BillRow[] = [];
  if (b) {
    for (const seg of b.segments) {
      rows.push({ label: seg.roomLabel, value: "", kind: "head", note: `${KIND[seg.bookingType] ?? seg.bookingType} · ${timeOf(seg.checkinAt)} ${shortDay(seg.checkinAt)} → ${timeOf(seg.checkoutAt)} ${shortDay(seg.checkoutAt)}` });
      const lines = seg.lines.length ? seg.lines : [{ code: "base", label: "Giá niêm yết", amount: seg.listPrice }];
      for (const l of lines) rows.push({ label: l.label, value: vnd(l.amount) });
      if (seg.promotion && seg.promotion.discount > 0) rows.push({ label: seg.promotion.name, value: `−${vnd(seg.promotion.discount)}`, kind: "discount", note: "Ưu đãi công khai đang áp dụng" });
    }
    for (const x of b.surcharges) rows.push({ label: x.label, value: vnd(x.amount), kind: "surcharge" });
    if (b.priceOverride) {
      rows.push({ label: "Giá hệ thống", value: vnd(b.priceOverride.systemTotal), kind: "muted" });
      rows.push({ label: "Giá chủ đã duyệt", value: vnd(b.priceOverride.price), kind: "discount" });
    }
  }
  rows.push({ label: "Tổng đơn (giá bán khách)", value: vnd(b?.total ?? s.amountDue), kind: "total" });
  if (s.paidAmount > 0) rows.push({ label: "Đã nhận", value: vnd(s.paidAmount) });
  const topUp = s.paidAmount > 0 && s.remaining > 0;
  rows.push({ label: topUp ? "Bạn chuyển thêm" : "Bạn thanh toán ngay", value: vnd(topUp ? s.remaining : s.amountDue), kind: "pay" });
  if (s.commission) rows.push({ label: `Hoa hồng bạn nhận (${bpsLabel(s.commission.bps)})`, value: vnd(s.commission.amount), kind: "commission", note: s.commission.note || DEFAULT_COMMISSION_NOTE });
  return rows;
}

/** The price-request banner (waiting / approved / rejected / expired). */
export function priceRequestText(pr: PriceRequestView): { title: string; detail: string; tone: "info" | "success" | "danger" | "muted" } {
  switch (pr.status) {
    case "pending":
      return { title: `Đang chờ chủ duyệt giá ${vnd(pr.proposedPrice)}`, detail: `Phòng được giữ tới ${timeOf(pr.expiresAt)}. Chưa có mã thanh toán cho tới khi chủ trả lời.`, tone: "info" };
    case "approved":
      return { title: `Chủ đã duyệt giá ${vnd(pr.proposedPrice)}`, detail: "Bill đã cập nhật giá cuối — bạn thanh toán để chốt phòng.", tone: "success" };
    case "rejected":
      return { title: "Chủ không duyệt giá đề xuất", detail: pr.reason?.trim() ? `Lý do: ${pr.reason.trim()}` : "Đơn đã huỷ và phòng đã được trả lại.", tone: "danger" };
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

/** "Tiếp tục thanh toán" only while the partner still has something to do. */
export const canContinue = (status: string) => status === "holding" || status === "awaiting_payment" || status === "underpaid" || status === "price_requested";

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
