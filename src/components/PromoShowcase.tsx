"use client";
import React, { useEffect, useState } from 'react';
import { PRICE_MANAGER, fmtVND } from '../data/pricing';

const VI_DAYS_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const DAY_TYPE_LABEL: Record<string, string> = { combo3h: 'Combo 3H', overnight: 'Qua đêm', dayroom: 'Phòng ngày' };

/** "2026-12-14" → "14/12" */
const fmtDM = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;
const endOf = (ymd: string) => new Date(ymd + 'T23:59:59+07:00');

/** Whole days left including today (1 = last day), or null when it has no end date / already ended. */
function daysLeft(endsOn: string | null, now: Date): number | null {
  if (!endsOn) return null;
  const ms = endOf(endsOn).getTime() - now.getTime();
  return ms < 0 ? null : Math.ceil(ms / 86_400_000);
}

function Countdown({ n }: { n: number | null }) {
  if (n === null) return null;
  const urgent = n <= 7;
  return (
    <span className={`promo-left ${urgent ? 'is-urgent' : ''}`}>
      {n === 1 ? 'Hôm nay là ngày cuối' : `Còn ${n} ngày`}
    </span>
  );
}

export default function PromoShowcase() {
  const { promo, specialDeal } = PRICE_MANAGER;
  // Computed after mount so server HTML and first client render match (no hydration mismatch).
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);

  const promoLive = promo.enabled && promo.mode === 'percent_off' && (!now || !promo.endsOn || now <= endOf(promo.endsOn));
  const dealLive = specialDeal.enabled && (!now || !specialDeal.endsOn || now <= endOf(specialDeal.endsOn));
  if (!promoLive && !dealLive) return null;

  const percent = Math.max(promo.percentByClass.haven, promo.percentByClass.signature);
  const excluded = Object.entries(promo.dayExclusions).flatMap(([d, types]) =>
    types.map((t) => `${VI_DAYS_SHORT[Number(d)]}: không giảm ${DAY_TYPE_LABEL[t] ?? t}`),
  );
  const holidays = promo.holidays.map((h) => h.slice(8, 10)).join(', ');
  const holidayMonth = promo.holidays[0] ? promo.holidays[0].slice(5, 7) : '';
  const dayList = promo.days.length === 6 && !promo.days.includes(6) ? 'Chủ nhật – Thứ 6' : promo.days.map((d) => VI_DAYS_SHORT[d]).join(', ');

  return (
    <div className="promo-showcase" aria-label="Ưu đãi đang diễn ra">
      {promoLive && (
        <article className="promo-card promo-card--main">
          <div className="promo-badge" aria-hidden="true">
            <span className="promo-badge-num">-{percent}%</span>
            <span className="promo-badge-sub">Haven &amp; Signature</span>
          </div>
          <div className="promo-body">
            <div className="promo-kicker">🎉 {promo.label}</div>
            <h3 className="promo-title">Giảm {percent}% giá phòng</h3>
            <p className="promo-valid">
              Áp dụng đến hết <strong>{promo.endsOn ? fmtDM(promo.endsOn) : '—'}</strong> <Countdown n={now && promo.endsOn ? daysLeft(promo.endsOn, now) : null} />
            </p>
            <ul className="promo-chips">
              <li className="is-ok">✓ {dayList}</li>
              {excluded.map((t) => <li key={t}>{t}</li>)}
              <li>T7{holidays ? ` & Lễ ${holidays}/${holidayMonth}` : ''}: giá tiêu chuẩn</li>
            </ul>
          </div>
        </article>
      )}

      {dealLive && (
        <article className="promo-card promo-card--deal">
          <div className="promo-deal-icon" aria-hidden="true">{specialDeal.emoji}</div>
          <div className="promo-body">
            <div className="promo-kicker">Ở dài, giảm sâu</div>
            <h3 className="promo-title">Đặt từ {specialDeal.minUnits} đêm giảm thêm <span className="promo-money">{fmtVND(specialDeal.flatOff)}</span></h3>
            <p className="promo-valid">
              Qua đêm &amp; Phòng ngày · đến hết <strong>{specialDeal.endsOn ? fmtDM(specialDeal.endsOn) : '—'}</strong>{' '}
              <Countdown n={now && specialDeal.endsOn ? daysLeft(specialDeal.endsOn, now) : null} />
            </p>
          </div>
        </article>
      )}
    </div>
  );
}
