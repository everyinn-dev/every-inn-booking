/** PTN-P guest channel — the pre-PTN-L web flow, unchanged (texts and URLs are the originals). */
import { api } from "@/lib/booking/client";
import type { BookingChannel } from "../channel";

export const guestChannel: BookingChannel = {
  id: "guest",
  apiBase: "/api/guest",
  searchHref: "/dat-phong",
  sessionHref: (token) => `/dat-phong/${token}`,
  holdStep: "phone",
  tracksActiveHold: true,
  showCommission: false,
  splitStay: false,
  priceWatch: false,
  api,
  copy: {
    searchSubtitle: "Tự nhận phòng 24/7 · Xác nhận ngay khi Home nhận chuyển khoản",
    holdButton: "Giữ phòng 10 phút",
    timerHolding: "Đang giữ phòng cho bạn",
    findOther: "Tìm phòng khác",
  },
};
