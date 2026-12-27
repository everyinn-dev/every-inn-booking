import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '../../../../components/Header';
import Footer from '../../../../components/Footer';
import RoomCarousel from '../../../../components/RoomCarousel';
import RoomReelPlayer from '../../../../components/RoomReelPlayer';
import RoomBookingWidget from '../../../../components/RoomBookingWidget';
import RoomPricePanel from '../../../../components/RoomPricePanel';
import RoomCard from '../../../../components/RoomCard';
import BranchMap from '../../../../components/BranchMap';
import GoogleReviews from '../../../../components/GoogleReviews';
import GoogleTag from '../../../../components/GoogleTag';
import FloatingContact from '../../../../components/FloatingContact';
import RoomClassNavBar, { type NavRoomClass } from '../../../../components/RoomClassNavBar';
import { BRANCH_PXL } from '../../../../data/branches';
import { AreaIcon, GuestsIcon, FloorIcon, BedIcon, CheckIcon } from '../../../../components/Icons';
import { getRoomById, getRoomsByClass } from '../../../../data/rooms';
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
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  if (!isNonDefaultLocale(locale)) {
    return { title: 'Not Found | Every Inn', robots: { index: false } };
  }
  const dict = getDictionary(locale);
  const localeDef = getLocaleDef(locale);
  const room = getRoomById(id);
  if (!room) {
    return { title: dict.meta.notFoundTitle, robots: { index: false } };
  }

  const origin = await getSiteOrigin();
  const tr = dict.rooms.roomTranslations[room.id];
  const branchAddr = dict.rooms.branchAddresses[BRANCH_PXL.id] ?? BRANCH_PXL;
  const shortDesc = tr?.shortDesc ?? room.shortDesc;
  const title = `${room.name} | ${branchAddr.name} – Central Saigon`;
  const description = `${room.name} – ${shortDesc} ${dict.rooms.brandPitch} Daily Stay (Check-in 15:00 – Check-out 12:00), 24/7 self check-in.`;

  return {
    title,
    description,
    alternates: buildLocaleAlternates(`/room/${room.id}`, locale),
    openGraph: {
      title,
      description,
      url: `${origin}/${locale}/room/${room.id}`,
      images: [
        {
          url: room.images.hero,
          width: 1080,
          height: 1350,
          alt: `${room.name} – Every Inn`,
        },
      ],
      type: 'website',
      locale: localeDef.ogLocale,
      siteName: 'Every Inn',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [room.images.hero],
    },
  };
}

