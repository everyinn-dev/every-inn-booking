import type { PublicPromotion, StorefrontCampaign } from "@/shared/booking-kit/types";
import { vnd } from "@/shared/booking-kit/format";
import { DEFAULT_LOCALE, formatMoney, isDayStayOnlyLocale } from "@/i18n/locales";
import { getDictionary } from "@/i18n/dictionaries";

const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

function hasViDiacritics(text: string): boolean {
  return /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text);
}

/**
 * True if a public promotion applies to Daily Stay ('dayuse', 15:00 – 12:00) on at least one allowed weekday.
 * Non-Vietnamese pages sell Daily Stay ONLY, so hourly/overnight-only promotions are excluded everywhere on /[locale].
 */
export function isDayusePromo(p: PublicPromotion): boolean {
  const types = p.applicableBookingTypes ?? [];
  if (types.length > 0 && !types.includes("dayuse")) return false;
  const baseDays = p.applicableDaysOfWeek && p.applicableDaysOfWeek.length > 0 ? p.applicableDaysOfWeek : [0, 1, 2, 3, 4, 5, 6];
  const rules = p.exclusionRules ?? [];
  return baseDays.some((d) => !rules.some((r) => r.days.includes(d) && (r.bookingTypes.length === 0 || r.bookingTypes.includes("dayuse"))));
}

export function allowedDayuseDays(p: PublicPromotion): number[] {
  const baseDays = p.applicableDaysOfWeek && p.applicableDaysOfWeek.length > 0 ? p.applicableDaysOfWeek : [0, 1, 2, 3, 4, 5, 6];
  const rules = p.exclusionRules ?? [];
  return baseDays.filter((d) => !rules.some((r) => r.days.includes(d) && (r.bookingTypes.length === 0 || r.bookingTypes.includes("dayuse"))));
}

export function formatWeekdaysEn(days: readonly number[]): string {
  const set = [...new Set(days)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b);
  if (set.length === 0 || set.length >= 7) return "Every day";
  const runs: number[][] = [];
  for (const d of set) {
    const last = runs.at(-1);
    if (last && last.at(-1) === d - 1) last.push(d);
    else runs.push([d]);
  }
  return runs.map((r) => (r.length >= 3 ? `${DOW_EN[r[0]!]} – ${DOW_EN[r.at(-1)!]}` : r.map((d) => DOW_EN[d]).join(", "))).join(", ");
}

export function localizedDiscountBadge(p: Pick<PublicPromotion, "discountType" | "discountValue">, locale: string = DEFAULT_LOCALE): string {
  if (p.discountType === "percentage") return `−${p.discountValue}%`;
  return `−${locale === DEFAULT_LOCALE ? vnd(p.discountValue) : formatMoney(p.discountValue, locale)}`;
}

export function localizedDiscountSummary(
  p: Pick<PublicPromotion, "discountType" | "discountValue" | "maxDiscountAmount">,
  locale: string = DEFAULT_LOCALE,
): string {
  if (locale === DEFAULT_LOCALE) {
    const cap = p.discountType === "percentage" && p.maxDiscountAmount ? ` (tối đa ${vnd(p.maxDiscountAmount)})` : "";
    return p.discountType === "percentage" ? `Giảm ${p.discountValue}%${cap}` : `Giảm ${vnd(p.discountValue)}`;
  }
  const cap = p.discountType === "percentage" && p.maxDiscountAmount ? ` (up to ${formatMoney(p.maxDiscountAmount, locale)})` : "";
  return p.discountType === "percentage" ? `${p.discountValue}% off${cap}` : `${formatMoney(p.discountValue, locale)} off`;
}

export function localizePromoName(p: PublicPromotion, locale: string = DEFAULT_LOCALE): string {
  if (!isDayStayOnlyLocale(locale)) return p.name;
  const custom = p.translations?.[locale]?.name?.trim();
  if (custom) return custom;
  if (!hasViDiacritics(p.name) && !/\b(giảm|phòng|đêm|ưu đãi|cuối năm|khai trương)\b/i.test(p.name)) {
    return p.name;
  }
  const off = p.discountType === "percentage" ? `${p.discountValue}% Off` : `Save ${formatMoney(p.discountValue, locale)}`;
  if (typeof p.minNights === "number" && p.minNights > 1) {
    return `Stay ${p.minNights}+ Nights — ${off}`;
  }
  return `${off} Daily Stay`;
}

export function localizePromoDescription(p: PublicPromotion, locale: string = DEFAULT_LOCALE): string | null {
  if (!isDayStayOnlyLocale(locale)) return p.description;
  const custom = p.translations?.[locale]?.description?.trim();
  if (custom) return custom;
  return null;
}

function periodEn(from?: string | null, to?: string | null): string | null {
  if (from && to) return `${dmy(from)} – ${dmy(to)}`;
  if (from) return `From ${dmy(from)}`;
  if (to) return `Through ${dmy(to)}`;
  return null;
}

export function localizePromoTermsRows(p: PublicPromotion, locale: string = DEFAULT_LOCALE): { label: string; value: string }[] {
  if (!isDayStayOnlyLocale(locale)) return [];
  const rows: { label: string; value: string }[] = [];
  const when = periodEn(p.startDate, p.endDate);
  if (when) rows.push({ label: "Stay dates", value: when });
  rows.push({ label: "Stay type", value: "Daily Stay (Check-in 15:00 – Check-out 12:00)" });
  const days = allowedDayuseDays(p);
  if (days.length > 0 && days.length < 7) {
    rows.push({ label: "Valid days", value: DOW_ORDER.filter((d) => days.includes(d)).map((d) => DOW_EN[d]).join(", ") });
  }
  if (typeof p.minNights === "number" && p.minNights > 1) {
    rows.push({ label: "Minimum stay", value: `${p.minNights} nights` });
  }
  if (p.blackoutDates && p.blackoutDates.length > 0) {
    rows.push({ label: "Excluded dates", value: [...p.blackoutDates].sort().map(dmy).join(", ") });
  }
  if (typeof p.minOrderAmount === "number" && p.minOrderAmount > 0) {
    rows.push({ label: "Minimum room subtotal", value: formatMoney(p.minOrderAmount, locale) });
  }
  const booking = periodEn(p.bookingWindowStart, p.bookingWindowEnd);
  if (booking) rows.push({ label: "Booking window", value: booking });
  return rows;
}

