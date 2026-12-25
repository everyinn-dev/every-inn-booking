import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '../../../../components/Header';
import Footer from '../../../../components/Footer';
import PremierGallery from '../../../../components/PremierGallery';
import PremierRoomCard from '../../../../components/PremierRoomCard';
import RoomBookingWidget from '../../../../components/RoomBookingWidget';
import RoomPricePanel from '../../../../components/RoomPricePanel';
import { PremierIcon } from '../../../../components/PremierIcons';
import { PremierFeatureList, PremierHighlights, PremierPerk } from '../../../../components/PremierParts';
import BranchMap from '../../../../components/BranchMap';
import GoogleReviews from '../../../../components/GoogleReviews';
import GoogleTag from '../../../../components/GoogleTag';
import Branch2Schema from '../../../../components/Branch2Schema';
import FloatingContact from '../../../../components/FloatingContact';
import RoomClassNavBar from '../../../../components/RoomClassNavBar';
import { BRANCH_CBT } from '../../../../data/branches';
import { PREMIER_ROOMS, getPremierRoom } from '../../../../data/premierRooms';
import { getEffectivePrices } from '../../../../data/pricing';
import { getDictionary } from '../../../../i18n/dictionaries';
import { getLocaleDef, isNonDefaultLocale } from '../../../../i18n/locales';
import { buildLocaleAlternates, localeAnchorPath, localeHomePath } from '../../../../i18n/urls';
import { branch2Enabled, roomPricingEnabled } from '../../../../lib/server/bff';
import { findRoomPriceForLocale, loadRoomPricing, panelPropsFor } from '../../../../lib/server/roomPricing';
import { getSiteOrigin } from '../../../../lib/server/siteOrigin';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isNonDefaultLocale(locale)) {
    return { title: 'Not Found | Every Inn', robots: { index: false } };
  }
  const dict = getDictionary(locale);
  const localeDef = getLocaleDef(locale);
  const room = (await branch2Enabled()) ? getPremierRoom(slug) : null;
  if (!room) {
    return { title: dict.meta.notFoundTitle, robots: { index: false } };
  }

  const origin = await getSiteOrigin();
  const tr = dict.rooms.premierTranslations[room.slug];
  const branchAddr = dict.rooms.branchAddresses[BRANCH_CBT.id] ?? BRANCH_CBT;
  const shortDesc = tr?.shortDesc ?? room.shortDesc;
  const title = `${room.name} | ${branchAddr.name} – 34 Cam Ba Thuoc, Saigon`;
  const description = `${room.name} – ${shortDesc} ${dict.rooms.brandPitch} Daily Stay (Check-in 15:00 – Check-out 12:00), weekly & monthly co-living rates.`;

  return {
    title,
    description,
    alternates: buildLocaleAlternates(`/premier/${room.slug}`, locale),
    openGraph: {
      title,
      description: shortDesc,
      url: `${origin}/${locale}/premier/${room.slug}`,
      images: [{ url: room.photos[0]!.lg, width: 1280, height: 853, alt: room.name }],
      type: 'website',
      locale: localeDef.ogLocale,
      siteName: 'Every Inn',
    },
  };
}

