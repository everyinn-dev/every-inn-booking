'use client';
/**
 * RP-7 / PC-4 / MKT-3b: the price box of THIS room, Airbnb-style (only when ROOM_PRICING_ENABLED).
 *  - Desktop (≥ 1024 px): a sticky card in the right column.
 *  - Phones / tablets: a fixed bottom bar (total + chosen time) that opens the same box as a bottom sheet
 *    (tablet: centred dialog).
 *  - Non-Vietnamese locales (`locale !== 'vi'`, e.g. `/en`, `/ko`, `/ja`): locked strictly to Daily Stay (`dayroom` / `dayuse`,
 *    Check-in 15:00 – Check-out 12:00), hiding hourly/overnight tabs, extra-hour fees, and non-dayuse promotions;
 *    CTAs follow Owner Decision A2 (primary full-width WhatsApp + secondary Messenger/Instagram + direct call).
 * Core-authoritative pricing: initial plan prices come from Booking Core (storefront.roomRates & roomPromoRates,
 * server-rendered), and selecting any date/shift/hours/guests fetches `/api/guest/room-price` (debounced + cached)
 * so the displayed discount and total match Admin and Partner quotes exactly. No discount math runs in the browser.
 */
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { OvernightShift, SearchCriteria, StayKind } from '@/shared/booking-kit/stay';
import { addDays, defaultNightDate, hourlyStarts, todayVn, toStay, vnDate, vnTime } from '@/shared/booking-kit/stay';
import { vnd } from '@/shared/booking-kit/format';
import type { PromoRatePreview, PublicPromotion } from '@/shared/booking-kit/types';
import { promoCoverage, type Coverage } from '@/lib/promoCoverage';
import { DEFAULT_LOCALE, formatMoney, isDayStayOnlyLocale } from '@/i18n/locales';
import { getDictionary } from '@/i18n/dictionaries';
import { isDayusePromo, localizePromoName } from '@/lib/promoI18n';
import { HOTLINE, HOTLINE_TEL, IG_URL, MESSENGER_URL, WHATSAPP_URL, ZALO_URL } from '@/data/contact';
import { IgIcon, MessengerIcon, PhoneIcon, WhatsAppIcon, ZaloIcon } from './Icons';
import PriceNotes from './PriceNotes';
import PromoDetailDialog, { discountText } from './PromoDetailDialog';

type PlanKey = 'overnight' | 'dayroom' | 'combo3h';
const PLANS: { key: PlanKey; kind: StayKind; label: string; unit: string }[] = [
  { key: 'overnight', kind: 'overnight', label: 'Qua đêm', unit: 'đêm' },
  { key: 'dayroom', kind: 'dayuse', label: 'Theo ngày', unit: 'đêm' },
  { key: 'combo3h', kind: 'hourly', label: 'Combo 3h', unit: '3 giờ' },
];
const MAX_STAMPS = 2;
const SYSTEM_PRICE_NOTE = 'Giá hệ thống tự tính theo ưu đãi, hãy liên hệ Home để kiểm tra lịch trống và giá chính xác nhé.';

export interface RoomPricePanelProps {
  coreRoomId: string;
  roomLabel: string;
  roomClass: string;
  maxGuests: number;
  rates: Record<PlanKey, number | null>;
  promoRates?: Record<PlanKey, PromoRatePreview | null>;
  extraHourFee: number;
  extraGuest: { standardGuests: number; feePerGuest: number } | null;
  promos: PublicPromotion[];
  shifts: OvernightShift[];
  dayuse: { checkin: string; checkout: string };
  hourly: { firstCheckin: string; lastCheckin: string; minLead: number };
  bookingWindow: { today: string; maxDate: string };
  promoNightly: boolean;
  /** web self-booking flag — kept for the "Đặt ngay trên web" button later; the box books by message for now */
  bookingOn: boolean;
  locale?: string;
}

interface QuoteLine {
  code?: string;
  label: string;
  amount: number;
  sub?: string;
}

interface LivePromotion {
  id: string | null;
  name: string;
  discount: number;
  appliedNights: number | null;
  totalNights: number | null;
  stack: { id: string; name: string; discount: number }[] | null;
}

