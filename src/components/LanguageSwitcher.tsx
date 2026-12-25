"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ACTIVE_LOCALE_DEFS, DEFAULT_LOCALE, getLocaleDef } from "@/i18n/locales";
import { switchLocaleUrl } from "@/i18n/urls";

/**
 * MKT-3b — Extensible Header Language Switcher.
 * - Mounted outside the mobile hamburger button so international guests from Google Ads can switch at 375px in 1 tap.
 * - Dynamically lists `ACTIVE_LOCALE_DEFS` ('vi', 'en' today; automatically grows when 'ko', 'ja' are activated).
 * - Preserves `?utm_*=...&gclid=...` strictly before `#hash` when switching locales.
 */
export default function LanguageSwitcher({
  locale = DEFAULT_LOCALE,
  ariaLabel = "Chọn ngôn ngữ",
}: {
  locale?: string;
  ariaLabel?: string;
}) {
  const pathname = usePathname() || "/";
  const current = getLocaleDef(locale);
  const [open, setOpen] = useState(false);
  const [locationSuffix, setLocationSuffix] = useState<{ search: string; hash: string }>({ search: "", hash: "" });
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const openMenu = () => {
    if (typeof window !== "undefined") {
      setLocationSuffix({ search: window.location.search, hash: window.location.hash });
    }
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleSelect = (e: React.MouseEvent<HTMLAnchorElement>, targetCode: string) => {
    setOpen(false);
    if (targetCode === current.code) {
      e.preventDefault();
      return;
    }
    if (typeof window !== "undefined" && (window.location.search || window.location.hash)) {
      e.preventDefault();
      window.location.assign(switchLocaleUrl(pathname, targetCode, window.location.search, window.location.hash));
    }
  };

  return (
    <div ref={wrapRef} className="ei-lang-switch">
      <button
        type="button"
        className="ei-lang-btn"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={openMenu}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
        <span className="ei-lang-code">{current.short}</span>
        <svg
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`ei-lang-chevron${open ? " is-open" : ""}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="ei-lang-menu" role="menu" aria-label={ariaLabel}>
          {ACTIVE_LOCALE_DEFS.map((item) => {
            const isCurrent = item.code === current.code;
            const href = switchLocaleUrl(pathname, item.code, locationSuffix.search, locationSuffix.hash);
            return (
              <a
                key={item.code}
                href={href}
                role="menuitem"
                aria-current={isCurrent ? "true" : undefined}
                className={`ei-lang-item${isCurrent ? " is-active" : ""}`}
                onClick={(e) => handleSelect(e, item.code)}
              >
                <span className="ei-lang-item-left">
                  <span aria-hidden="true">{item.flag}</span>
                  <span>{item.nativeLabel}</span>
                </span>
                <span className="ei-lang-item-tag">{isCurrent ? "✓" : item.short}</span>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