export default async function LocalizedPremierRoomPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isNonDefaultLocale(locale)) {
    notFound();
  }
  const [branch2On, roomPricingOn, origin] = await Promise.all([
    branch2Enabled(),
    roomPricingEnabled(),
    getSiteOrigin(),
  ]);
  if (!branch2On) notFound();
  const room = getPremierRoom(slug);
  if (!room) notFound();

  const dict = getDictionary(locale);
  const tr = dict.rooms.premierTranslations[room.slug];
  const branchAddr = dict.rooms.branchAddresses[BRANCH_CBT.id] ?? BRANCH_CBT;
  const pricing = getEffectivePrices('premier');
  const pricingCtx = roomPricingOn ? await loadRoomPricing() : null;
  const panel = panelPropsFor(pricingCtx, room, room.name, false, locale);
  const others = PREMIER_ROOMS.filter((r) => r.id !== room.id);

  const signatureItems = room.signature.map((f, idx) => ({
    icon: f.icon,
    label: tr?.signature[idx]?.label ?? f.label,
    note: tr?.signature[idx]?.note ?? f.note,
  }));

  const studioSchema = {
    '@context': 'https://schema.org',
    '@type': 'HotelRoom',
    '@id': `${origin}/${locale}/premier/${room.slug}#room`,
    name: room.name,
    description: `${tr?.shortDesc ?? room.shortDesc} At ${branchAddr.name}, ${branchAddr.address}`,
    image: `${origin}${room.photos[0]!.lg}`,
    containedInPlace: {
      '@id': `${origin}/#branch-cbt`,
    },
    occupancy: {
      '@type': 'QuantitativeValue',
      maxValue: 4,
    },
    floorSize: {
      '@type': 'QuantitativeValue',
      value: room.area,
      unitCode: 'MTK',
    },
    amenityFeature: dict.rooms.premierCommon.map((a) => ({
      '@type': 'LocationFeatureSpecification',
      name: a.label,
      value: true,
    })),
    offers: {
      '@type': 'Offer',
      priceCurrency: 'VND',
      price: panel?.rates.dayroom ?? pricing.prices.dayroom,
      availability: 'https://schema.org/InStock',
      url: `${origin}/${locale}/premier/${room.slug}`,
    },
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: dict.detail.breadcrumbHome,
        item: `${origin}/${locale}`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Premier',
        item: `${origin}/${locale}#class-premier`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: room.name,
        item: `${origin}/${locale}/premier/${room.slug}`,
      },
    ],
  };

  const homeHref = localeHomePath(locale);

  return (
    <>
      <GoogleTag />
      <Branch2Schema locale={locale} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(studioSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <Header showSelfBooking={false} pricesLink={false} locale={locale} />
      <main id="room-detail-main" className={panel ? 'pre-detail rp-page' : 'pre-detail'}>
        <nav className="breadcrumb" aria-label={dict.detail.breadcrumbAria}>
          <div className="container">
            <ul>
              <li>
                <Link href={homeHref}>{dict.detail.breadcrumbHome}</Link>
              </li>
              <li>
                <Link href={localeAnchorPath('class-premier', locale)}>Premier</Link>
              </li>
              <li aria-current="page">{room.name}</li>
            </ul>
          </div>
        </nav>

        <section className="room-detail-header">
          <div className="container">
            <span className="class-tag">Premier · {branchAddr.name}</span>
            <h1>{room.name}</h1>
            <ul className="pre-tags pre-tags-lg" aria-label="Room details">
              <li>
                <PremierIcon name="area" size={15} /> {room.area} m²
              </li>
              <li>
                <PremierIcon name="guests" size={15} /> {tr?.guestsLabel ?? room.guestsLabel}
              </li>
              <li>
                <PremierIcon name="floor" size={15} /> {dict.rooms.floorLabel(room.floor)}
              </li>
              <li>
                <PremierIcon name="kitchen" size={15} /> {tr?.kitchen ?? room.kitchen}
              </li>
            </ul>
            <PremierHighlights className="pre-hl-min pre-hl-detail" locale={locale} />
          </div>
        </section>

        <section className="container pre-detail-gallery" aria-label={`${room.name} photos`}>
          <PremierGallery photos={room.photos} alt={room.name} variant="detail" priority />
        </section>

        <section className="room-detail-content">
          <div className="container room-layout">
            <div className="left-content">
              <div className="content-block">
                <h2>{dict.detail.roomDescription}</h2>
                {(tr?.description ?? room.description).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>

              <div className="content-block">
                <h2>{dict.detail.roomHighlights(room.roomNumber)}</h2>
                <PremierFeatureList items={signatureItems} variant="inline" withNotes />
              </div>

              <PremierPerk locale={locale} />

              <div className="content-block">
                <h2>{dict.detail.premierCommonAmenities}</h2>
                <PremierFeatureList items={dict.rooms.premierCommon} />
              </div>

              <div className="content-block">
                <h2>{dict.detail.whereYouStay}</h2>
                <p className="loc-pitch">{dict.rooms.brandPitch}</p>
                <ul className="pre-tags" aria-label="Nearby landmarks">
                  {dict.rooms.premierLocation.map((f) => (
                    <li key={f.label}>
                      <PremierIcon name={f.icon} size={14} /> {f.label}
                    </li>
                  ))}
                </ul>
                <BranchMap branch={BRANCH_CBT} locale={locale} />
              </div>
            </div>

            {panel ? <RoomPricePanel {...panel} /> : <RoomBookingWidget priceClass="premier" locale={locale} />}
          </div>
        </section>

        {others.length > 0 && (
          <section className="related-rooms" aria-label={dict.detail.otherPremierStudios}>
            <div className="container">
              <h2>{dict.detail.otherPremierStudios}</h2>
              <div className="pre-grid">
                {others.map((r) => {
                  const info = findRoomPriceForLocale(pricingCtx, r, locale);
                  return (
                    <PremierRoomCard
                      key={r.id}
                      room={r}
                      fromPrice={info?.from ?? undefined}
                      originalFromPrice={info?.fromOriginal ?? undefined}
                      badge={info?.badge ?? undefined}
                      locale={locale}
                    />
                  );
                })}
              </div>
            </div>
          </section>
        )}
        <GoogleReviews branchId={BRANCH_CBT.id} compact locale={locale} />
      </main>
      <Footer showSelfBooking={false} showBranch2 locale={locale} />
      <RoomClassNavBar
        showPremier={branch2On}
        activeClass="premier"
        homePath={homeHref}
        label={dict.nav.mobileClassBarLabel}
        ariaLabel={dict.nav.mobileClassBarAria}
      />
      <FloatingContact locale={locale} />
    </>
  );
}
