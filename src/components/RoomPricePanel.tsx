'use client';
/**
 * RP-4: the price of THIS room, Airbnb-style (only when ROOM_PRICING_ENABLED).
 *  - Desktop (≥ 1024 px): a sticky card in the right column.
 *  - Phones / tablets: a fixed bottom bar (price + action) that opens the same panel as a bottom sheet
 *    (tablet: centred dialog).
 * List prices come from Booking Core (storefront.roomRates, server-rendered). Once the guest picks a date, the panel
 * asks /api/guest/room-price for the real price of that stay (calendar price, Core public promotion, free or not).
 * The CTA starts the web booking for this room when self-booking is on, otherwise it opens Instagram as today.
 */
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { SearchCriteria, StayKind } from '@/shared/booking-kit/stay';
import { addDays, criteriaToQuery, defaultNightDate, hourlyStarts, todayVn } from '@/shared/booking-kit/stay';
import type { PublicPromotion } from '@/shared/booking-kit/types';
import { IgIcon } from './Icons';

const IG_URL = 'https://www.instagram.com/everyinn.home/';

type PlanKey = 'overnight' | 'dayroom' | 'combo3h';
const PLANS: { key: PlanKey; kind: StayKind; label: string; unit: string }[] = [
  { key: 'overnight', kind: 'overnight', label: 'Qua đêm', unit: 'đêm' },
  { key: 'dayroom', kind: 'dayuse', label: 'Theo ngày', unit: 'ngày' },
  { key: 'combo3h', kind: 'hourly', label: 'Combo 3h', unit: '3 giờ' },
];

export interface RoomPricePanelProps {
  coreRoomId: string;
  roomLabel: string;
  maxGuests: number;
  rates: Record<PlanKey, number | null>;
  extraHourFee: number;
  extraGuest: { standardGuests: number; feePerGuest: number } | null;
  promos: PublicPromotion[];
  shifts: { code: string; label: string }[];
  hourly: { firstCheckin: string; lastCheckin: string; minLead: number };
  bookingWindow: { today: string; maxDate: string };
  bookingOn: boolean;
}

interface Live {
  key: string;
  loading: boolean;
  error: string | null;
  available?: boolean;
  reason?: string | null;
  price?: { basePrice: number; subtotal: number; total: number; promotion: { name: string; discount: number } | null; lines: { code: string; label: string; amount: number }[] } | null;
}

const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function promoText(p: PublicPromotion): string {
  const off = p.discountType === 'percentage' ? `−${p.discountValue}%` : `−${vnd(p.discountValue)}`;
  return `${off} · ${p.name}`;
}

