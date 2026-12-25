import type { Metadata } from "next";
import { ACTIVE_LOCALE_DEFS, DEFAULT_LOCALE, isNonDefaultLocale } from "./locales";

export function localeHomePath(locale: string = DEFAULT_LOCALE): string {
  return locale === DEFAULT_LOCALE ? "/" : `/${locale}`;
}

export function localeAnchorPath(anchorId: string, locale: string = DEFAULT_LOCALE): string {
  const clean = anchorId.replace(/^#/, "");
  return locale === DEFAULT_LOCALE ? `/#${clean}` : `/${locale}#${clean}`;
}

export function localeRoomPath(roomId: string, locale: string = DEFAULT_LOCALE): string {
  return locale === DEFAULT_LOCALE ? `/room/${roomId}` : `/${locale}/room/${roomId}`;
}

export function localePremierPath(slug: string, locale: string = DEFAULT_LOCALE): string {
  return locale === DEFAULT_LOCALE ? `/premier/${slug}` : `/${locale}/premier/${slug}`;
}

export function localePolicyPath(locale: string = DEFAULT_LOCALE): string {
  return locale === DEFAULT_LOCALE ? "/chinh-sach" : `/${locale}/policy`;
}

/**
 * Strips any leading non-default locale segment (e.g. '/en/room/signature-102' -> '/room/signature-102')
 * and normalizes '/policy' <-> '/chinh-sach'.
 */
export function toCanonicalViPath(pathname: string): string {
  const raw = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const parts = raw.split("/").filter(Boolean);
  if (parts.length === 0) return "/";
  if (isNonDefaultLocale(parts[0]!)) {
    const rest = parts.slice(1);
    if (rest.length === 0) return "/";
    if (rest.length === 1 && rest[0] === "policy") return "/chinh-sach";
    return `/${rest.join("/")}`;
  }
  if (parts.length === 1 && parts[0] === "policy") return "/chinh-sach";
  return `/${parts.join("/")}`;
}

/**
 * Maps a canonical VI path to any target locale path.
 */
export function toLocalizedPath(viPath: string, targetLocale: string): string {
  const canonical = toCanonicalViPath(viPath);
  if (targetLocale === DEFAULT_LOCALE) return canonical;
  if (canonical === "/") return `/${targetLocale}`;
  if (canonical === "/chinh-sach") return `/${targetLocale}/policy`;
  return `/${targetLocale}${canonical}`;
}

/**
 * Builds the exact URL when switching languages while preserving Google Ads / UTM query params
 * (`?utm_*=...&gclid=...`) strictly BEFORE any `#hash` fragment.
 */
export function switchLocaleUrl(
  pathname: string,
  targetLocale: string,
  search: string = "",
  hash: string = "",
): string {
  const nextPath = toLocalizedPath(pathname, targetLocale);
  const cleanSearch = search ? (search.startsWith("?") ? search : `?${search}`) : "";
  const cleanHash = hash ? (hash.startsWith("#") ? hash : `#${hash}`) : "";
  return `${nextPath}${cleanSearch}${cleanHash}`;
}

/**
 * Builds Next.js Metadata `alternates` (`canonical` + `hreflang` for every active locale + `x-default` -> VI).
 */
export function buildLocaleAlternates(viPath: string, currentLocale: string = DEFAULT_LOCALE): NonNullable<Metadata["alternates"]> {
  const canonical = toLocalizedPath(viPath, currentLocale);
  const languages: Record<string, string> = {};
  for (const def of ACTIVE_LOCALE_DEFS) {
    languages[def.hreflang] = toLocalizedPath(viPath, def.code);
  }
  languages["x-default"] = toCanonicalViPath(viPath);
  return {
    canonical,
    languages,
  };
}
