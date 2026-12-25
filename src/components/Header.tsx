"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { LOGO_URL } from '@/data/rooms';
import { HOTLINE, HOTLINE_TEL, IG_URL } from '@/data/contact';
import { DEFAULT_LOCALE } from '@/i18n/locales';
import { getDictionary } from '@/i18n/dictionaries';
import { localeAnchorPath, localeHomePath, localePolicyPath } from '@/i18n/urls';
import { PhoneIcon } from './Icons';
import LanguageSwitcher from './LanguageSwitcher';

/**
 * RP-4: pricesLink=false when room pages carry the prices (ROOM_PRICING_ENABLED) — the home price table is gone.
 * PTN-P: `partner` keeps a partner inside the partner area — the logo and menu never lead to the guest site
 * ("login" = the login page, logo back to /partner; "in" = logged in, logo to the booking search).
 */
export default function Header({
  showSelfBooking = false,
  pricesLink = true,
  partner,
  locale = DEFAULT_LOCALE,
}: {
  showSelfBooking?: boolean;
  pricesLink?: boolean;
  partner?: 'login' | 'in';
  locale?: string;
}) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isNavOpen, setIsNavOpen] = useState(false);
  const dict = getDictionary(locale);
  const isVi = locale === DEFAULT_LOCALE;
  const homeHref = localeHomePath(locale);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const closeNav = () => {
    setIsNavOpen(false);
    document.body.style.overflow = '';
  };

  const toggleNav = () => {
    const nextState = !isNavOpen;
    setIsNavOpen(nextState);
    document.body.style.overflow = nextState ? 'hidden' : '';
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeNav();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <header className={`site-header ${isScrolled ? 'scrolled' : ''}`} role="banner">
      <div className="container header-inner">
        <Link
          href={partner === 'in' ? '/partner/dat-phong' : partner === 'login' ? '/partner' : homeHref}
          className="logo"
          aria-label={partner ? 'Every Inn – Đặt phòng đối tác' : dict.nav.homeAria}
          onClick={closeNav}
        >
          <img
            src={LOGO_URL}
            alt="Every Inn Logo"
            className="logo-img"
            width="40"
            height="40"
          />
          <span className="logo-text">EVERY INN</span>
        </Link>

        <div className="header-right">
          <nav id="nav-links" className={`nav-links ${isNavOpen ? 'is-open' : ''}`} aria-label="Menu chính">
            {partner === 'in' ? (
              <>
                <Link href="/partner/dat-phong" onClick={closeNav}>Đặt phòng</Link>
                <Link href="/partner/don" onClick={closeNav}>Đơn của tôi</Link>
              </>
            ) : partner ? null : (
              <>
                {showSelfBooking && <Link href="/dat-phong" onClick={closeNav}>Đặt phòng</Link>}
                <Link href={localeAnchorPath('rooms', locale)} onClick={closeNav}>{dict.nav.rooms}</Link>
                <Link href={localeAnchorPath('location', locale)} onClick={closeNav}>{dict.nav.location}</Link>
                {isVi && pricesLink && <Link href="/#pricing" onClick={closeNav}>{dict.nav.pricing}</Link>}
                <Link href={localePolicyPath(locale)} onClick={closeNav}>{dict.nav.policy}</Link>
                {showSelfBooking && <Link href="/checkin" onClick={closeNav}>🔑 Tra cứu check-in</Link>}
                <a
                  href={HOTLINE_TEL}
                  className="nav-phone"
                  data-track="phone_click"
                  aria-label={`${dict.nav.callAria} ${HOTLINE}`}
                  onClick={closeNav}
                >
                  <PhoneIcon size={14} />
                  <span>{HOTLINE}</span>
                </a>
              </>
            )}
            <a
              href={IG_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="nav-ig"
              data-track="instagram_click"
              onClick={closeNav}
            >
              Instagram
            </a>
          </nav>

          <div className="header-actions">
            {!partner && <LanguageSwitcher locale={locale} ariaLabel={dict.nav.langButtonAria} />}
            <button
              id="nav-toggle"
              className="nav-toggle"
              aria-label={isNavOpen ? dict.nav.closeMenu : dict.nav.openMenu}
              aria-expanded={isNavOpen}
              aria-controls="nav-links"
              onClick={toggleNav}
            >
              <span className="bar"></span>
              <span className="bar"></span>
              <span className="bar"></span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
