"use client";
/**
 * PTN-L/PTN-P split stay for partners ("Ghép phòng", Theo ngày ≥ 2 nights) — the landing port of Admin's SplitStayPanel:
 * ≤ 3 Core plans (segments, nights, totals, Khách trả / Hoa hồng); choosing one holds every segment in one partner
 * session. Core is authoritative for every number shown here.
 */
import { useEffect, useState } from "react";
import { dayOf, timeOf, vnd } from "@/shared/booking-kit/format";
import type { SearchCriteria } from "@/shared/booking-kit/stay";
import type { Storefront } from "@/shared/booking-kit/types";
import { partnerChannel } from "@/features/booking/channels/partner";
import { planKindLabel, planSegments, showSplitHint, type SplitStayResult } from "@/lib/booking/partnerView";

export default function SplitStayPlans(props: {
  criteria: SearchCriteria;
  storefront: Storefront | null;
  /** rooms free for the whole stay in the normal search */
  freeRooms: number;
  onHold: (segments: ReturnType<typeof planSegments>) => Promise<string | null>;
}) {
  const { criteria: c } = props;
  const properties = props.storefront?.properties ?? [];
  const [on, setOn] = useState(false);
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? "prop-01");
  const [answer, setAnswer] = useState<{ key: string; result: SplitStayResult | null; error: string | null } | null>(null);
  const [holding, setHolding] = useState<number | null>(null);
  const [holdError, setHoldError] = useState<string | null>(null);
  const key = on ? JSON.stringify({ date: c.date, out: c.out, guests: c.guests, propertyId }) : "";

  useEffect(() => {
    if (!key) return;
    let alive = true;
    void partnerChannel.api<SplitStayResult>("POST", `${partnerChannel.apiBase}/split-stay`, JSON.parse(key)).then((r) => {
      if (alive) setAnswer({ key, result: r.ok ? (r.data ?? null) : null, error: r.ok ? null : (r.error?.message ?? "Không tìm được phương án ghép phòng.") });
    });
    return () => {
      alive = false;
    };
  }, [key]);

  const current = answer && answer.key === key ? answer : null;
  const loading = on && !current;
  const result = current?.result ?? null;

  const pick = async (rank: number) => {
    const plan = result?.plans.find((p) => p.rank === rank);
    if (!plan || holding !== null) return;
    setHolding(rank);
    setHoldError(null);
    const err = await props.onHold(planSegments(plan));
    setHolding(null);
    if (err) setHoldError(err);
  };

  return (
    <div className="bk-card" style={{ marginBottom: 12 }}>
      {!on && props.freeRooms < 3 ? (
        <div className="bk-banner bk-banner-warn" style={{ marginBottom: 8 }}>
          {props.freeRooms === 0 ? "Không còn phòng nào trống suốt kỳ nghỉ" : `Chỉ còn ${props.freeRooms} phòng trống suốt kỳ nghỉ`} — bạn có thể ghép phòng.
        </div>
      ) : null}
      <label className="bk-check">
        <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />
        Ghép phòng (đổi phòng giữa kỳ nghỉ khi không còn 1 phòng trống suốt)
      </label>
      {on && properties.length > 1 ? (
        <label className="bk-field" style={{ marginTop: 4 }}>
          <span className="bk-field-label">Chi nhánh</span>
          <select className="bk-select" value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {on ? (
        <div aria-live="polite">
          {loading ? <p className="bk-help">Đang tìm phương án ghép phòng…</p> : null}
          {current?.error ? <p className="bk-error-text">{current.error}</p> : null}
          {result && showSplitHint(result) ? (
            <div className="bk-banner bk-banner-warn" style={{ marginTop: 8 }}>
              {result.continuousAvailable === 0 ? "Không còn phòng nào trống suốt kỳ nghỉ" : `Chỉ còn ${result.continuousAvailable} phòng trống suốt kỳ nghỉ`} — có thể ghép phòng
              {result.plans.length ? " (xem phương án bên dưới)." : "."}
            </div>
          ) : null}
          {result && !result.plans.length ? <p className="bk-help">Chưa có phương án ghép phòng cho lịch này.</p> : null}
          {holdError ? <p className="bk-error-text">{holdError}</p> : null}
          <div className="bk-plans">
            {(result?.plans ?? []).slice(0, 3).map((p) => {
              const pp = p.totals.partnerPricing;
              return (
                <article key={p.rank} className="bk-plan" aria-label={`Phương án ${p.rank}`}>
                  <div className="bk-between">
                    <b>Phương án {p.rank}</b>
                    <span className="bk-tag">
                      {planKindLabel(p)} · {p.moves} lần đổi phòng
                    </span>
                  </div>
                  <ul className="bk-plan-segs">
                    {p.segments.map((s) => (
                      <li key={s.index}>
                        <span>
                          Phòng {s.room.roomNumber} · {timeOf(s.checkinAt)} {dayOf(s.checkinAt)} → {timeOf(s.checkoutAt)} {dayOf(s.checkoutAt)}
                        </span>
                        <span>
                          {s.nights} đêm ·{' '}
                          {s.partnerPricing && s.partnerPricing.promotionDiscount > 0 ? <s>{vnd(s.partnerPricing.listPrice)}</s> : null}{' '}
                          {vnd(s.partnerPricing?.guestTotal ?? s.price.subtotal)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="bk-amounts" style={{ marginTop: 0 }}>
                    {pp && pp.promotionDiscount > 0 ? (
                      <div className="bk-between" data-kind="discount">
                        <span>Ưu đãi công khai</span>
                        <span>−{vnd(pp.promotionDiscount)}</span>
                      </div>
                    ) : null}
                    <div className="bk-between" data-kind="total">
                      <span>Tổng khách trả ({p.totals.nights} đêm)</span>
                      <span>{vnd(pp?.guestTotal ?? p.totals.subtotal)}</span>
                    </div>
                    {pp ? (
                      <div className="bk-between" data-kind="commission">
                        <span>Hoa hồng của bạn</span>
                        <span>{vnd(pp.commission)}</span>
                      </div>
                    ) : null}
                  </div>
                  <button type="button" className="bk-btn bk-btn-primary bk-btn-block" onClick={() => pick(p.rank)} disabled={holding !== null}>
                    {holding === p.rank ? "Đang giữ phòng…" : "Giữ phòng theo phương án này"}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
