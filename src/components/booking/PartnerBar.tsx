"use client";
/**
 * PTN-L/PTN-O: slim bar on /dat-phong* while a partner is logged in — name · Đơn của tôi ↗ (new tab, on the landing,
 * badge = open requests) · Đăng xuất. The badge costs one Admin call, cached 60 s per tab in sessionStorage so
 * moving through the booking flow does not re-ask on every page.
 */
import { useEffect, useState } from "react";
import { api } from "@/lib/booking/client";
import { ORDERS_PATH, type OrderList } from "@/lib/booking/partnerOrders";

const BADGE_KEY = "ei.partnerOpenCount";
const BADGE_TTL_MS = 60_000;

function cachedCount(): number | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(BADGE_KEY) ?? "null") as { n: number; at: number } | null;
    return v && Date.now() - v.at < BADGE_TTL_MS ? v.n : null;
  } catch {
    return null;
  }
}

export default function PartnerBar({ name }: { name: string }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const c = cachedCount();
    if (c !== null) {
      queueMicrotask(() => {
        if (alive) setOpen(c);
      });
      return () => {
        alive = false;
      };
    }
    api<OrderList>("GET", `/api/doi-tac/requests?status=open`).then((r) => {
      if (!alive || !r.ok || !r.data) return;
      setOpen(r.data.counts.open);
      try {
        sessionStorage.setItem(BADGE_KEY, JSON.stringify({ n: r.data.counts.open, at: Date.now() }));
      } catch {
        /* private mode */
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const logout = async () => {
    setBusy(true);
    await api("POST", "/api/doi-tac/logout", {});
    try {
      localStorage.removeItem("ei.activeHold");
      sessionStorage.removeItem(BADGE_KEY);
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
          <a className="bk-link" href={ORDERS_PATH} target="_blank" rel="noopener">
            Đơn của tôi ↗
            {open ? (
              <span className="bk-count" aria-label={`${open} yêu cầu đang chờ`}>
                {open}
              </span>
            ) : null}
          </a>
          <button type="button" className="bk-link" onClick={logout} disabled={busy}>
            Đăng xuất
          </button>
        </span>
      </div>
    </div>
  );
}
