import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '../../../components/Header';
import Footer from '../../../components/Footer';
import RoomCarousel from '../../../components/RoomCarousel';
import RoomReelPlayer from '../../../components/RoomReelPlayer';
import RoomBookingWidget from '../../../components/RoomBookingWidget';
import RoomPricePanel from '../../../components/RoomPricePanel';
import RoomCard from '../../../components/RoomCard';
import BranchMap from '../../../components/BranchMap';
import GoogleReviews from '../../../components/GoogleReviews';
import GoogleTag from '../../../components/GoogleTag';
import FloatingContact from '../../../components/FloatingContact';
import RoomClassNavBar, { type NavRoomClass } from '../../../components/RoomClassNavBar';
import { BRAND_PITCH, BRANCH_PXL } from '../../../data/branches';
import { AreaIcon, GuestsIcon, FloorIcon, BedIcon, CheckIcon } from '../../../components/Icons';
import { ROOMS, getRoomById, getRoomsByClass } from '../../../data/rooms';
import { getEffectivePrices, getCheapestPrice, PRICE_MANAGER, fmtVND } from '../../../data/pricing';
import { branch2Enabled, roomPricingEnabled, webBookingEnabled } from '../../../lib/server/bff';
import { findRoomPrice, loadRoomPricing, panelPropsFor } from '../../../lib/server/roomPricing';
import { getSiteOrigin } from '../../../lib/server/siteOrigin';
import { buildLocaleAlternates } from '../../../i18n/urls';

export const dynamic = "force-dynamic";

