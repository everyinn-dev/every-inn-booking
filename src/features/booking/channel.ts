/**
 * PTN-P — booking channels (strategy). The shared booking UI (SearchPage, RoomResultCard, CheckoutPage's payment /
 * waiting / ended parts) asks its channel for URLs, the hold step and the copy instead of branching on "is partner".
 *  - guest:   /dat-phong + /api/guest/*   — exactly the pre-PTN-L behaviour (phone step before the hold).
 *  - partner: /partner/dat-phong + /api/partner/* — no phone step, commission lines, split stay, 401 → /partner login.
 * Pages pass the channel id (a string survives the server → client boundary), components call channelOf(id).
 */
import type { ApiResult } from "@/lib/booking/client";
import { guestChannel } from "./channels/guest";
import { partnerChannel } from "./channels/partner";

export type ChannelId = "guest" | "partner";

export interface BookingChannel {
  id: ChannelId;
  /** BFF prefix: `${apiBase}/storefront`, `/availability`, `/pulse`, `/sessions`, `/sessions/<token>/…` */
  apiBase: string;
  /** the search page */
  searchHref: string;
  sessionHref: (token: string) => string;
  /** "phone": the PhoneHoldModal asks the guest's phone first; "direct": hold at once (the partner is the actor) */
  holdStep: "phone" | "direct";
  /** one live hold per browser banner ("Bạn đang giữ …") — guests only */
  tracksActiveHold: boolean;
  /** commission line on room cards + split-stay plans */
  showCommission: boolean;
  splitStay: boolean;
  /**
   * PTN-P: prices follow the owner's promotions (no pulse for those) — the search page re-checks silently every 60 s
   * while visible + when the tab comes back, flags a changed price on the selected room and passes the shown total
   * to the checkout (`?gia=`). Off for guests (their flow stays as is).
   */
  priceWatch: boolean;
  /** JSON call to the BFF; the partner channel sends a 401 back to the login page */
  api: <T>(method: string, url: string, body?: unknown, headers?: Record<string, string>) => Promise<ApiResult<T>>;
  copy: {
    searchSubtitle: string;
    holdButton: string;
    timerHolding: string;
    findOther: string;
  };
}

export function channelOf(id: ChannelId | undefined): BookingChannel {
  return id === "partner" ? partnerChannel : guestChannel;
}