export default async function LocalizedRoomDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isNonDefaultLocale(locale)) {
    notFound();
  }
  const room = getRoomById(id);
  if (!room) {
    notFound();
  }

  const dict = getDictionary(locale);
  const tr = dict.rooms.roomTranslations[room.id];
  const branchAddr = dict.rooms.branchAddresses[BRANCH_PXL.id] ?? BRANCH_PXL;
  const relatedRooms = getRoomsByClass(room.class).filter((r) => r.id !== room.id);
  const pricing = getEffectivePrices(room.priceClass);
  const carouselImages = room.images.gallery?.length ? room.images.gallery : [room.images.hero];

  const [roomPricingOn, branch2On, origin] = await Promise.all([
    roomPricingEnabled(),
    branch2Enabled(),
    getSiteOrigin(),
  ]);
  const pricingCtx = roomPricingOn ? await loadRoomPricing() : null;
  const panel = panelPropsFor(pricingCtx, room, room.name, false, locale);

  const descriptionParas = tr?.description ?? room.description;
  const amenityLabels = tr?.amenities ?? room.amenities.map((a) => a.label);
  const bedType = tr?.bedType ?? room.bedType;

  // MKT-3b / MKT-4: Daily Stay ('dayroom') offer ONLY on non-VI room pages
  const roomSchema = {
    '@context': 'https://schema.org',
    '@type': 'HotelRoom',
    '@id': `${origin}/${locale}/room/${room.id}#room`,
    name: room.name,
    description: `${tr?.shortDesc ?? room.shortDesc} At ${branchAddr.name}, ${branchAddr.address}`,
    image: room.images.hero.startsWith('/') ? `${origin}${room.images.hero}` : room.images.hero,
    containedInPlace: {
      '@id': `${origin}/#hotel`,
    },
    occupancy: {
      '@type': 'QuantitativeValue',
      maxValue: room.guests,
    },
    floorSize: {
      '@type': 'QuantitativeValue',
      value: room.area,
      unitCode: 'MTK',
    },
    bed: {
      '@type': 'BedDetails',
      typeOfBed: bedType,
    },
    amenityFeature: amenityLabels.map((label) => ({
      '@type': 'LocationFeatureSpecification',
      name: label,
      value: true,
    })),
    offers: {
      '@type': 'Offer',
      priceCurrency: 'VND',
      price: panel?.rates.dayroom ?? pricing.prices.dayroom,
      availability: 'https://schema.org/InStock',
      url: `${origin}/${locale}/room/${room.id}`,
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
        name: room.class,
        item: `${origin}/${locale}#class-${room.class.toLowerCase()}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: room.name,
        item: `${origin}/${locale}/room/${room.id}`,
      },
    ],
  };

  const homeHref = localeHomePath(locale);

  return (
    <>
      <GoogleTag />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(roomSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      <Header showSelfBooking={false} pricesLink={false} locale={locale} />

      <main id="room-detail-main" className={panel ? 'rp-page' : undefined}>
        <nav className="breadcrumb" aria-label={dict.detail.breadcrumbAria}>
          <div className="container">
            <ul>
              <li>
                <Link href={homeHref}>{dict.detail.breadcrumbHome}</Link>
              </li>
              <li>
                <Link href={localeAnchorPath(`class-${room.class.toLowerCase()}`, locale)}>{room.class}</Link>
              </li>
              <li aria-current="page">{room.name}</li>
            </ul>
          </div>
        </nav>

        <section className="room-detail-header">
          <div className="container">
            <span className="class-tag">
              {room.class} · {branchAddr.name}
            </span>
            <h1>{room.name}</h1>
            <div className="room-detail-meta">
              <span>
                <AreaIcon /> {room.area}m²
              </span>
              <span>
                <GuestsIcon /> {dict.rooms.guestsLabel(room.guests)}
              </span>
              <span>
                <BedIcon /> {bedType}
              </span>
              <span>
                <FloorIcon /> {dict.rooms.floorLabel(room.floor)}
              </span>
            </div>
          </div>
        </section>

        <RoomCarousel images={carouselImages} roomName={room.name} />

        <section className="room-detail-content">
          <div className="container room-layout">
            <div className="left-content">
              <div className="content-block">
                <h2>{dict.detail.roomDescription}</h2>
                {descriptionParas.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>

              <div className="content-block">
                <h2>{dict.detail.roomAmenities}</h2>
                <div className="amenities-grid">
                  {amenityLabels.map((label, i) => (
                    <div key={i} className="amenity-item">
                      <CheckIcon />
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <RoomReelPlayer room={room} />

              <div className="content-block">
                <h2>{dict.detail.whereYouStay}</h2>
                <p className="loc-pitch">{dict.rooms.brandPitch}</p>
                <BranchMap branch={BRANCH_PXL} locale={locale} />
              </div>
            </div>

            {panel ? <RoomPricePanel {...panel} /> : <RoomBookingWidget priceClass={room.priceClass} locale={locale} />}
          </div>
        </section>

        {relatedRooms.length > 0 && (
          <section className="related-rooms" aria-label={dict.detail.relatedClassRooms(room.class)}>
            <div className="container">
              <h2>{dict.detail.relatedClassRooms(room.class)}</h2>
              <div
                className="room-grid"
                style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}
              >
                {relatedRooms.map((relRoom) => {
                  const info = findRoomPriceForLocale(pricingCtx, relRoom, locale);
                  return (
                    <RoomCard
                      key={relRoom.id}
                      room={relRoom}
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
        <GoogleReviews branchId={BRANCH_PXL.id} compact locale={locale} />
      </main>

      <Footer showSelfBooking={false} showBranch2={branch2On} locale={locale} />
      <RoomClassNavBar
        showPremier={branch2On}
        activeClass={room.class.toLowerCase() as NavRoomClass}
        homePath={homeHref}
        label={dict.nav.mobileClassBarLabel}
        ariaLabel={dict.nav.mobileClassBarAria}
      />
      <FloatingContact locale={locale} />
    </>
  );
}
