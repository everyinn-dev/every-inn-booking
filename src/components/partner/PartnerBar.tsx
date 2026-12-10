"use client";
/**
 * PTN-P bar on /partner/* only: name · "Phiên hết lúc HH:MM [ngày mai | T6, 11/12]" (UTC+7) · Đơn của tôi ↗ · Thu nhập ↗ · Đăng xuất.
 * At the absolute end of the 24 h login the page goes to /partner?expired=1 (no polling: one timer).
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/booking/client";
import { partnerLoginHref } from "@/features/booking/channels/partner";
import { sessionEndsLabel } from "@/lib/booking/partnerView";

export default function PartnerBar({ name, sessionExpiresAt, incomeUrl, ordersLink = true }: { name: string; sessionExpiresAt: string | null; incomeUrl: string | null; ordersLink?: boolean }) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sessionExpiresAt) return;
    const ms = Date.parse(sessionExpiresAt) - Date.now();
    const go = () => window.location.assign(partnerLoginHref(`${window.location.pathname}${window.location.search}`));
    if (ms <= 0) {
      go();
      return;
    }
    const t = setTimeout(go, Math.min(ms, 2_147_000_000));
    return () => clearTimeout(t);
  }, [sessionExpiresAt]);

  const logout = async () => {
    setBusy(true);
    await api("POST", "/api/partner/logout", {});
    window.location.assign("/partner");
  };

  return (
    <div className="bk-partner-bar" role="region" aria-label="Tài khoản đối tác">
      <div className="bk-partner-bar-inner">
        <span>
          Đối tác: <b>{name}</b>
          {sessionExpiresAt ? <span className="bk-muted" suppressHydrationWarning> · Phiên hết lúc {sessionEndsLabel(sessionExpiresAt)}</span> : null}
        </span>
        <span className="bk-partner-bar-links">
          {ordersLink ? (
            <a className="bk-link" href="/partner/don" target="_blank" rel="noopener">
              Đơn của tôi ↗
            </a>
          ) : (
            <Link className="bk-link" href="/partner/dat-phong">
              Đặt phòng
            </Link>
          )}
          {incomeUrl ? (
            <a className="bk-link" href={incomeUrl} target="_blank" rel="noopener noreferrer">
              Thu nhập ↗
            </a>
          ) : null}
          <button type="button" className="bk-link" onClick={logout} disabled={busy}>
            Đăng xuất
          </button>
        </span>
      </div>
    </div>
  );
}