interface LiveRoomPrice {
  roomId: string;
  available: boolean;
  price: {
    basePrice: number;
    holidaySurcharge: number;
    extraGuestFee: number;
    extraFee: number;
    subtotal: number;
    total: number;
    promotion: LivePromotion | null;
    lines: { code: string; label: string; amount: number }[];
  } | null;
  planRates?: Record<PlanKey, PromoRatePreview | null> | null;
}

const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
/** "15h", "21h30" (VN time of an instant) */
const hourLabel = (ms: number) => {
  const t = vnTime(ms);
  const h = String(Number(t.slice(0, 2)));
  return t.slice(3) === '00' ? `${h}h` : `${h}h${t.slice(3)}`;
};
/** "15h ngày 05/12" */
const atLabel = (iso: string) => {
  const ms = Date.parse(iso);
  return `${hourLabel(ms)} ngày ${dm(vnDate(ms))}`;
};
const atLabelIntl = (iso: string) => {
  const ms = Date.parse(iso);
  return `${vnTime(ms)} (${dm(vnDate(ms))})`;
};

function firstStart(date: string, hourly: RoomPricePanelProps['hourly']): string[] {
  return hourlyStarts(date, hourly.firstCheckin, hourly.lastCheckin, hourly.minLead);
}

/** The date a plan opens on: tonight for overnight / day stays, today (or tomorrow when no slot is left) for combo. */
function defaultDate(kind: StayKind, hourly: RoomPricePanelProps['hourly']): string {
  const today = todayVn();
  if (kind === 'hourly') return firstStart(today, hourly).length ? today : addDays(today, 1);
  const night = defaultNightDate();
  return kind === 'dayuse' && night < today ? today : night;
}

