"use client";
import React, { useState } from 'react';
import { PRICE_MANAGER, EXTRA_HOUR_FEE, getEffectivePrices, getDayName, fmtVND, isSpecialDealActive } from '../data/pricing';
import { IgIcon } from './Icons';
import CheckinDatePicker from './CheckinDatePicker';
import PromoShowcase from './PromoShowcase';
import type { StorefrontCampaign } from '@/shared/booking-kit/types';
import PriceNotes from './PriceNotes';

const IG_URL = 'https://www.instagram.com/everyinn.home/';
const VI_DAYS_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const PRICE_TYPES = [
  { key: 'combo3h', label: 'COMBO 3H', sub: '' },
  { key: 'overnight', label: 'QUA ĐÊM', sub: '21h – 9h (hoặc 22h-10h/ 23h - 11h)/ 24h - 12h' },
  { key: 'dayroom', label: 'PHÒNG NGÀY', sub: '15h – 12h' },
];

function buildStatusBadge(date: Date) {
  const haven = getEffectivePrices('haven', date);
  const signature = getEffectivePrices('signature', date);
  const { promo } = PRICE_MANAGER;
  const dayName = getDayName(date);
  const dayShort = VI_DAYS_SHORT[date.getDay()];

  if (haven.reason === 'holiday_excluded' || signature.reason === 'holiday_excluded') {
    return (
      <div className="pc-status info">
        <span>ℹ️ <strong>{dayName} ({dayShort})</strong> – Giá tiêu chuẩn (Ngày Lễ không áp dụng giảm giá)</span>
      </div>
    );
  }

  if (haven.isSale || signature.isSale) {
    const badgeSummary =
      haven.badgeText && signature.badgeText && haven.badgeText !== signature.badgeText
        ? `Haven ${haven.badgeText}, Signature ${signature.badgeText}`
        : (haven.badgeText || signature.badgeText);
    const isFriday = date.getDay() === 5;
    const isSunday = date.getDay() === 0;

    return (
      <div className="pc-status sale">
        <span className="pc-fire">🎉</span>
        <span>
          <strong>{dayName} ({dayShort})</strong> – Đang áp dụng <strong>{haven.label || promo.label} ({badgeSummary})</strong>
          {isFriday && ' (Thứ 6 không áp dụng giảm giá phòng ngày)'}
          {isSunday && ' (Chủ nhật không áp dụng giảm giá Combo 3H)'}
        </span>
      </div>
    );
  }

  const isWithinPromoDates =
    promo.enabled &&
    (!promo.startsOn || date >= new Date(promo.startsOn + 'T00:00:00+07:00')) &&
    (!promo.endsOn || date <= new Date(promo.endsOn + 'T23:59:59+07:00'));

  if (isWithinPromoDates && !promo.days.includes(date.getDay())) {
    return (
      <div className="pc-status info">
        <span>ℹ️ <strong>{dayName} ({dayShort})</strong> – Giá tiêu chuẩn (Thứ 7 không áp dụng giảm giá)</span>
      </div>
    );
  }

  return (
    <div className="pc-status neutral">
      <span>Giá tiêu chuẩn – {dayName} ({dayShort})</span>
    </div>
  );
}

function PriceRow({ classKey, className, date }: { classKey: 'haven' | 'signature' | 'premier', className: string, date: Date }) {
  const result = getEffectivePrices(classKey, date);

  return (
    <tr>
      <th className="pc-row-label">
        <strong>{className}</strong>
        <span>({classKey === 'haven' ? '101/201/301' : classKey === 'signature' ? '102/202/302' : 'S00–S03 · Cầm Bá Thước'})</span>
      </th>
      {PRICE_TYPES.map(({ key }) => {
        const p = result.prices[key];
        const orig = result.original?.[key];
        const diff = orig && orig !== p;

        return (
          <td key={key} className={`pc-cell ${diff ? 'is-sale' : ''}`}>
            {diff && <span className="pc-orig">{fmtVND(orig)}</span>}
            <span className="pc-price">{fmtVND(p)}</span>
            {diff && <span className="pc-badge">{result.badgeText}</span>}
          </td>
        );
      })}
    </tr>
  );
}

/** `showPremier` = BRANCH2_ENABLED (server flag, MP-4): the Premier row is not rendered at all when off. */
export default function Pricing({ showPremier = false, campaigns = [] }: { showPremier?: boolean; campaigns?: StorefrontCampaign[] }) {
  const [date, setDate] = useState<Date>(() => new Date());
  const { specialDeal } = PRICE_MANAGER;

  return (
    <section id="pricing" className="pricing-section" aria-labelledby="pricing-heading">
      <div className="container">
        <div className="section-heading">
          <h2 id="pricing-heading">Bảng giá</h2>
          <p>Chọn ngày để xem giá áp dụng — tự động cập nhật ưu đãi theo ngày.</p>
        </div>

        {/* PC-3: promotion cards from Booking Core (this legacy table only renders with ROOM_PRICING_ENABLED=false) */}
        <PromoShowcase campaigns={campaigns} />

        <div id="price-calculator" aria-live="polite">
          <div className="pc-top">
            <CheckinDatePicker
              id="pc-date"
              selectedDate={date}
              onChange={setDate}
              theme="dark"
              label="Ngày nhận phòng"
              showShortcuts={true}
            />
            <div id="pc-status" suppressHydrationWarning>
              {buildStatusBadge(date)}
            </div>
          </div>

          <div className="pc-table-scroll" role="region" aria-label="Bảng giá phòng" tabIndex={0}>
            <table className="pc-table">
              <thead>
                <tr>
                  <th className="pc-th-room">Hạng phòng</th>
                  {PRICE_TYPES.map(({ label, sub }) => (
                    <th key={label}>
                      {label}
                      {sub && <><br /><span className="pc-sub">{sub}</span></>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody id="pc-tbody">
                <PriceRow classKey="haven" className="Haven" date={date} />
                <PriceRow classKey="signature" className="Signature" date={date} />
                {showPremier && <PriceRow classKey="premier" className="Premier" date={date} />}
              </tbody>
            </table>
          </div>

          <div className="pc-notes">
            <p>+ Giờ tiếp theo: {fmtVND(EXTRA_HOUR_FEE)}/h</p>
            <p>
              ℹ️ Ưu đãi áp dụng CN – T6 (CN không giảm Combo 3H; T6 không giảm Phòng ngày). Thứ 7 &amp; các ngày Lễ 22, 23, 24/11 áp dụng giá tiêu chuẩn.
            </p>
            {specialDeal.enabled && isSpecialDealActive(date) && (
              <p className="pc-deal">
                {specialDeal.emoji} {specialDeal.label} <em>(áp dụng Qua đêm &amp; Phòng ngày)</em>
              </p>
            )}
          </div>

          <PriceNotes className="is-dark" />

          <div className="pc-cta">
            <a href={IG_URL} target="_blank" rel="noopener noreferrer" className="btn-primary btn-full btn-cta-lg" id="cta-main">
              <IgIcon /> Nhắn tin đặt phòng ngay
            </a>
            <p className="pc-cta-note">Instagram & Tiktok · @everyinn.home</p>
          </div>
        </div>
      </div>
    </section>
  );
}
