import { fmtVND } from "@/data/pricing";

export const DEFAULT_LOCALE = "vi" as const;

export interface LocaleDefinition {
  code: string;
  label: string;
  nativeLabel: string;
  short: string;
  flag: string;
  htmlLang: string;
  ogLocale: string;
  hreflang: string;
  active: boolean;
}

/**
 * MKT-3b: Central extensible locale registry (Airbnb-style).
 * - 'vi' is the default locale served at '/'.
 * - Non-default locales ('en' active today; 'ko', 'ja' pre-registered for future expansion)
 *   are served under '/[locale]' and ALWAYS enforce Day-Stay-Only ('dayuse' 15:00 – 12:00) rules.
 */
export const LOCALE_REGISTRY: readonly LocaleDefinition[] = [
  {
    code: "vi",
    label: "Vietnamese",
    nativeLabel: "Tiếng Việt",
    short: "VI",
    flag: "🇻🇳",
    htmlLang: "vi",
    ogLocale: "vi_VN",
    hreflang: "vi-VN",
    active: true,
  },
  {
    code: "en",
    label: "English",
    nativeLabel: "English",
    short: "EN",
    flag: "🇬🇧",
    htmlLang: "en",
    ogLocale: "en_US",
    hreflang: "en",
    active: true,
  },
  {
    code: "ko",
    label: "Korean",
    nativeLabel: "한국어",
    short: "KO",
    flag: "🇰🇷",
    htmlLang: "ko",
    ogLocale: "ko_KR",
    hreflang: "ko",
    active: false,
  },
  {
    code: "ja",
    label: "Japanese",
    nativeLabel: "日本語",
    short: "JA",
    flag: "🇯🇵",
    htmlLang: "ja",
    ogLocale: "ja_JP",
    hreflang: "ja",
    active: false,
  },
];

export const ACTIVE_LOCALES = ["vi", "en"] as const;
export type SupportedLocale = (typeof ACTIVE_LOCALES)[number];
export type NonDefaultLocale = Exclude<SupportedLocale, typeof DEFAULT_LOCALE>;

export const ACTIVE_LOCALE_DEFS: readonly LocaleDefinition[] = LOCALE_REGISTRY.filter((l) => l.active);
export const NON_DEFAULT_LOCALE_CODES: readonly NonDefaultLocale[] = ["en"];

export function isSupportedLocale(value: string | null | undefined): value is SupportedLocale {
  return typeof value === "string" && (ACTIVE_LOCALES as readonly string[]).includes(value);
}

export function isNonDefaultLocale(value: string | null | undefined): value is NonDefaultLocale {
  return typeof value === "string" && (NON_DEFAULT_LOCALE_CODES as readonly string[]).includes(value);
}

/**
 * Owner rule (MKT-3b): Every non-Vietnamese page ONLY displays Daily Room ('dayuse' 15:00 – 12:00) rates,
 * completely hiding hourly ('combo3h') and overnight ('overnight') pricing and promotions.
 */
export function isDayStayOnlyLocale(locale: string): boolean {
  return locale !== DEFAULT_LOCALE;
}

export function getLocaleDef(locale: string): LocaleDefinition {
  return LOCALE_REGISTRY.find((l) => l.code === locale) ?? LOCALE_REGISTRY[0]!;
}

export function formatMoney(amount: number, locale: string = DEFAULT_LOCALE): string {
  if (locale === DEFAULT_LOCALE) return fmtVND(amount);
  return `${Math.round(amount).toLocaleString("en-US")}₫`;
}