export default function RoomPricePanel(props: RoomPricePanelProps) {
  const {
    coreRoomId,
    roomLabel,
    maxGuests,
    rates,
    promoRates,
    extraHourFee,
    extraGuest,
    promos,
    shifts,
    dayuse,
    hourly,
    bookingWindow,
    promoNightly,
    locale = DEFAULT_LOCALE,
  } = props;
  const uid = useId();
  const dayOnly = isDayStayOnlyLocale(locale);
  const dict = getDictionary(locale);
  const fmt = (n: number) => (dayOnly ? formatMoney(n, locale) : vnd(n));

  const firstPlan = dayOnly ? PLANS[1]! : (PLANS.find((p) => rates[p.key]) ?? PLANS[0]!);
  const [plan, setPlan] = useState<PlanKey>(firstPlan.key);
  const [date, setDate] = useState('');
  const [out, setOut] = useState('');
  const [shift, setShift] = useState(shifts[1]?.code ?? shifts[0]?.code ?? '');
  const [start, setStart] = useState('');
  const [hours, setHours] = useState(3);
  const [guests, setGuests] = useState(Math.min(2, maxGuests));
  const [sheetOpen, setSheetOpen] = useState(false);
  const [detail, setDetail] = useState<{ promo: PublicPromotion; trigger: HTMLElement | null } | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const quoteCacheRef = useRef<Map<string, LiveRoomPrice>>(new Map());
  const [liveState, setLiveState] = useState<{ key: string; data: LiveRoomPrice | null; failed: boolean } | null>(null);

  const effectivePlan: PlanKey = dayOnly ? 'dayroom' : plan;
  const meta = PLANS.find((p) => p.key === effectivePlan)!;

  // preselect a date once on the client (it depends on the current VN time, so not during server render)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only default (current time), avoids a hydration mismatch
    setDate((d) => d || defaultDate(firstPlan.kind, hourly));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const choosePlan = (key: PlanKey) => {
    if (dayOnly) return;
    const kind = PLANS.find((p) => p.key === key)!.kind;
    setPlan(key);
    setDate((d) => {
      const min = kind === 'overnight' ? defaultNightDate() : todayVn();
      if (!d || d < min) return defaultDate(kind, hourly);
      if (kind === 'hourly' && d === todayVn() && firstStart(d, hourly).length === 0) return addDays(d, 1);
      return d;
    });
  };

  const minDate = date ? (meta.kind === 'overnight' ? defaultNightDate() : todayVn()) : bookingWindow.today;
  const starts = useMemo(() => (meta.kind === 'hourly' && date ? firstStart(date, hourly) : []), [meta.kind, date, hourly]);
  const hourStart = starts.includes(start) ? start : (starts[0] ?? '');
  const outDate = out && date && out > date ? out : date ? addDays(date, 1) : '';

  const criteria: SearchCriteria | null = useMemo(() => {
    if (!date) return null;
    if (meta.kind === 'hourly') return hourStart ? { kind: 'hourly', date, start: hourStart, hours, guests } : null;
    if (meta.kind === 'dayuse') return { kind: 'dayuse', date, out: outDate, guests };
    return { kind: 'overnight', date, shift, guests };
  }, [date, meta.kind, hourStart, hours, outDate, shift, guests]);
  const stay = useMemo(() => (criteria ? toStay(criteria, shifts, {}, dayuse) : null), [criteria, shifts, dayuse]);

  const criteriaKey = useMemo(() => (criteria ? `${coreRoomId}|${JSON.stringify(criteria)}` : ''), [coreRoomId, criteria]);

  // PC-4: live Core quote fetch (debounced + cached; never calculates discounts client-side)
  useEffect(() => {
    if (!criteria || !criteriaKey) return;
    const cached = quoteCacheRef.current.get(criteriaKey);
    if (cached) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync cache hit avoids loading flash
      setLiveState({ key: criteriaKey, data: cached, failed: false });
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/guest/room-price', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ roomId: coreRoomId, ...criteria }),
          signal: ctrl.signal,
        });
        if (!res.ok) {
          if (!ctrl.signal.aborted) setLiveState({ key: criteriaKey, data: null, failed: true });
          return;
        }
        const json = (await res.json()) as { ok?: boolean; data?: LiveRoomPrice };
        if (ctrl.signal.aborted) return;
        if (json?.data) {
          quoteCacheRef.current.set(criteriaKey, json.data);
          setLiveState({ key: criteriaKey, data: json.data, failed: false });
        } else {
          setLiveState({ key: criteriaKey, data: null, failed: true });
        }
      } catch {
        if (!ctrl.signal.aborted) setLiveState({ key: criteriaKey, data: null, failed: true });
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [coreRoomId, criteria, criteriaKey]);

  const isCurrent = !!criteriaKey && liveState?.key === criteriaKey;
  const quoteLoading = !!criteriaKey && !isCurrent;
  const quoteFailed = isCurrent && liveState?.failed === true;
  const livePrice = isCurrent ? (liveState?.data?.price ?? null) : null;
  const livePlanRates = isCurrent ? (liveState?.data?.planRates ?? null) : null;

  // fallback list-price lines while loading or if Core quote is temporarily unreachable
  const nights = meta.kind === 'dayuse' && date ? Math.max(1, Math.round((Date.parse(`${outDate}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000)) : 1;
  const rate = rates[effectivePlan];
  const shiftInfo = shifts.find((s) => s.code === (stay?.shift ?? shift));
  const fallbackLines: QuoteLine[] = [];
  if (rate) {
    if (dayOnly) {
      fallbackLines.push({
        label: dict.pricePanel.nightsLine(nights, formatMoney(rate, locale)),
        amount: rate * nights,
      });
      if (extraGuest && guests > extraGuest.standardGuests) {
        const extra = guests - extraGuest.standardGuests;
        fallbackLines.push({
          label: dict.pricePanel.extraGuestsLine(extra),
          amount: extraGuest.feePerGuest * extra * nights,
          sub: `${formatMoney(extraGuest.feePerGuest, locale)}/guest${nights > 1 ? `/night × ${nights}` : ''}`,
        });
      }
    } else {
      if (meta.kind === 'overnight') fallbackLines.push({ label: `Qua đêm (ca ${shiftInfo?.label ?? ''})`, amount: rate });
      else if (meta.kind === 'dayuse') fallbackLines.push({ label: `Theo ngày (${nights} đêm)`, amount: rate * nights, sub: nights > 1 ? `${vnd(rate)}/đêm` : undefined });
      else {
        fallbackLines.push({ label: 'Combo 3h', amount: rate });
        if (hours > 3) fallbackLines.push({ label: `+${hours - 3} giờ`, amount: (hours - 3) * extraHourFee, sub: `${vnd(extraHourFee)}/giờ` });
      }
      if (extraGuest && guests > extraGuest.standardGuests) {
        const extra = guests - extraGuest.standardGuests;
        const units = meta.kind === 'dayuse' ? nights : 1;
        const from = extraGuest.standardGuests + 1;
        fallbackLines.push({
          label: `Phụ thu khách thứ ${extra > 1 ? `${from}–${guests}` : from}`,
          amount: extraGuest.feePerGuest * extra * units,
          sub: `${vnd(extraGuest.feePerGuest)}/khách${units > 1 ? `/đêm × ${units} đêm` : ''}`,
        });
      }
    }
  }
  const fallbackTotal = rate ? fallbackLines.reduce((s, l) => s + l.amount, 0) : null;

  const displayLines: QuoteLine[] = livePrice
    ? livePrice.lines.map((l, idx) => {
        if (!dayOnly) return { code: l.code, label: l.label, amount: l.amount };
        if (l.code === 'holiday_surcharge') {
          return { code: l.code, label: dict.pricePanel.holidayIncluded, amount: l.amount };
        }
        if (l.code === 'extra_guest' || (idx > 0 && /khách|guest/i.test(l.label))) {
          const extra = extraGuest ? Math.max(1, guests - extraGuest.standardGuests) : 1;
          return { code: l.code, label: dict.pricePanel.extraGuestsLine(extra), amount: l.amount };
        }
        const unitRate = Math.round(l.amount / Math.max(1, nights));
        return { code: l.code, label: dict.pricePanel.nightsLine(nights, formatMoney(unitRate, locale)), amount: l.amount };
      })
    : fallbackLines;

  const activePromo = livePrice?.promotion && livePrice.promotion.discount > 0 ? livePrice.promotion : null;
  const previewPromo = !criteria && promoRates?.[effectivePlan] && promoRates[effectivePlan]!.discount > 0 ? promoRates[effectivePlan]! : null;
  const displaySubtotal = livePrice ? livePrice.subtotal : fallbackTotal;
  const displayTotal = livePrice ? livePrice.total : previewPromo ? previewPromo.final : fallbackTotal;
  const displayOriginal = activePromo && displaySubtotal != null && displaySubtotal > (displayTotal ?? 0) ? displaySubtotal : previewPromo ? previewPromo.list : null;
  const timeLine = stay
    ? dayOnly
      ? `Check-in ${atLabelIntl(stay.checkinAt)} – Check-out ${atLabelIntl(stay.checkoutAt)}`
      : `Check-in ${atLabel(stay.checkinAt)} – Check-out ${atLabel(stay.checkoutAt)}`
    : null;

  const eligiblePromos = useMemo(() => (dayOnly ? promos.filter(isDayusePromo) : promos), [dayOnly, promos]);
  const promoById = useMemo(() => new Map(eligiblePromos.map((p) => [p.id, p])), [eligiblePromos]);
  const localizeAppliedName = (id: string | null, fallbackName: string) => {
    if (!dayOnly) return fallbackName;
    const found = id ? promoById.get(id) : undefined;
    return found ? localizePromoName(found, locale) : 'Direct booking discount';
  };

  // promotion stamps for terms popup — strictly follow Core's applied promotions for the selected stay
  const appliedPromoIds = useMemo(() => {
    if (!activePromo) return null;
    const ids = activePromo.stack?.length ? activePromo.stack.map((x) => x.id) : activePromo.id ? [activePromo.id] : [];
    return new Set(ids);
  }, [activePromo]);

  const stamps = useMemo(() => {
    if (!criteria || !stay) return [] as { promo: PublicPromotion; cov: Coverage }[];
    if (quoteLoading) return [] as { promo: PublicPromotion; cov: Coverage }[];
    const today = todayVn();
    if (isCurrent && livePrice) {
      if (!appliedPromoIds || appliedPromoIds.size === 0) return [] as { promo: PublicPromotion; cov: Coverage }[];
      return eligiblePromos
        .filter((promo) => appliedPromoIds.has(promo.id))
        .map((promo) => ({ promo, cov: promoCoverage(promo, { kind: criteria.kind, date: criteria.date, out: criteria.out, checkinAt: stay.checkinAt, today, promoNightly }) }))
        .filter((s) => s.cov.state !== 'none')
        .slice(0, MAX_STAMPS);
    }
    if (!quoteFailed) return [] as { promo: PublicPromotion; cov: Coverage }[];
    return eligiblePromos
      .map((promo) => ({ promo, cov: promoCoverage(promo, { kind: criteria.kind, date: criteria.date, out: criteria.out, checkinAt: stay.checkinAt, today, promoNightly }) }))
      .filter((s) => s.cov.state !== 'none')
      .slice(0, MAX_STAMPS);
  }, [criteria, stay, quoteLoading, isCurrent, livePrice, appliedPromoIds, quoteFailed, eligiblePromos, promoNightly]);

  const whenLabel = criteria
    ? dayOnly
      ? `${dm(date)} → ${dm(outDate)} · ${nights} ${nights === 1 ? 'night' : 'nights'}`
      : meta.kind === 'overnight'
        ? `Đêm ${dm(date)} · ${shiftInfo?.label ?? ''}`
        : meta.kind === 'hourly'
          ? `${dm(date)} · ${hourStart} · ${hours} giờ`
          : `${dm(date)} → ${dm(outDate)} · ${nights} đêm`
    : dayOnly
      ? dict.pricePanel.selectDatesHint
      : 'Chọn thời gian lưu trú';

  // bottom sheet: Esc closes (unless the promotion dialog is on top), no page scroll behind it, focus moves into it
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

  const openDetail = useCallback((promo: PublicPromotion, e: React.MouseEvent<HTMLButtonElement>) => setDetail({ promo, trigger: e.currentTarget }), []);
  const closeDetail = useCallback(() => setDetail(null), []);

  const coverageText = (cov: Coverage) =>
    dayOnly
      ? cov.state === 'all'
        ? dict.pricePanel.coverageAll
        : dict.pricePanel.coveragePartial(cov.qualifying.length, cov.nights.length)
      : cov.state === 'all'
        ? 'Thời gian bạn chọn được áp dụng ưu đãi cho mọi ngày'
        : `Thời gian bạn chọn được áp dụng ưu đãi một phần (${cov.qualifying.length}/${cov.nights.length} đêm: ${cov.qualifying.map(dm).join(', ')})`;

  const hasPromo = !!activePromo || (!criteria && !!previewPromo);
  const hasHolidaySurcharge = !hasPromo && !quoteLoading && !!livePrice && livePrice.holidaySurcharge > 0;
  const hintText = dayOnly
    ? hasPromo
      ? 'Promo rate'
      : quoteLoading
        ? 'Calculating…'
        : hasHolidaySurcharge
          ? dict.pricePanel.holidayIncluded
          : 'Standard rate'
    : hasPromo
      ? 'Giá sau ưu đãi'
      : quoteLoading
        ? 'Đang tính giá…'
        : hasHolidaySurcharge
          ? 'Đã gồm phụ thu lễ'
          : 'Giá niêm yết';

  const unitLabel = dayOnly
    ? displayTotal != null && criteria
      ? ` ${dict.pricePanel.totalUnit}`
      : ` / ${dict.pricePanel.nightUnit}`
    : displayTotal != null && criteria
      ? ' tổng'
      : ` / ${meta.unit}`;

  const body = (prefix: string) => (
    <div className="rp-body">
      <div className="rp-head">
        <div className="rp-price" aria-live="polite">
          {displayOriginal != null && <s className="rp-orig">{fmt(displayOriginal)}</s>}
          <strong>{displayTotal != null ? fmt(displayTotal) : rate ? fmt(rate) : dayOnly ? 'Contact us' : 'Liên hệ'}</strong>
          <span className="rp-unit">{unitLabel}</span>
        </div>
        <span className={`rp-hint${hasPromo ? ' is-promo' : ''}`}>{hintText}</span>
      </div>

      {dayOnly ? (
        <div className="rp-daystay-chip" role="note">
          {dict.pricePanel.dailyStayBadge}
        </div>
      ) : (
        <div className="rp-plans" role="radiogroup" aria-label="Hình thức thuê">
          {PLANS.map((p) => {
            const pp = criteria ? (isCurrent ? livePlanRates?.[p.key] ?? null : null) : (promoRates?.[p.key] ?? null);
            const hasPlanDiscount = !!pp && pp.discount > 0 && pp.list > pp.final;
            const planPrice = hasPlanDiscount ? pp.final : (pp?.list ?? rates[p.key]);
            const planOrig = hasPlanDiscount ? pp.list : null;
            return (
              <button
                key={p.key}
                type="button"
                role="radio"
                aria-checked={effectivePlan === p.key}
                className={`rp-plan${effectivePlan === p.key ? ' is-active' : ''}`}
                disabled={!rates[p.key]}
                onClick={() => choosePlan(p.key)}
              >
                <span>{p.label}</span>
                <small>
                  {planOrig != null && <s className="rp-plan-orig">{vnd(planOrig)}</s>}
                  {planPrice ? vnd(planPrice) : '—'}
                </small>
              </button>
            );
          })}
        </div>
      )}

      <div className="rp-fields">
        <label className="rp-field rp-field-half">
          <span>{dayOnly ? dict.pricePanel.checkinLabel : meta.kind === 'overnight' ? 'Đêm' : 'Nhận phòng'}</span>
          <input id={`${prefix}-date`} type="date" value={date} min={minDate} max={bookingWindow.maxDate} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        {!dayOnly && meta.kind === 'overnight' && (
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
            <span>{dayOnly ? dict.pricePanel.checkoutLabel : 'Trả phòng'}</span>
            <input type="date" value={outDate} min={date ? addDays(date, 1) : minDate} max={bookingWindow.maxDate} onChange={(e) => setOut(e.target.value)} />
          </label>
        )}
        {!dayOnly && meta.kind === 'hourly' && (
          <>
            <label className="rp-field rp-field-quarter">
              <span>Giờ</span>
              <select value={hourStart} onChange={(e) => setStart(e.target.value)} disabled={!date || starts.length === 0}>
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
          <span>{dayOnly ? dict.pricePanel.guestsLabel : 'Khách'}</span>
          <select value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
            {Array.from({ length: maxGuests }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {dayOnly ? dict.pricePanel.guestCount(n) : `${n} khách`}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="rp-quote" aria-live="polite">
        {!criteria ? (
          <p className="rp-muted">
            {dayOnly ? dict.pricePanel.selectDatesHint : date && meta.kind === 'hourly' ? 'Hôm nay đã hết giờ nhận combo, bạn chọn ngày khác nhé.' : 'Chọn thời gian để xem giá.'}
          </p>
        ) : !rate ? (
          <p className="rp-muted">{dayOnly ? dict.pricePanel.contactForQuoteHint : 'Nhắn Home để được báo giá hình thức này.'}</p>
        ) : (
          <ul className="rp-lines">
            {displayLines.map((l, i) => (
              <li key={`${l.label}-${i}`}>
                <div className="rp-line-main">
                  <span>{l.label}</span>
                  {l.code !== 'holiday_surcharge' && <span>{fmt(l.amount)}</span>}
                </div>
                {l.sub && <small className="rp-line-sub">{l.sub}</small>}
                {i === 0 && timeLine && <small className="rp-line-time">{timeLine}</small>}
              </li>
            ))}
            {activePromo &&
              (activePromo.stack && activePromo.stack.length > 1 ? (
                activePromo.stack.map((part) => (
                  <li key={part.id} className="rp-line-discount">
                    <div className="rp-line-main">
                      <span>{localizeAppliedName(part.id, part.name)}</span>
                      <span>−{fmt(part.discount)}</span>
                    </div>
                  </li>
                ))
              ) : (
                <li className="rp-line-discount">
                  <div className="rp-line-main">
                    <span>{localizeAppliedName(activePromo.id, activePromo.name)}</span>
                    <span>−{fmt(activePromo.discount)}</span>
                  </div>
                  {activePromo.appliedNights != null && activePromo.totalNights != null && activePromo.appliedNights < activePromo.totalNights && (
                    <small className="rp-line-sub">
                      {dayOnly
                        ? dict.pricePanel.appliedNightsSub(activePromo.appliedNights, activePromo.totalNights)
                        : `Áp dụng ${activePromo.appliedNights}/${activePromo.totalNights} đêm`}
                    </small>
                  )}
                </li>
              ))}
            <li className="rp-line-total">
              <div className="rp-line-main">
                <span>
                  {dayOnly
                    ? activePromo
                      ? dict.pricePanel.totalAfterPromo
                      : dict.pricePanel.estimatedTotal
                    : activePromo
                      ? 'Tổng sau ưu đãi'
                      : 'Tổng tạm tính'}
                </span>
                <span>{fmt(displayTotal!)}</span>
              </div>
            </li>
          </ul>
        )}
      </div>

      {stamps.length > 0 && (
        <div className="rp-stamps">
          {stamps.map(({ promo, cov }) => (
            <div key={promo.id} className="rp-stamp-wrap">
              <div className="rp-stamp">
                <span className="rp-stamp-off">{discountText(promo, locale)}</span>
                <span className="rp-stamp-text">
                  <span className="rp-stamp-kicker">{dayOnly ? dict.pricePanel.promoKicker : 'Ưu đãi'}</span>
                  <strong className="rp-stamp-name">{localizePromoName(promo, locale)}</strong>
                  <button type="button" className="rp-stamp-more" onClick={(e) => openDetail(promo, e)} aria-haspopup="dialog">
                    {dayOnly ? dict.pricePanel.viewDetails : 'Xem chi tiết'}
                  </button>
                </span>
              </div>
              <p className={`rp-stamp-cov is-${cov.state}`}>{coverageText(cov)}</p>
            </div>
          ))}
        </div>
      )}

      <div className="rp-book">
        {hasPromo || stamps.length > 0 ? (
          <div className="rp-book-promo-cta">
            <p className="rp-book-promo-lead">{dayOnly ? dict.pricePanel.bookPromoLead : 'Nhắn tin đặt ngay để giữ phòng với giá ưu đãi!'}</p>
            <p className="rp-book-promo-sub">
              {dayOnly
                ? quoteFailed
                  ? dict.pricePanel.quoteFallbackNote
                  : dict.pricePanel.systemPriceNote
                : quoteFailed
                  ? 'Hiện đang hiển thị giá niêm yết — hãy liên hệ Home để kiểm tra lịch trống và giá chính xác nhé.'
                  : SYSTEM_PRICE_NOTE}
            </p>
          </div>
        ) : (
          <>
            <p className="rp-book-title">{dayOnly ? dict.pricePanel.bookTitle : 'Nhắn tin đặt phòng'}</p>
            <p className="rp-disclaimer">
              {dayOnly
                ? quoteFailed
                  ? dict.pricePanel.quoteFallbackNote
                  : dict.pricePanel.systemPriceNote
                : quoteFailed
                  ? 'Hiện đang hiển thị giá niêm yết — hãy liên hệ Home để kiểm tra lịch trống và giá chính xác nhé.'
                  : SYSTEM_PRICE_NOTE}
            </p>
          </>
        )}

        {dayOnly ? (
          <>
            <a className="rp-msg-btn is-whatsapp rp-msg-primary-wa" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" data-track="whatsapp_click" aria-label="Chat on WhatsApp to book">
              <WhatsAppIcon size={20} />
              <span>{dict.pricePanel.primaryWhatsappCta}</span>
            </a>
            <div className="rp-msg">
              <a className="rp-msg-btn is-messenger" href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" data-track="messenger_click" aria-label="Message Every Inn on Messenger">
                <MessengerIcon size={20} />
                <span>Messenger</span>
              </a>
              <a className="rp-msg-btn is-ig" href={IG_URL} target="_blank" rel="noopener noreferrer" data-track="instagram_click" aria-label="Message Every Inn on Instagram">
                <IgIcon />
                <span>Instagram</span>
              </a>
            </div>
          </>
        ) : (
          <div className="rp-msg">
            <a className="rp-msg-btn is-zalo" href={ZALO_URL} target="_blank" rel="noopener noreferrer" data-track="zalo_click" aria-label="Nhắn Home qua Zalo (mở tab mới)">
              <ZaloIcon size={20} />
              <span>Zalo</span>
            </a>
            <a className="rp-msg-btn is-whatsapp" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" data-track="whatsapp_click" aria-label="Nhắn Home qua WhatsApp (mở tab mới)">
              <WhatsAppIcon size={20} />
              <span>WhatsApp</span>
            </a>
            <a className="rp-msg-btn is-messenger" href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" data-track="messenger_click" aria-label="Nhắn Home qua Messenger (mở tab mới)">
              <MessengerIcon size={20} />
              <span>Messenger</span>
            </a>
            <a className="rp-msg-btn is-ig" href={IG_URL} target="_blank" rel="noopener noreferrer" data-track="instagram_click" aria-label="Nhắn Home qua Instagram (mở tab mới)">
              <IgIcon />
              <span>Instagram</span>
            </a>
          </div>
        )}

        <a className="rp-call-direct" href={HOTLINE_TEL} data-track="phone_click" aria-label={`${dayOnly ? dict.pricePanel.directCallPrefix : 'Gọi trực tiếp Every Inn'} ${HOTLINE}`}>
          <PhoneIcon size={15} />
          <span>{dayOnly ? dict.pricePanel.directCallPrefix : 'Gọi trực tiếp'}: <strong>{HOTLINE}</strong></span>
        </a>
        {dayOnly ? <PriceNotes locale={locale} /> : <PriceNotes />}
        {!dayOnly && (
          <span className="rp-soon" aria-disabled="true">
            ⚡ Đặt ngay trên web — sắp ra mắt
          </span>
        )}
      </div>

      <ul className="rp-notes">
        {!dayOnly && <li>Giờ tiếp theo: +{vnd(extraHourFee)}/giờ</li>}
        {extraGuest && maxGuests > extraGuest.standardGuests && (
          <li>
            {dayOnly
              ? dict.pricePanel.extraGuestRule(extraGuest.standardGuests + 1, formatMoney(extraGuest.feePerGuest, locale))
              : `Từ khách thứ ${extraGuest.standardGuests + 1}: +${vnd(extraGuest.feePerGuest)}/khách`}
          </li>
        )}
        <li>{dayOnly ? dict.pricePanel.selfCheckinNote : 'Tự nhận phòng 24/7'}</li>
      </ul>
    </div>
  );

  return (
    <>
      {/* desktop: sticky card in the right column */}
      <aside className="right-sidebar rp-aside" aria-label={dayOnly ? `Rates for ${roomLabel}` : `Giá ${roomLabel}`}>
        <div className="rp-card">{body(`${uid}-d`)}</div>
      </aside>

      {/* phones / tablets: bottom bar + sheet */}
      <div className="rp-bar" role="region" aria-label={dayOnly ? `Rates for ${roomLabel}` : `Giá ${roomLabel}`}>
        <button type="button" className="rp-bar-info" onClick={() => setSheetOpen(true)} aria-haspopup="dialog">
          <span className="rp-bar-price">
            {displayOriginal != null && <s className="rp-orig">{fmt(displayOriginal)}</s>}
            <strong>{displayTotal != null ? fmt(displayTotal) : rate ? fmt(rate) : dayOnly ? 'Contact us' : 'Liên hệ'}</strong>
            <small>{unitLabel}</small>
          </span>
          <span className="rp-bar-when">{whenLabel}</span>
        </button>
        <button type="button" className="rp-cta rp-bar-cta" onClick={() => setSheetOpen(true)} aria-haspopup="dialog">
          {(hasPromo || stamps.length > 0) && <span className="rp-bar-badge">{dayOnly ? dict.pricePanel.mobilePromoChip : '🎁 Có ưu đãi'}</span>}
          {dayOnly ? dict.pricePanel.mobileViewPriceCta : 'Xem giá & ưu đãi'}
        </button>
      </div>

      {sheetOpen && (
        <div className="rp-sheet-wrap" onClick={() => setSheetOpen(false)}>
          <div className="rp-sheet" role="dialog" aria-modal="true" aria-label={dayOnly ? `Rates for ${roomLabel}` : `Giá ${roomLabel}`} onClick={(e) => e.stopPropagation()}>
            <div className="rp-sheet-head">
              <span className="rp-sheet-grip" aria-hidden="true" />
              <h2>{dayOnly ? roomLabel : `Giá ${roomLabel}`}</h2>
              <button ref={closeRef} type="button" className="rp-sheet-close" onClick={() => setSheetOpen(false)} aria-label={dayOnly ? dict.promos.termsClose : 'Đóng'}>
                ✕
              </button>
            </div>
            {body(`${uid}-m`)}
          </div>
        </div>
      )}

      {detail && <PromoDetailDialog promo={detail.promo} onClose={closeDetail} returnFocus={detail.trigger} locale={locale} />}
    </>
  );
}
