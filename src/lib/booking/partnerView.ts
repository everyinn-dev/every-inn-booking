/**
 * PTN-L — partner view of the booking flow (pure, shared by the components and the tests).
 * LOCAL WIDENING of booking-kit's SessionView / SearchRoom (the synced copies in src/shared/booking-kit must not be
 * edited here): the docs repo will add `request_submitted` + the partner fields to booking-kit/types.ts and resync —
 * then these extensions can be dropped.
 */
import { timeOf, vnd } from "@/shared/booking-kit/format";
import type { SearchRoom, SessionStatus, SessionView } from "@/shared/booking-kit/types";

export interface PartnerPricing {
  listPrice: number;
  promotionDiscount: number;
  serviceFee?: number;
  serviceFeeBps?: number;
  guestTotal: number;
  commission: number;
  commissionBps: number;
}

export type PartnerRequestStatus = "pending" | "reviewing" | "approved" | "rejected" | "cancelled" | "expired";

export interface PartnerRequest {
  id: string;
  ref: string;
  status: PartnerRequestStatus;
  holdUntil: string | null;
  holdActive: boolean;
  rejectReason: string | null;
  bookingCodes: string[];
  version: number;
}

export interface SessionSegment {
  roomId: string;
  roomName: string;
  checkinAt: string;
  checkoutAt: string;
  price: number;
}

/** TODO(booking-kit): `request_submitted` is added by the docs repo; widened locally until the resync. */
export type AnySessionStatus = SessionStatus | "request_submitted";

export type PartnerSessionView = Omit<SessionView, "status"> & {
  status: AnySessionStatus;
  audience?: "guest" | "partner";
  partner?: { name: string } | null;
  partnerPricing?: PartnerPricing | null;
  segments?: SessionSegment[] | null;
  request?: PartnerRequest | null;
  journeyId?: string | null;
};

export type PartnerSearchRoom = SearchRoom & { price: (NonNullable<SearchRoom["price"]> & { partnerPricing?: PartnerPricing | null }) | null };

export const isPartnerSession = (s: { audience?: string } | null | undefined) => s?.audience === "partner";

/** "10%" from basis points (1000 → "10%", 750 → "7,5%"). */
export function bpsLabel(bps: number): string {
  const pct = Math.round(bps) / 100;
  return `${Number.isInteger(pct) ? pct : pct.toFixed(1).replace(".", ",")}%`;
}

/** "Hoa hồng của bạn: 62.900đ" */
export function commissionText(p: PartnerPricing | null | undefined): string | null {
  return p ? `Hoa hồng của bạn: ${vnd(p.commission)}` : null;
}

/** The amounts box lines (Giá web / promotion / Tổng khách trả / Hoa hồng). */
export function partnerAmountLines(p: PartnerPricing): { label: string; value: string; kind?: "discount" | "total" | "commission" }[] {
  const lines: { label: string; value: string; kind?: "discount" | "total" | "commission" }[] = [{ label: "Giá web", value: vnd(p.listPrice) }];
  if (p.promotionDiscount > 0) lines.push({ label: "Ưu đãi đang áp dụng", value: `−${vnd(p.promotionDiscount)}`, kind: "discount" });
  if ((p.serviceFee ?? 0) > 0) lines.push({ label: "Phí dịch vụ", value: vnd(p.serviceFee ?? 0) });
  lines.push({ label: "Tổng khách trả", value: vnd(p.guestTotal), kind: "total" });
  lines.push({ label: `Hoa hồng của bạn (${bpsLabel(p.commissionBps)})`, value: vnd(p.commission), kind: "commission" });
  return lines;
}

export const REQUEST_OPEN: PartnerRequestStatus[] = ["pending", "reviewing"];

/** Headline + detail of the request status view. */
export function requestStatusText(r: PartnerRequest): { title: string; detail: string; tone: "info" | "success" | "danger" | "muted" } {
  switch (r.status) {
    case "pending":
    case "reviewing":
      return {
        title: r.status === "reviewing" ? "Chủ nhà đang xem yêu cầu" : "Đã gửi — chờ chủ nhà duyệt",
        detail: r.holdActive && r.holdUntil ? `Đang giữ phòng tới ${timeOf(r.holdUntil)}` : "Đã thả giữ phòng — chủ nhà vẫn có thể duyệt nếu còn phòng",
        tone: "info",
      };
    case "approved":
      return { title: `✅ Đã tạo đơn ${r.bookingCodes.join(", ")}`.trim(), detail: "Khách thanh toán trực tiếp cho khách sạn.", tone: "success" };
    case "rejected":
      return { title: `❌ Từ chối: ${r.rejectReason?.trim() || "chủ nhà không nhận yêu cầu này"}`, detail: "Bạn có thể đặt lại phòng hoặc giờ khác.", tone: "danger" };
    case "expired":
      return { title: "Yêu cầu đã hết hạn", detail: "Chủ nhà chưa duyệt kịp. Bạn đặt lại nhé.", tone: "muted" };
    case "cancelled":
      return { title: "Bạn đã huỷ yêu cầu", detail: "Phòng đã được trả lại.", tone: "muted" };
  }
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

/** Body segments for POST /api/guest/sessions from a chosen plan. */
export const planSegments = (p: SplitStayPlan) => p.segments.map((s) => ({ roomId: s.room.id, checkinAt: s.checkinAt, checkoutAt: s.checkoutAt }));
