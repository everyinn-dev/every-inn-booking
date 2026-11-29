/**
 * data/pricing.ts
 * ─────────────────────────────────────────────────────────────────────────
 * 🎛️  PRICE MANAGER — Edit this file to change ALL pricing on the website.
 *     No other code changes are needed.
 * ─────────────────────────────────────────────────────────────────────────
 */

/** MP-4: premier = Every Inn Cầm Bá Thước; shown only when BRANCH2_ENABLED (see data/branches.ts). */
export type RoomClassKey = 'haven' | 'signature' | 'premier';

// ── BASE PRICES ────────────────────────────────────────────────────────────
// Standard prices before any promotion. Edit to update base rates.
export const BASE_PRICES: Record<RoomClassKey, Record<string, number>> = {
  haven: {
    combo3h:   369_000, // Combo 3 giờ
    overnight: 569_000, // Qua đêm  (21:00 → 09:00 hôm sau)
    dayroom:   669_000, // Phòng ngày (15:00 → 12:00 hôm sau)
  },
  signature: {
    combo3h:   389_000,
    overnight: 649_000,
    dayroom:   799_000,
  },
  premier: {
    combo3h:   409_000,
    overnight: 689_000,
    dayroom:   889_000,
  },
};

// Extra-hour add-on (applies to all rooms)
export const EXTRA_HOUR_FEE = 60_000; // per hour

// ── PRICE MANAGER ──────────────────────────────────────────────────────────
export const PRICE_MANAGER = {
  promo: {
    enabled: true,
    label: 'Ưu đãi cuối năm',
    badgeText: '-15%',
    days: [0, 1, 2, 3, 4, 5], // Chủ Nhật đến Thứ Sáu (Thứ 7 không áp dụng)
    startsOn: '2026-10-06' as string | null,
    endsOn: '2026-12-14' as string | null, // Gia hạn đến hết 14/12
    mode: 'percent_off' as 'percent_off' | 'percent_up' | 'manual' | 'none',
    percentValue: 15,
    percentByClass: {
      haven: 15,     // Giảm 15% hạng Haven
      signature: 15, // Giảm 15% hạng Signature
      premier: 0,    // Premier: không áp dụng ưu đãi landing (ưu đãi Premier tạo trên hệ thống)
    } as Record<RoomClassKey, number>,
    badgeTextByClass: {
      haven: '-15%',
      signature: '-15%',
      premier: '',
    } as Record<RoomClassKey, string>,
    // Các ngày Lễ không áp dụng giảm giá (định dạng YYYY-MM-DD)
    holidays: [
      '2026-11-22',
      '2026-11-23',
      '2026-11-24',
    ] as string[],
    // Loại trừ giảm giá theo thứ: Chủ nhật (0) không giảm phòng giờ ('combo3h'); Thứ 6 (5) không giảm phòng ngày ('dayroom')
    dayExclusions: {
      0: ['combo3h'],
      5: ['dayroom'],
    } as Record<number, string[]>,
    manualPrices: {
      haven: {
        combo3h:   null as number | null,
        overnight: null as number | null,
        dayroom:   null as number | null,
      },
      signature: {
        combo3h:   null as number | null,
        overnight: null as number | null,
        dayroom:   null as number | null,
      },
      premier: {
        combo3h:   null as number | null,
        overnight: null as number | null,
        dayroom:   null as number | null,
      },
    },
  },
  specialDeal: {
    enabled: true,
    label: 'Đặt từ 3 đêm giảm thêm 100.000đ',
    emoji: '🔥',
    appliesTo: ['overnight', 'dayroom'],
    minUnits: 3,
    flatOff: 100_000,
    startsOn: '2026-10-06' as string | null,
    endsOn: '2026-12-31' as string | null, // Gia hạn đến hết 31/12
    // Các ngày Lễ không áp dụng giảm giá
    holidays: [
      '2026-11-22',
      '2026-11-23',
      '2026-11-24',
    ] as string[],
  },
};

// ── HELPERS ────────────────────────────────────────────────────────────────

const VI_DAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

/** Round to the nearest 1.000đ: ≥ 500đ rounds up, < 500đ rounds down. Integer math, so no float drift. */
export const roundToThousand = (n: number): number => Math.floor((n + 500) / 1000) * 1000;

