'use client';
/**
 * RP-7: the terms of one public promotion ("Xem chi tiết" on a promotion stamp). Centred dialog on desktop / tablet,
 * bottom sheet on phones; rendered into <body> so it stacks above the room price sheet. Esc or the backdrop closes it,
 * the page does not scroll behind it and focus goes back to the button that opened it. Absent terms are omitted.
 */
import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { PublicPromotion } from '@/shared/booking-kit/types';
import { KIND_LABEL, vnd } from '@/shared/booking-kit/format';

const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DOW_LABEL = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export function discountText(p: PublicPromotion): string {
  return p.discountType === 'percentage' ? `−${p.discountValue}%` : `−${vnd(p.discountValue)}`;
}

function period(from?: string | null, to?: string | null): string | null {
  if (from && to) return `${dmy(from)} – ${dmy(to)}`;
  if (from) return `Từ ${dmy(from)}`;
  if (to) return `Đến hết ${dmy(to)}`;
  return null;
}

function terms(p: PublicPromotion): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const when = period(p.startDate, p.endDate);
  if (when) rows.push({ label: 'Thời gian áp dụng', value: when });
  const days = p.applicableDaysOfWeek ?? [];
  if (days.length > 0 && days.length < 7) rows.push({ label: 'Các thứ áp dụng', value: DOW_ORDER.filter((d) => days.includes(d)).map((d) => DOW_LABEL[d]).join(', ') });
  const types = (p.applicableBookingTypes ?? []).filter((t) => KIND_LABEL[t]);
  if (types.length > 0) rows.push({ label: 'Hình thức', value: types.map((t) => KIND_LABEL[t]).join(', ') });
  if (typeof p.minNights === 'number' && p.minNights > 1) rows.push({ label: 'Số đêm tối thiểu', value: `${p.minNights} đêm` });
  if (p.blackoutDates && p.blackoutDates.length > 0) rows.push({ label: 'Ngày không áp dụng', value: [...p.blackoutDates].sort().map(dmy).join(', ') });
  if (typeof p.minOrderAmount === 'number' && p.minOrderAmount > 0) rows.push({ label: 'Giá phòng tối thiểu', value: vnd(p.minOrderAmount) });
  const booking = period(p.bookingWindowStart, p.bookingWindowEnd);
  if (booking) rows.push({ label: 'Khung ngày đặt', value: booking });
  return rows;
}

export default function PromoDetailDialog({ promo, onClose, returnFocus }: { promo: PublicPromotion; onClose: () => void; returnFocus?: HTMLElement | null }) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    // capture: Esc closes this dialog only (not the price sheet below it)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const items = dialogRef.current.querySelectorAll<HTMLElement>('button, a[href], [tabindex]:not([tabindex="-1"])');
        if (items.length === 0) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey, true);
      returnFocus?.focus();
    };
  }, [returnFocus]);

  const rows = terms(promo);
  const cap = promo.discountType === 'percentage' && typeof promo.maxDiscountAmount === 'number' && promo.maxDiscountAmount > 0 ? promo.maxDiscountAmount : null;

  return createPortal(
    <div className="pd-wrap" onClick={onClose}>
      <div ref={dialogRef} className="pd-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(e) => e.stopPropagation()}>
        <div className="pd-head">
          <span className="pd-grip" aria-hidden="true" />
          <span className="pd-off">{discountText(promo)}</span>
          <h2 id={titleId}>{promo.name}</h2>
          <button ref={closeRef} type="button" className="pd-close" onClick={onClose} aria-label="Đóng">
            ✕
          </button>
        </div>
        <div className="pd-body">
          <p className="pd-discount">
            {promo.discountType === 'percentage' ? `Giảm ${promo.discountValue}%` : `Giảm ${vnd(promo.discountValue)}`}
            {cap !== null && <span> · giảm tối đa {vnd(cap)}</span>}
          </p>
          {promo.description && <p className="pd-desc">{promo.description}</p>}
          {rows.length > 0 && (
            <dl className="pd-terms">
              {rows.map((r) => (
                <div key={r.label}>
                  <dt>{r.label}</dt>
                  <dd>{r.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {promo.isStackableWithHoliday === false && <p className="pd-flag">Không áp dụng cùng phụ thu ngày lễ</p>}
          <p className="pd-foot">Ưu đãi được xác nhận khi Home báo giá chính xác.</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
