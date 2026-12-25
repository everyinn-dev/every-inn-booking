import React from 'react';

/** RP-7 / MKT-1: direct-booking multi-night, long-stay & corporate policy notes + full company VAT invoice. */
export default function PriceNotes({ className }: { className?: string }) {
  return (
    <div className={`price-notes${className ? ` ${className}` : ''}`} role="note">
      <p className="price-notes-ask">
        *Đặt trực tiếp giá tốt nhất: giảm thêm <strong>10% – 15%</strong> khi đặt nhiều đêm, ưu đãi gói dài hạn (tuần/tháng) &amp; doanh nghiệp từ <strong>20%</strong>
      </p>
      <p className="price-notes-invoice">
        <span aria-hidden="true">🧾</span> <strong>Có xuất hoá đơn doanh nghiệp hoàn chỉnh</strong>
      </p>
    </div>
  );
}
