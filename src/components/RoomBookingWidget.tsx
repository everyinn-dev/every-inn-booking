'use client';

import React, { useState, useEffect } from 'react';
import {
  RoomClassKey,
  PRICE_MANAGER,
  EXTRA_HOUR_FEE,
  getEffectivePrices,
  getDayName,
  fmtVND,
  isSpecialDealActive,
} from '../data/pricing';
import { IgIcon } from './Icons';
import CheckinDatePicker from './CheckinDatePicker';
import PriceNotes from './PriceNotes';

const IG_URL = 'https://www.instagram.com/everyinn.home/';

const PRICE_TYPES = [
  { key: 'combo3h', label: 'Combo 3H', note: '' },
  { key: 'overnight', label: 'Qua đêm', note: '21h – 9h (hoặc 22h-10h/ 23h - 11h)/ 24h - 12h' },
  { key: 'dayroom', label: 'Phòng ngày', note: '15h – 12h' },
];

const VI_DAYS_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

interface RoomBookingWidgetProps {
  priceClass: RoomClassKey;
}

export default function RoomBookingWidget({ priceClass }: RoomBookingWidgetProps) {
  const [mounted, setMounted] = useState(false);
  const [date, setDate] = useState<Date>(new Date());

  useEffect(() => {
    setMounted(true);
  }, []);

  const formatYMD = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const today = new Date();
  const todayStr = formatYMD(today);
  const dateStr = formatYMD(date);

  const result = getEffectivePrices(priceClass, date);
  const dayName = getDayName(date);
  const dayShort = VI_DAYS_SHORT[date.getDay()];
  const isToday = todayStr === dateStr;
  const { specialDeal } = PRICE_MANAGER;

  return (
    <aside className="right-sidebar" aria-label="Đặt phòng">
      <div className="booking-widget">
        <h3 className="bw-title">Kiểm tra giá &amp; Đặt phòng</h3>

        <div className="bw-date-wrap">
          <CheckinDatePicker
            id="bw-date"
            selectedDate={date}
            onChange={setDate}
            theme="light"
            label="Nhận phòng"
            showShortcuts={true}
          />
        </div>

        {mounted ? (
          result.isSale ? (
            <div className="bw-status sale">
              🎉 {result.label} {result.badgeText} ({isToday ? 'Hôm nay – ' : ''}{dayName})
              {date.getDay() === 5 && ' · T6 phòng ngày giá tiêu chuẩn'}
            </div>
          ) : result.reason === 'holiday_excluded' ? (
            <div className="bw-status neutral">
              ℹ️ Giá tiêu chuẩn – {isToday ? 'Hôm nay (' + dayShort + ')' : `${dayName} (${dayShort})`} (Ngày Lễ không áp dụng giảm giá)
            </div>
          ) : result.reason === 'day_excluded' ? (
            <div className="bw-status neutral">
              ℹ️ Giá tiêu chuẩn – {isToday ? 'Hôm nay (' + dayShort + ')' : `${dayName} (${dayShort})`} (Thứ 7 không áp dụng giảm giá)
            </div>
          ) : (
            <div className="bw-status neutral">
              Giá tiêu chuẩn – {isToday ? 'Hôm nay (' + dayShort + ')' : `${dayName} (${dayShort})`}
            </div>
          )
        ) : (
          <div className="bw-status neutral">Giá tiêu chuẩn</div>
        )}

        <div className="bw-prices">
          {PRICE_TYPES.map(({ key, label, note }) => {
            const p = result.prices[key];
            const orig = result.original?.[key];
            const diff = orig && orig !== p;
            const isSpecial = isSpecialDealActive(date) && specialDeal.appliesTo.includes(key);

            return (
              <div key={key} className="bw-price-row">
                <div className="bw-price-label">
                  <span>{label}</span>
                  {note && <span className="bw-note">{note}</span>}
                  {isSpecial && (
                    <span className="bw-deal-tip" title={`${specialDeal.emoji} ${specialDeal.label}`}>
                      ★
                    </span>
                  )}
                </div>
                <div className="bw-price-val">
                  {diff && <span className="bw-orig">{fmtVND(orig)}</span>}
                  <span className="bw-final">{fmtVND(p)}</span>
                  {diff && <span className="bw-badge">{result.badgeText}</span>}
                </div>
              </div>
            );
          })}
        </div>

        <p className="bw-extra">+ Giờ tiếp theo: {fmtVND(EXTRA_HOUR_FEE)}/h</p>
        {specialDeal.enabled && isSpecialDealActive(date) && (
          <p className="bw-deal-note">
            {specialDeal.emoji} {specialDeal.label} <em>(Qua đêm &amp; Phòng ngày)</em>
          </p>
        )}

        <PriceNotes />

        <a
          href={IG_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary btn-full"
          id="cta-book"
        >
          <IgIcon />
          <span>Nhắn tin đặt phòng</span>
        </a>
        <p className="booking-sub">Instagram & Tiktok · @everyinn.home</p>
      </div>
    </aside>
  );
}
