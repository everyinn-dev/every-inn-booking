/**
 * PTN-P partner channel — /partner/* only. Any 401 from /api/partner/* (24 h login over, logged out elsewhere,
 * account locked) sends the browser to /partner?next=<here>&expired=1.
 */
import { api, type ApiResult } from "@/lib/booking/client";
import type { BookingChannel } from "../channel";

export function partnerLoginHref(next?: string, expired = true): string {
  const q = new URLSearchParams();
  if (next && next.startsWith("/partner/")) q.set("next", next);
  if (expired) q.set("expired", "1");
  const s = q.toString();
  return `/partner${s ? `?${s}` : ""}`;
}

/** Leave for the login page (keeps where the partner was). */
export function goToPartnerLogin(expired = true): void {
  if (typeof window === "undefined") return;
  window.location.assign(partnerLoginHref(`${window.location.pathname}${window.location.search}`, expired));
}

async function partnerApi<T>(method: string, url: string, body?: unknown, headers?: Record<string, string>): Promise<ApiResult<T>> {
  const r = await api<T>(method, url, body, headers);
  if (r.status === 401) goToPartnerLogin();
  return r;
}

export const partnerChannel: BookingChannel = {
  id: "partner",
  apiBase: "/api/partner",
  searchHref: "/partner/dat-phong",
  sessionHref: (token) => `/partner/dat-phong/${token}`,
  holdStep: "direct",
  tracksActiveHold: false,
  showCommission: true,
  splitStay: true,
  priceWatch: true,
  api: partnerApi,
  copy: {
    searchSubtitle: "Đặt phòng cho khách của bạn · giá web, hoa hồng hiện trên từng phòng",
    holdButton: "Giữ phòng 10 phút",
    timerHolding: "Đang giữ phòng cho khách của bạn",
    findOther: "Tìm phòng khác",
  },
};

/** Idempotency-Key for one partner action (kept by the caller and reused on retry). */
export const newActionKey = () => `ptn-${(crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9]/g, "").slice(0, 32)}`;