export default function RoomPricePanel(props: RoomPricePanelProps) {
  const { coreRoomId, roomLabel, maxGuests, rates, extraHourFee, extraGuest, promos, shifts, hourly, bookingWindow, bookingOn } = props;
  const uid = useId();
  const firstPlan = PLANS.find((p) => rates[p.key]) ?? PLANS[0]!;
  const [plan, setPlan] = useState<PlanKey>(firstPlan.key);
  const [date, setDate] = useState('');
  const [out, setOut] = useState('');
  const [shift, setShift] = useState(shifts[1]?.code ?? shifts[0]?.code ?? '');
  const [start, setStart] = useState('');
  const [hours, setHours] = useState(3);
  const [guests, setGuests] = useState(Math.min(2, maxGuests));
  const [live, setLive] = useState<Live | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const meta = PLANS.find((p) => p.key === plan)!;
  const minDate = meta.kind === 'overnight' ? defaultNightDate() : todayVn();
  const starts = useMemo(
    () => (meta.kind === 'hourly' && date ? hourlyStarts(date, hourly.firstCheckin, hourly.lastCheckin, hourly.minLead) : []),
    [meta.kind, date, hourly.firstCheckin, hourly.lastCheckin, hourly.minLead],
  );
  useEffect(() => {
    if (meta.kind === 'hourly' && starts.length && !starts.includes(start)) setStart(starts[0]!);
  }, [meta.kind, starts, start]);

  const criteria: SearchCriteria | null = useMemo(() => {
    if (!date) return null;
    if (meta.kind === 'hourly') return start ? { kind: 'hourly', date, start, hours, guests } : null;
    if (meta.kind === 'dayuse') return { kind: 'dayuse', date, out: out && out > date ? out : addDays(date, 1), guests };
    return { kind: 'overnight', date, shift, guests };
  }, [date, meta.kind, start, hours, out, shift, guests]);
  const key = criteria ? JSON.stringify(criteria) : '';

  // live price of this stay (debounced; the latest request wins)
  useEffect(() => {
    if (!criteria) {
      setLive(null);
      return;
    }
    const t = setTimeout(async () => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      setLive({ key, loading: true, error: null });
      try {
        const res = await fetch('/api/guest/room-price', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ roomId: coreRoomId, ...criteria }),
          signal: ac.signal,
        });
        const body = (await res.json()) as { ok: boolean; data?: Omit<Live, 'key' | 'loading' | 'error'>; error?: { message: string } };
        if (!body.ok || !body.data) setLive({ key, loading: false, error: body.error?.message ?? 'Chưa lấy được giá, bạn thử lại nhé.' });
        else setLive({ key, loading: false, error: null, ...body.data });
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setLive({ key, loading: false, error: 'Mạng chậm, chưa lấy được giá. Bạn thử lại nhé.' });
      }
    }, 250);
    return () => clearTimeout(t);
  }, [key, coreRoomId]); // eslint-disable-line react-hooks/exhaustive-deps

  // bottom sheet: Esc closes, page does not scroll behind it, focus moves into it
  useEffect(() => {
    if (!sheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSheetOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [sheetOpen]);

  const current = live && live.key === key ? live : null;
  const listPrice = rates[plan];
  const shown = current?.price ? current.price.total : listPrice;
  const struck = current?.price?.promotion && current.price.promotion.discount > 0 ? current.price.subtotal : null;
  const bookHref = criteria ? `/dat-phong?${criteriaToQuery(criteria)}&phong=${encodeURIComponent(coreRoomId)}` : null;
  const canBook = bookingOn && !!bookHref && current?.available === true;
  const whenLabel = criteria
    ? meta.kind === 'overnight'
      ? `Đêm ${dm(date)} · ${shifts.find((s) => s.code === shift)?.label ?? ''}`
      : meta.kind === 'hourly'
        ? `${dm(date)} · ${start} · ${hours} giờ`
        : `${dm(date)} → ${dm(criteria.out ?? addDays(date, 1))}`
    : 'Chọn ngày để xem giá chính xác';

  const focusDate = useCallback((prefix: string) => {
    document.getElementById(`${prefix}-date`)?.focus();
  }, []);

  const cta = (prefix: string) =>
    bookingOn ? (
      canBook ? (
        <a className="rp-cta" href={bookHref!}>
          Đặt phòng
        </a>
      ) : (
        <button type="button" className="rp-cta" onClick={() => focusDate(prefix)} disabled={!!criteria && (current?.loading || current?.available === false)}>
          {!criteria ? 'Chọn ngày' : current?.loading ? 'Đang kiểm tra…' : current?.available === false ? 'Đã kín ngày này' : 'Chọn ngày'}
        </button>
      )
    ) : (
      <a className="rp-cta" href={IG_URL} target="_blank" rel="noopener noreferrer">
        <IgIcon />
        <span>Nhắn Home đặt phòng</span>
      </a>
    );

  const body = (prefix: string) => (
    <div className="rp-body">
      <div className="rp-head">
        <div className="rp-price" aria-live="polite">
          {struck !== null && <s className="rp-struck">{vnd(struck)}</s>}
          <strong>{shown != null ? vnd(shown) : 'Liên hệ'}</strong>
          <span className="rp-unit">{current?.price ? ' tổng' : ` / ${meta.unit}`}</span>
        </div>
        {!current?.price && <span className="rp-hint">Giá niêm yết</span>}
      </div>

      <div className="rp-plans" role="radiogroup" aria-label="Hình thức thuê">
        {PLANS.map((p) => (
          <button
            key={p.key}
            type="button"
            role="radio"
            aria-checked={plan === p.key}
            className={`rp-plan${plan === p.key ? ' is-active' : ''}`}
            disabled={!rates[p.key]}
            onClick={() => setPlan(p.key)}
          >
            <span>{p.label}</span>
            <small>{rates[p.key] ? vnd(rates[p.key]!) : '—'}</small>
          </button>
        ))}
      </div>

      <div className="rp-fields">
        <label className="rp-field rp-field-half">
          <span>{meta.kind === 'overnight' ? 'Đêm' : 'Nhận phòng'}</span>
          <input
            id={`${prefix}-date`}
            type="date"
            value={date}
            min={minDate}
            max={bookingWindow.maxDate}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        {meta.kind === 'overnight' && (
          <label className="rp-field rp-field-half">
            <span>Ca</span>
            <select value={shift} onChange={(e) => setShift(e.target.value)}>
              {shifts.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {meta.kind === 'dayuse' && (
          <label className="rp-field rp-field-half">
            <span>Trả phòng</span>
            <input type="date" value={out || (date ? addDays(date, 1) : '')} min={date ? addDays(date, 1) : minDate} max={bookingWindow.maxDate} onChange={(e) => setOut(e.target.value)} />
          </label>
        )}
        {meta.kind === 'hourly' && (
          <>
            <label className="rp-field rp-field-quarter">
              <span>Giờ</span>
              <select value={start} onChange={(e) => setStart(e.target.value)} disabled={!date || starts.length === 0}>
                {!date && <option value="">—</option>}
                {date && starts.length === 0 && <option value="">Hết giờ</option>}
                {starts.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="rp-field rp-field-quarter">
              <span>Số giờ</span>
              <select value={hours} onChange={(e) => setHours(Number(e.target.value))}>
                {[3, 4, 5, 6, 7, 8].map((h) => (
                  <option key={h} value={h}>
                    {h}h
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <label className="rp-field rp-field-full">
          <span>Khách</span>
          <select value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
            {Array.from({ length: maxGuests }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} khách
              </option>
            ))}
          </select>
        </label>
      </div>

      {cta(prefix)}

      <div className="rp-result" aria-live="polite">
        {!criteria && <p className="rp-muted">Chọn ngày để xem giá chính xác và phòng còn trống.</p>}
        {current?.loading && <div className="rp-skeleton" aria-label="Đang tính giá" />}
        {current?.error && <p className="rp-error">{current.error}</p>}
        {current && !current.loading && !current.error && (
          <>
            <p className={`rp-status ${current.available ? 'is-free' : 'is-full'}`}>
              {current.available ? '✓ Còn phòng' : `Đã kín${current.reason ? ` · ${current.reason}` : ''}`}
            </p>
            {current.price && (
              <ul className="rp-lines">
                {current.price.lines.map((l, i) => (
                  <li key={`${l.code}-${i}`}>
                    <span>{l.label}</span>
                    <span>{vnd(l.amount)}</span>
                  </li>
                ))}
                {current.price.promotion && current.price.promotion.discount > 0 && (
                  <li className="rp-line-promo">
                    <span>Ưu đãi · {current.price.promotion.name}</span>
                    <span>−{vnd(current.price.promotion.discount)}</span>
                  </li>
                )}
                <li className="rp-line-total">
                  <span>Tổng</span>
                  <span>{vnd(current.price.total)}</span>
                </li>
              </ul>
            )}
          </>
        )}
      </div>

      {promos.length > 0 && (
        <div className="rp-promos">
          <p className="rp-sub">Ưu đãi đang có</p>
          <ul>
            {promos.slice(0, 3).map((p) => (
              <li key={p.id} title={p.description ?? undefined}>
                🎁 {promoText(p)}
              </li>
            ))}
          </ul>
          <p className="rp-muted">Hệ thống tự áp ưu đãi phù hợp nhất khi tính giá theo ngày bạn chọn.</p>
        </div>
      )}

      <ul className="rp-notes">
        <li>Giờ tiếp theo: +{vnd(extraHourFee)}/giờ</li>
        {extraGuest && maxGuests > extraGuest.standardGuests && (
          <li>
            Từ khách thứ {extraGuest.standardGuests + 1}: +{vnd(extraGuest.feePerGuest)}/khách
          </li>
        )}
        <li>Tự nhận phòng 24/7</li>
      </ul>
    </div>
  );

  return (
    <>
      {/* desktop: sticky card in the right column */}
      <aside className="right-sidebar rp-aside" aria-label={`Giá ${roomLabel}`}>
        <div className="rp-card">{body(`${uid}-d`)}</div>
      </aside>

      {/* phones / tablets: bottom bar + sheet */}
      <div className="rp-bar" role="region" aria-label={`Giá ${roomLabel}`}>
        <button type="button" className="rp-bar-info" onClick={() => setSheetOpen(true)} aria-haspopup="dialog">
          <span className="rp-bar-price">
            {struck !== null && <s>{vnd(struck)}</s>}
            <strong>{shown != null ? vnd(shown) : 'Liên hệ'}</strong>
            <small>{current?.price ? ' tổng' : ` / ${meta.unit}`}</small>
          </span>
          <span className="rp-bar-when">{whenLabel}</span>
        </button>
        {canBook ? (
          <a className="rp-cta rp-bar-cta" href={bookHref!}>
            Đặt phòng
          </a>
        ) : (
          <button type="button" className="rp-cta rp-bar-cta" onClick={() => setSheetOpen(true)}>
            {criteria ? 'Xem giá' : 'Chọn ngày'}
          </button>
        )}
      </div>

      {sheetOpen && (
        <div className="rp-sheet-wrap" onClick={() => setSheetOpen(false)}>
          <div className="rp-sheet" role="dialog" aria-modal="true" aria-label={`Giá ${roomLabel}`} onClick={(e) => e.stopPropagation()}>
            <div className="rp-sheet-head">
              <span className="rp-sheet-grip" aria-hidden="true" />
              <h2>Giá {roomLabel}</h2>
              <button ref={closeRef} type="button" className="rp-sheet-close" onClick={() => setSheetOpen(false)} aria-label="Đóng">
                ✕
              </button>
            </div>
            {body(`${uid}-m`)}
          </div>
        </div>
      )}
    </>
  );
}
