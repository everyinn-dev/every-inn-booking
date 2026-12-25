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
import { DEFAULT_LOCALE, formatMoney, isDayStayOnlyLocale } from '@/i18n/locales';
import { getDictionary } from '@/i18n/dictionaries';
import { IgIcon, MessengerIcon, PhoneIcon, WhatsAppIcon, ZaloIcon } from './Icons';
import CheckinDatePicker from './CheckinDatePicker';
import PriceNotes from './PriceNotes';
import { HOTLINE, HOTLINE_TEL, IG_URL, MESSENGER_URL, WHATSAPP_URL, ZALO_URL } from '../data/contact';

const PRICE_TYPES = [
  { key: 'combo3h', label: 'Combo 3H', note: '' },
  { key: 'overnight', label: 'Qua đêm', note: '21h – 9h (hoặc 22h-10h/ 23h - 11h)/ 24h - 12h' },
  { key: 'dayroom', label: 'Phòng ngày', note: '15h – 12h' },
] as const;

const VI_DAYS_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const EN_DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface RoomBookingWidgetProps {
  priceClass: RoomClassKey;
  locale?: string;
}

export default function RoomBookingWidget({ priceClass, locale = DEFAULT_LOCALE }: RoomBookingWidgetProps) {
  const [mounted, setMounted] = useState(false);
  const [date, setDate] = useState<Date>(new Date());
  const dayOnly = isDayStayOnlyLocale(locale);
  const dict = getDictionary(locale);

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
  const enDayShort = EN_DAYS_SHORT[date.getDay()];
  const isToday = todayStr === dateStr;
  const { specialDeal } = PRICE_MANAGER;

  if (dayOnly) {
    const p = result.prices.dayroom;
    const orig = result.original?.dayroom;
    const diff = orig && orig !== p;
    return (
      <aside className="right-sidebar" aria-label={dict.pricePanel.bookTitle}>
        <div className="booking-widget">
          <h3 className="bw-title">{dict.pricePanel.bookTitle}</h3>
          <div className="rp-daystay-chip" style={{ marginBottom: 12 }}>
            {dict.pricePanel.dailyStayBadge}
          </div>
          <div className="bw-status neutral">
            {mounted ? `Daily rate · ${isToday ? `Today (${enDayShort})` : `${dateStr} (${enDayShort})`}` : 'Standard daily rate'}
          </div>
          <div className="bw-prices">
            <div className="bw-price-row">
              <div className="bw-price-label">
                <span>Daily Stay</span>
                <span className="bw-note">Check-in 15:00 – Check-out 12:00</span>
              </div>
              <div className="bw-price-val">
                {diff && <span className="bw-orig">{formatMoney(orig, locale)}</span>}
                <span className="bw-final">{formatMoney(p, locale)}</span>
                {diff && <span className="bw-badge">{result.badgeText}</span>}
              </div>
            </div>
          </div>

          <PriceNotes locale={locale} />

          <a className="rp-msg-btn is-whatsapp rp-msg-primary-wa" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" data-track="whatsapp_click" style={{ marginTop: 12 }}>
            <WhatsAppIcon size={20} />
            <span>{dict.pricePanel.primaryWhatsappCta}</span>
          </a>
          <div className="rp-msg" style={{ marginTop: 8 }}>
            <a className="rp-msg-btn is-messenger" href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" data-track="messenger_click">
              <MessengerIcon size={20} />
              <span>Messenger</span>
            </a>
            <a className="rp-msg-btn is-ig" href={IG_URL} target="_blank" rel="noopener noreferrer" data-track="instagram_click">
              <IgIcon />
              <span>Instagram</span>
            </a>
          </div>
          <a className="rp-call-direct" href={HOTLINE_TEL} data-track="phone_click" style={{ marginTop: 8 }}>
            <PhoneIcon size={15} />
            <span>{dict.pricePanel.directCallPrefix}: <strong>{HOTLINE}</strong></span>
          </a>
        </div>
      </aside>
    );
  }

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

        <div className="rp-msg" style={{ marginTop: 12 }}>
          <a className="rp-msg-btn is-zalo" href={ZALO_URL} target="_blank" rel="noopener noreferrer" data-track="zalo_click">
            <ZaloIcon size={20} />
            <span>Zalo</span>
          </a>
          <a className="rp-msg-btn is-whatsapp" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" data-track="whatsapp_click">
            <WhatsAppIcon size={20} />
            <span>WhatsApp</span>
          </a>
          <a className="rp-msg-btn is-messenger" href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" data-track="messenger_click">
            <MessengerIcon size={20} />
            <span>Messenger</span>
          </a>
          <a className="rp-msg-btn is-ig" href={IG_URL} target="_blank" rel="noopener noreferrer" data-track="instagram_click" id="cta-book">
            <IgIcon />
            <span>Instagram</span>
          </a>
        </div>
        <a className="rp-call-direct" href={HOTLINE_TEL} data-track="phone_click">
          <PhoneIcon size={15} />
          <span>Gọi trực tiếp: <strong>{HOTLINE}</strong></span>
        </a>
        <p className="booking-sub">Zalo · WhatsApp · Messenger · @everyinn.home</p>
      </div>
    </aside>
  );
}
