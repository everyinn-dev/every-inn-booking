import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Header from '../../components/Header';
import Hero from '../../components/Hero';
import Rooms, { SharedValueStrip } from '../../components/Rooms';
import PromoShowcase from '../../components/PromoShowcase';
import GoogleReviews from '../../components/GoogleReviews';
import Location from '../../components/Location';
import Footer from '../../components/Footer';
import GoogleTag from '../../components/GoogleTag';
import Branch2Schema from '../../components/Branch2Schema';
import FaqSection from '../../components/FaqSection';
import FloatingContact from '../../components/FloatingContact';
import RoomClassNavBar from '../../components/RoomClassNavBar';
import { ROOMS } from '../../data/rooms';
import { PREMIER_ROOMS } from '../../data/premierRooms';
import { getDictionary } from '../../i18n/dictionaries';
import { getLocaleDef, isNonDefaultLocale } from '../../i18n/locales';
import { buildLocaleAlternates, localeHomePath } from '../../i18n/urls';
import { branch2Enabled, roomPricingEnabled } from '../../lib/server/bff';
import { findRoomPriceForLocale, loadRoomPricing } from '../../lib/server/roomPricing';
import { getSiteOrigin } from '../../lib/server/siteOrigin';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isNonDefaultLocale(locale)) {
    return { title: 'Not Found | Every Inn', robots: { index: false } };
  }
  const dict = getDictionary(locale);
  const localeDef = getLocaleDef(locale);
  const origin = await getSiteOrigin();

  return {
    title: dict.meta.homeTitle,
    description: dict.meta.homeDescription,
    alternates: buildLocaleAlternates('/', locale),
    openGraph: {
      type: 'website',
      title: dict.meta.homeOgTitle,
      description: dict.meta.homeOgDescription,
      url: `${origin}/${locale}`,
      locale: localeDef.ogLocale,
      siteName: 'Every Inn',
      images: [
        {
          url: 'https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1200,h_630,q_80,f_auto/v1785586726/20_sc3x5z.jpg',
          width: 1200,
          height: 630,
          alt: 'Every Inn Saigon – Signature 102',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: dict.meta.homeOgTitle,
      description: dict.meta.homeOgDescription,
      images: ['https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1200,h_630,q_80,f_auto/v1785586726/20_sc3x5z.jpg'],
    },
  };
}

export default async function LocalizedHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isNonDefaultLocale(locale)) {
    notFound();
  }

  const dict = getDictionary(locale);
  const [branch2On, roomPricingOn] = await Promise.all([branch2Enabled(), roomPricingEnabled()]);
  const pricingCtx = roomPricingOn ? await loadRoomPricing() : null;

  // MKT-3b: Non-VI pages sell Daily Stay ('dayuse' / 'dayroom' 15:00 – 12:00) ONLY
  const fromPrices: Record<string, number> = {};
  const originalPrices: Record<string, number> = {};
  const badges: Record<string, string> = {};
  for (const r of [...ROOMS, ...(branch2On ? PREMIER_ROOMS : [])]) {
    const info = findRoomPriceForLocale(pricingCtx, r, locale);
    if (info?.from) fromPrices[r.id] = info.from;
    if (info?.fromOriginal) originalPrices[r.id] = info.fromOriginal;
    if (info?.badge) badges[r.id] = info.badge;
  }

  const campaigns = pricingCtx?.campaigns ?? [];
  const publicPromotions = pricingCtx?.publicPromotions ?? [];

  return (
    <>
      <GoogleTag />
      {branch2On && <Branch2Schema locale={locale} />}
      <Header showSelfBooking={false} pricesLink={false} locale={locale} />
      <Hero pricesLink={false} locale={locale} />
      {roomPricingOn && (
        <PromoShowcase
          section
          campaigns={campaigns}
          publicPromotions={publicPromotions}
          webBooking={false}
          locale={locale}
        />
      )}
      <Rooms
        showPremier={branch2On}
        prices={roomPricingOn ? fromPrices : undefined}
        originalPrices={roomPricingOn ? originalPrices : undefined}
        badges={badges}
        locale={locale}
      />
      <GoogleReviews locale={locale} />
      <Location showBranch2={branch2On} locale={locale} />
      <FaqSection locale={locale} />
      <SharedValueStrip locale={locale} />
      <Footer showSelfBooking={false} showBranch2={branch2On} locale={locale} />
      <RoomClassNavBar
        showPremier={branch2On}
        homePath={localeHomePath(locale)}
        label={dict.nav.mobileClassBarLabel}
        ariaLabel={dict.nav.mobileClassBarAria}
      />
      <FloatingContact locale={locale} />
    </>
  );
}