export const fmtVND = (n: number) => n.toLocaleString('vi-VN') + 'đ';

export const getDayName = (date: Date) => VI_DAYS[date.getDay()];

export const formatYMD = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function isSpecialDealActive(date: Date = new Date()): boolean {
  const { specialDeal } = PRICE_MANAGER;
  if (!specialDeal.enabled) return false;
  if (specialDeal.startsOn) {
    const start = new Date(specialDeal.startsOn + 'T00:00:00+07:00');
    if (date < start) return false;
  }
  if (specialDeal.endsOn) {
    const expiry = new Date(specialDeal.endsOn + 'T23:59:59+07:00');
    if (date > expiry) return false;
  }
  const ymd = formatYMD(date);
  if (specialDeal.holidays && specialDeal.holidays.includes(ymd)) {
    return false;
  }
  return true;
}

export interface EffectivePrices {
  isSale: boolean;
  prices: Record<string, number>;
  original: Record<string, number> | null;
  label: string;
  badgeText: string;
  reason: 'promo' | 'manual_override' | 'base' | 'expired' | 'day_excluded' | 'holiday_excluded';
}

export function getEffectivePrices(classKey: RoomClassKey, date: Date = new Date()): EffectivePrices {
  const base = { ...BASE_PRICES[classKey] };
  const { promo } = PRICE_MANAGER;

  if (!promo.enabled || promo.mode === 'none') {
    return { isSale: false, prices: base, original: null, label: '', badgeText: '', reason: 'base' };
  }

  if (promo.startsOn) {
    const start = new Date(promo.startsOn + 'T00:00:00+07:00');
    if (date < start) {
      return { isSale: false, prices: base, original: null, label: '', badgeText: '', reason: 'base' };
    }
  }

  if (promo.endsOn) {
    const expiry = new Date(promo.endsOn + 'T23:59:59+07:00');
    if (date > expiry) {
      return { isSale: false, prices: base, original: null, label: '', badgeText: '', reason: 'expired' };
    }
  }

  const ymd = formatYMD(date);
  if (promo.holidays && promo.holidays.includes(ymd)) {
    return { isSale: false, prices: base, original: null, label: '', badgeText: '', reason: 'holiday_excluded' };
  }

  if (!promo.days.includes(date.getDay())) {
    return { isSale: false, prices: base, original: null, label: '', badgeText: '', reason: 'day_excluded' };
  }

  const percent = promo.percentByClass?.[classKey] ?? promo.percentValue ?? 0;
  const dayOfWeek = date.getDay();
  const excludedTypesToday = promo.dayExclusions?.[dayOfWeek] ?? [];
  let promoPrice: Record<string, number> = {};

  if (promo.mode === 'percent_off') {
    promoPrice = Object.fromEntries(
      Object.entries(base).map(([k, v]) => [
        k,
        excludedTypesToday.includes(k) ? v : roundToThousand((v * (100 - percent)) / 100),
      ])
    );
  } else if (promo.mode === 'percent_up') {
    promoPrice = Object.fromEntries(
      Object.entries(base).map(([k, v]) => [
        k,
        excludedTypesToday.includes(k) ? v : roundToThousand((v * (100 + percent)) / 100),
      ])
    );
  } else if (promo.mode === 'manual') {
    const manual = (promo.manualPrices[classKey] as Record<string, number | null>) ?? {};
    promoPrice = Object.fromEntries(
      Object.entries(base).map(([k, v]) => [
        k,
        excludedTypesToday.includes(k) ? v : (manual[k] ?? v),
      ])
    );
  }

  const hasChange = Object.entries(promoPrice).some(([k, v]) => v !== base[k]);
  const badgeText = promo.badgeTextByClass?.[classKey] ?? (percent > 0 ? `-${percent}%` : promo.badgeText);
  const effectiveLabel = date.getMonth() === 9 ? 'Ưu đãi tháng 10' : promo.label;

  return {
    isSale: hasChange,
    prices: promoPrice,
    original: hasChange ? base : null,
    label: effectiveLabel,
    badgeText: hasChange ? badgeText : '',
    reason: hasChange ? 'promo' : 'base',
  };
}

export function getCheapestPrice(classKey: RoomClassKey, date: Date = new Date()) {
  const { prices } = getEffectivePrices(classKey, date);
  return Math.min(...Object.values(prices));
}