export async function generateStaticParams() {
  return ROOMS.map((room) => ({
    id: room.id,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const room = getRoomById(id);

  if (!room) {
    return {
      title: 'Không tìm thấy phòng | Every Inn',
    };
  }

  const origin = await getSiteOrigin();
  const title = `${room.name} | ${BRANCH_PXL.name} – P.Cầu Kiệu, TP.HCM`;
  const description = `${room.name} – ${room.shortDesc} ${BRAND_PITCH} Tự nhận phòng 24/7. Combo 3H, Qua đêm, Phòng ngày.`;

  return {
    title,
    description,
    alternates: buildLocaleAlternates(`/room/${room.id}`, 'vi'),
    openGraph: {
      title,
      description,
      url: `${origin}/room/${room.id}`,
      images: [
        {
          url: room.images.hero,
          width: 1080,
          height: 1350,
          alt: `${room.name} – Every Inn`,
        },
      ],
      type: 'website',
      locale: 'vi_VN',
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

export default async function RoomDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const room = getRoomById(id);

  if (!room) {
    notFound();
  }

  const relatedRooms = getRoomsByClass(room.class).filter((r) => r.id !== room.id);
  const pricing = getEffectivePrices(room.priceClass);
  const carouselImages = room.images.gallery?.length ? room.images.gallery : [room.images.hero];
  const [bookingOn, roomPricingOn, branch2On, origin] = await Promise.all([webBookingEnabled(), roomPricingEnabled(), branch2Enabled(), getSiteOrigin()]);
  // RP-4: this room's own price from Booking Core (null → the static widget below, exactly as before)
  const pricingCtx = roomPricingOn ? await loadRoomPricing() : null;
  const panel = panelPropsFor(pricingCtx, room, room.name, bookingOn);
  const roomFrom = (r: { id: string; roomNumber: string }) => findRoomPrice(pricingCtx, r)?.from ?? undefined;
  const roomFromOrig = (r: { id: string; roomNumber: string }) => findRoomPrice(pricingCtx, r)?.fromOriginal ?? undefined;

  const roomSchema = {
    '@context': 'https://schema.org',
    '@type': 'HotelRoom',
    '@id': `${origin}/room/${room.id}#room`,
    name: room.name,
    description: `${room.shortDesc} Tại ${BRANCH_PXL.name}, ${BRANCH_PXL.address} ${BRAND_PITCH}`,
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
      typeOfBed: room.bedType,
    },
    amenityFeature: room.amenities.map((a) => ({
      '@type': 'LocationFeatureSpecification',
      name: a.label,
      value: true,
    })),
    offers: {
      '@type': 'Offer',
      priceCurrency: 'VND',
      price: panel?.rates.overnight ?? pricing.prices.overnight,
      availability: 'https://schema.org/InStock',
      url: `${origin}/room/${room.id}`,
    },
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Trang chủ',
        item: origin,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: `Hạng phòng ${room.class}`,
        item: `${origin}/#class-${room.class.toLowerCase()}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: room.name,
        item: `${origin}/room/${room.id}`,
      },
    ],
  };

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

      <Header showSelfBooking={bookingOn} pricesLink={!roomPricingOn} />

      <main id="room-detail-main" className={panel ? 'rp-page' : undefined}>
        {/* Breadcrumb */}
        <nav className="breadcrumb" aria-label="Đường dẫn trang">
          <div className="container">
            <ul>
              <li>
                <Link href="/">Trang chủ</Link>
              </li>
              <li>
                <Link href={`/#class-${room.class.toLowerCase()}`}>{room.class}</Link>
              </li>
              <li aria-current="page">{room.name}</li>
            </ul>
          </div>
        </nav>

        {/* Room Header */}
        <section className="room-detail-header">
          <div className="container">
            <span className="class-tag">
              {room.class} · {BRANCH_PXL.name}
            </span>
            <h1>{room.name}</h1>
            <div className="room-detail-meta">
              <span>
                <AreaIcon /> {room.area}m²
              </span>
              <span>
                <GuestsIcon /> {room.guests} Khách
              </span>
              <span>
                <BedIcon /> {room.bedType}
              </span>
              <span>
                <FloorIcon /> Tầng {room.floor}
              </span>
            </div>
          </div>
        </section>

        {/* Image Carousel */}
        <RoomCarousel images={carouselImages} roomName={room.name} />

        {/* Detail Content & Booking Sidebar */}
        <section className="room-detail-content">
          <div className="container room-layout">
            <div className="left-content">
              <div className="content-block">
                <h2>Mô tả phòng</h2>
                {room.description.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>

              <div className="content-block">
                <h2>Tiện nghi phòng</h2>
                <div className="amenities-grid">
                  {room.amenities.map((item, i) => (
                    <div key={i} className="amenity-item">
                      <CheckIcon />
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Room Video Reel Showcase */}
              <RoomReelPlayer room={room} />

              <div className="content-block">
                <h2>Nơi bạn sẽ ở</h2>
                <p className="loc-pitch">{BRAND_PITCH}</p>
                <BranchMap branch={BRANCH_PXL} />
              </div>
            </div>

            {panel ? <RoomPricePanel {...panel} /> : <RoomBookingWidget priceClass={room.priceClass} />}
          </div>
        </section>

        {/* Related Rooms */}
        {relatedRooms.length > 0 && (
          <section className="related-rooms" aria-label={`Phòng cùng hạng ${room.class}`}>
            <div className="container">
              <h2>Phòng cùng hạng {room.class}</h2>
              <div
                className="room-grid"
                style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}
              >
                {relatedRooms.map((relRoom) => (
                  <RoomCard key={relRoom.id} room={relRoom} fromPrice={roomFrom(relRoom)} originalFromPrice={roomFromOrig(relRoom)} badge={findRoomPrice(pricingCtx, relRoom)?.badge ?? undefined} />
                ))}
              </div>
            </div>
          </section>
        )}
        <GoogleReviews branchId={BRANCH_PXL.id} compact />
      </main>

      <Footer showSelfBooking={bookingOn} />
      <RoomClassNavBar showPremier={branch2On} activeClass={room.class.toLowerCase() as NavRoomClass} />
      <FloatingContact />
    </>
  );
}
