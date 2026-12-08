"use client";
/** PTN-L: slim bar on /dat-phong* while a partner is logged in — name · Yêu cầu của tôi ↗ · Đăng xuất. */
import { useState } from "react";
import { api } from "@/lib/booking/client";

export default function PartnerBar({ name, requestsUrl }: { name: string; requestsUrl: string | null }) {
  const [busy, setBusy] = useState(false);
  const logout = async () => {
    setBusy(true);
    await api("POST", "/api/doi-tac/logout", {});
    try {
      localStorage.removeItem("ei.activeHold");
    } catch {
      /* private mode */
    }
    window.location.href = "/doi-tac";
  };
  return (
    <div className="bk-partner-bar" role="region" aria-label="Tài khoản đối tác">
      <div className="bk-partner-bar-inner">
        <span>
          Đối tác: <b>{name}</b>
        </span>
        <span className="bk-partner-bar-links">
          {requestsUrl ? (
            <a className="bk-link" href={requestsUrl} target="_blank" rel="noopener noreferrer">
              Yêu cầu của tôi ↗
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
