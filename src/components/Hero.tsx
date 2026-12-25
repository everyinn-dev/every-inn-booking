import React from 'react';
import Link from 'next/link';
import { DEFAULT_LOCALE, isDayStayOnlyLocale } from '@/i18n/locales';
import { getDictionary } from '@/i18n/dictionaries';

/** RP-4: pricesLink=false when the home price table is not rendered (prices live on each room page). */
export default function Hero({ pricesLink = true, locale = DEFAULT_LOCALE }: { pricesLink?: boolean; locale?: string }) {
  const dict = getDictionary(locale);
  const dayOnly = isDayStayOnlyLocale(locale);

  return (
    <section className="hero" aria-label="Every Inn – Hotels, Homes and Everything In">
      <img
        src="https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1920,h_1080,q_80,f_auto/v1785586463/36_iwxmar.jpg"
        srcSet="
          https://res.cloudinary.com/everyinn/image/upload/c_fill,w_720,h_1280,q_80,f_auto/v1785586463/36_iwxmar.jpg 720w,
          https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1200,h_800,q_80,f_auto/v1785586463/36_iwxmar.jpg 1200w,
          https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1920,h_1080,q_80,f_auto/v1785586463/36_iwxmar.jpg 1920w
        "
        sizes="(max-width: 640px) 720px, (max-width: 1024px) 1200px, 100vw"
        alt={dict.hero.imgAlt}
        width="1920"
        height="1080"
        fetchPriority="high"
        decoding="sync"
        style={{ objectFit: 'cover', position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />
      <div className="hero-content">
        <p className="hero-tagline">{dict.hero.tagline}</p>
        <h1>
          EVERY INN
          <span className="sr-only">{dict.hero.srSubtitle}</span>
        </h1>
        <p className="hero-sub">{dict.hero.subtitle}</p>
        <div className="hero-actions">
          {!dayOnly && pricesLink ? (
            <>
              <Link href="#pricing" className="btn-primary">{dict.hero.viewPricing}</Link>
              <Link href="#rooms" className="btn-outline-light">{dict.hero.exploreRooms}</Link>
            </>
          ) : (
            <>
              <Link href="#rooms" className="btn-primary">{dict.hero.viewRoomsAndRates}</Link>
              <Link href="#location" className="btn-outline-light">{dict.hero.viewLocation}</Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