function autoDayuseLines(promos: readonly PublicPromotion[], locale: string): string[] {
  const groups = new Map<string, PublicPromotion[]>();
  for (const p of promos) {
    const k = `${p.discountType}:${p.discountValue}:${p.maxDiscountAmount ?? ""}:${p.minNights ?? 1}`;
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const lines: string[] = [];
  for (const ps of groups.values()) {
    const p = ps[0]!;
    const allowedSets = new Set(
      ps.map((x) => {
        const d = allowedDayuseDays(x);
        return d.length >= 7 ? "" : formatWeekdaysEn(d);
      }),
    );
    const daysText = allowedSets.size === 1 ? [...allowedSets][0]! : "";
    const off = p.discountType === "percentage" ? `${p.discountValue}%` : formatMoney(p.discountValue, locale);
    const cap = p.discountType === "percentage" && p.maxDiscountAmount ? ` (up to ${formatMoney(p.maxDiscountAmount, locale)})` : "";
    const head =
      typeof p.minNights === "number" && p.minNights > 1
        ? `Stay ${p.minNights}+ nights: ${off} off${cap}`
        : `${off} off daily room rates${cap}`;
    lines.push(daysText ? `${head} · ${daysText}` : head);
  }
  return lines.slice(0, 6);
}

function computeHeadline(promos: readonly PublicPromotion[]): StorefrontCampaign["headline"] {
  const pct = [...promos].filter((p) => p.discountType === "percentage").sort((a, b) => b.discountValue - a.discountValue)[0];
  if (pct) return { discountType: "percentage", discountValue: pct.discountValue, text: `-${pct.discountValue}%` };
  const amt = [...promos].filter((p) => p.discountType === "fixed_amount").sort((a, b) => b.discountValue - a.discountValue)[0];
  if (!amt) return null;
  const short = amt.discountValue % 1000 === 0 && amt.discountValue < 1_000_000 ? `${amt.discountValue / 1000}K` : `${amt.discountValue.toLocaleString("en-US")}₫`;
  return { discountType: "fixed_amount", discountValue: amt.discountValue, text: `-${short}` };
}

/**
 * MKT-3b: Filters and localizes Storefront campaigns for international (`locale !== 'vi'`) pages:
 *  - Drops hourly/overnight-only promotions and hides campaigns that have 0 dayuse promotions;
 *  - Prefers Admin's `campaign.translations[locale]` (`title` + `lines`), falling back to clean dayuse-only English lines;
 *  - Rebuilds `promotions[].terms` and `generalTerms` in the target locale without any hourly/overnight wording.
 */
export function filterAndLocalizeCampaigns(
  campaigns: readonly StorefrontCampaign[],
  publicPromotions: readonly PublicPromotion[],
  locale: string = DEFAULT_LOCALE,
): StorefrontCampaign[] {
  if (!isDayStayOnlyLocale(locale)) return [...campaigns];
  const dict = getDictionary(locale);
  const byId = new Map(publicPromotions.map((p) => [p.id, p]));

  const out: StorefrontCampaign[] = [];
  for (const c of campaigns) {
    const dayPromos = c.promotionIds
      .map((id) => byId.get(id))
      .filter((p): p is PublicPromotion => p !== undefined && isDayusePromo(p));

    if (dayPromos.length === 0) continue;

    const tr = c.translations?.[locale];
    const customTitle = tr?.title?.trim();
    const fallbackTitle = !hasViDiacritics(c.title) && c.title.trim() ? c.title : dict.promos.defaultCardTitle;
    const title = customTitle || fallbackTitle;
    const lines = tr?.lines && tr.lines.length > 0 ? tr.lines : autoDayuseLines(dayPromos, locale);

    const starts = dayPromos.map((p) => p.startDate ?? null);
    const ends = dayPromos.map((p) => p.endDate ?? null);
    const startDate = starts.includes(null) ? null : ([...starts].filter((x): x is string => Boolean(x)).sort()[0] ?? null);
    const endDate = ends.includes(null) ? null : ([...ends].filter((x): x is string => Boolean(x)).sort().at(-1) ?? null);

    const localizedPromos = dayPromos.map((p) => {
      const rows = localizePromoTermsRows(p, locale);
      const terms = rows.map((r) => `${r.label}: ${r.value}`);
      if (p.isStackableWithHoliday === false) {
        terms.push("Not valid on Public Holidays");
      }
      return {
        id: p.id,
        name: localizePromoName(p, locale),
        discountText: localizedDiscountSummary(p, locale),
        terms,
      };
    });

    const generalTerms = [
      "Discount applies to room rates only; excludes extra guest or holiday surcharges.",
      "Multi-night stays: discounts apply to qualifying nights in your stay.",
    ];

    out.push({
      ...c,
      title,
      lines,
      startDate,
      endDate,
      headline: computeHeadline(dayPromos),
      promotionIds: dayPromos.map((p) => p.id),
      promotions: localizedPromos,
      generalTerms,
    });
  }
  return out;
}
