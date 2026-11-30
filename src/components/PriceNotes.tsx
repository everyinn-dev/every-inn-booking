import React from 'react';

/** RP-7: the two pricing notes every price box carries (corporate / long-stay rates by message; full company invoices). */
export default function PriceNotes({ className }: { className?: string }) {
  return (
    <div className={`price-notes${className ? ` ${className}` : ''}`} role="note">
      <p className="price-notes-ask">*Nhắn để tư vấn giá ưu đãi doanh nghiệp và giá dài hạn (tuần/tháng)</p>
      <p className="price-notes-invoice">
        <span aria-hidden="true">🧾</span> <strong>Có xuất hoá đơn doanh nghiệp hoàn chỉnh</strong>
      </p>
    </div>
  );
}
