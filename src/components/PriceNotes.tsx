import React from 'react';
import { DEFAULT_LOCALE, isDayStayOnlyLocale } from '@/i18n/locales';
import { getDictionary } from '@/i18n/dictionaries';

/** RP-7 / MKT-1: direct-booking multi-night, long-stay & corporate policy notes + full company VAT invoice. */
export default function PriceNotes({ className, locale = DEFAULT_LOCALE }: { className?: string; locale?: string }) {
  const dict = getDictionary(locale);
  const dayOnly = isDayStayOnlyLocale(locale);

  return (
    <div className={`price-notes${className ? ` ${className}` : ''}`} role="note">
      {dayOnly ? (
        <p className="price-notes-ask">{dict.pricePanel.priceNotesAsk}</p>
      ) : (
        <p className="price-notes-ask">
          *Đặt trực tiếp giá tốt nhất: giảm thêm <strong>10% – 15%</strong> khi đặt nhiều đêm, ưu đãi gói dài hạn (tuần/tháng) &amp; doanh nghiệp từ <strong>20%</strong>
        </p>
      )}
      <p className="price-notes-invoice">
        <span aria-hidden="true">🧾</span> <strong>{dict.pricePanel.priceNotesInvoice}</strong>
      </p>
    </div>
  );
}
