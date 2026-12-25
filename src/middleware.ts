import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, isNonDefaultLocale } from "./i18n/locales";

/**
 * MKT-3b: Lightweight locale header stamp for non-default public locales (e.g. /en, future /ko, /ja).
 * Strictly scoped via `config.matcher` so `/api/*`, `/partner*`, `/nhan-phong/*`, and static assets are never touched.
 */
export function middleware(request: NextRequest) {
  const firstSegment = request.nextUrl.pathname.split("/").filter(Boolean)[0] ?? "";
  const locale = isNonDefaultLocale(firstSegment) ? firstSegment : DEFAULT_LOCALE;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-ei-locale", locale);
  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ["/en", "/en/:path*", "/ko", "/ko/:path*", "/ja", "/ja/:path*"],
};
