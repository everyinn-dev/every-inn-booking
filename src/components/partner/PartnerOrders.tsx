"use client";
/**
 * PTN-P /partner/don "Đơn của tôi": tabs Đang xử lý / Đã xác nhận / Đã kết thúc from agent-core (keyset, 30 per page,
 * "Xem thêm"). Refresh only with the ⟳ button (no background polling). A row opens /partner/dat-phong/<token>.
 */
import { useCallback, useEffect, useState } from "react";
import { dayOf, stayLabel, timeOf, vnd } from "@/shared/booking-kit/format";
import type { PartnerSessionSummary } from "@/shared/booking-kit/types";
import { partnerChannel as ch } from "@/features/booking/channels/partner";
import { ORDER_TABS, orderAction, orderTone, type OrderBucket } from "@/lib/booking/partnerView";

interface Page {
  items: PartnerSessionSummary[];
  nextCursor: string | null;
}

export default function PartnerOrders() {
  const [tab, setTab] = useState<OrderBucket>("active");
  const [items, setItems] = useState<PartnerSessionSummary[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<string | null>(null);

  const load = useCallback(async (bucket: OrderBucket, after: string | null) => {
    setLoading(true);
    setError(null);
    const q = new URLSearchParams({ bucket, ...(after ? { cursor: after } : {}) });
    const r = await ch.api<Page>("GET", `${ch.apiBase}/orders?${q}`);
    setLoading(false);
    if (!r.ok || !r.data) return setError(r.error?.message ?? "Chưa tải được danh sách đơn.");
    setItems((prev) => (after ? [...prev, ...r.data!.items] : r.data!.items));
    setCursor(r.data.nextCursor);
    setLoadedAt(new Date().toISOString());
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(tab, null), 0);
    return () => clearTimeout(t);
  }, [tab, load]);

  return (
    <main className="bk-page">
      <div className="bk-wrap">
        <div className="bk-orders-head">
          <div>
            <h1 className="bk-title" style={{ marginTop: 0 }}>
              Đơn của tôi
            </h1>
            <p className="bk-sub">{loadedAt ? `Cập nhật lúc ${timeOf(loadedAt)} — bấm ⟳ để làm mới.` : "Đang tải…"}</p>
          </div>
          <div className="bk-orders-actions">
            <button type="button" className="bk-btn bk-btn-outline" onClick={() => void load(tab, null)} disabled={loading} aria-label="Làm mới danh sách">
              ⟳ Làm mới
            </button>
            <a className="bk-btn bk-btn-primary" href={ch.searchHref}>
              ＋ Đặt phòng
            </a>
          </div>
        </div>
        <div className="bk-seg bk-orders-tabs" role="tablist" aria-label="Trạng thái đơn">
          {ORDER_TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        {error ? <div className="bk-banner bk-banner-danger">{error}</div> : null}
        <div className="bk-orders" aria-live="polite">
          {items.map((o) => {
            const act = orderAction(o.status);
            return (
            <article key={o.token} className="bk-order">
              <div className="bk-between">
                <span className="bk-order-ref">{o.bookingId ?? o.room.label ?? o.ref}</span>
                <span className="bk-status" data-tone={orderTone(o.status)}>
                  {o.statusLabel}
                </span>
              </div>
              <div className="bk-order-line">
                <span>
                  {o.room.label ?? o.room.id}
                  {o.segments > 1 ? ` + ${o.segments - 1} chặng` : ""} · {stayLabel({ bookingType: o.bookingType, checkinAt: o.checkinAt, checkoutAt: o.checkoutAt })}
                </span>
                <span>{vnd(o.amountDue)}</span>
              </div>
              <div className="bk-order-meta">
                <span>
                  {timeOf(o.checkinAt)} {dayOf(o.checkinAt)} → {timeOf(o.checkoutAt)} {dayOf(o.checkoutAt)}
                </span>
                <span>{o.guestName ? `Khách: ${o.guestName}` : "Chưa nhập khách"}</span>
              </div>
              <div className="bk-row" style={{ marginTop: 4 }}>
                <a className={`bk-btn ${act.primary ? "bk-btn-primary" : "bk-btn-outline"}`} style={{ minHeight: 40, flex: 1 }} href={ch.sessionHref(o.token)}>
                  {act.label}
                </a>
              </div>
            </article>
            );
          })}
          {!loading && !items.length && !error ? <div className="bk-empty">Chưa có đơn nào ở mục này.</div> : null}
          {loading ? <div className="bk-skeleton" aria-hidden /> : null}
        </div>
        {cursor && !loading ? (
          <button type="button" className="bk-btn bk-btn-ghost bk-btn-block" style={{ marginTop: 12 }} onClick={() => void load(tab, cursor)}>
            Xem thêm
          </button>
        ) : null}
      </div>
    </main>
  );
}
