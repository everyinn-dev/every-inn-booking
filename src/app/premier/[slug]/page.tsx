import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '../../../components/Header';
import Footer from '../../../components/Footer';
import PremierGallery from '../../../components/PremierGallery';
import PremierRoomCard from '../../../components/PremierRoomCard';
import RoomBookingWidget from '../../../components/RoomBookingWidget';
import RoomPricePanel from '../../../components/RoomPricePanel';
import { PremierIcon } from '../../../components/PremierIcons';
import { PremierFeatureList, PremierHighlights, PremierPerk } from '../../../components/PremierParts';
import BranchMap from '../../../components/BranchMap';
import GoogleReviews from '../../../components/GoogleReviews';
import GoogleTag from '../../../components/GoogleTag';
import Branch2Schema from '../../../components/Branch2Schema';
import FloatingContact from '../../../components/FloatingContact';
import RoomClassNavBar from '../../../components/RoomClassNavBar';
import { BRAND_PITCH, BRANCH_CBT } from '../../../data/branches';
import { PREMIER_COMMON, PREMIER_LOCATION, PREMIER_ROOMS, getPremierRoom } from '../../../data/premierRooms';
import { branch2Enabled, roomPricingEnabled, webBookingEnabled } from '../../../lib/server/bff';
import { findRoomPrice, loadRoomPricing, panelPropsFor } from '../../../lib/server/roomPricing';
import { getSiteOrigin } from '../../../lib/server/siteOrigin';
import { buildLocaleAlternates } from '../../../i18n/urls';

/**
 * MP-4b: Premier room page (Every Inn Cầm Bá Thước). Exists ONLY when BRANCH2_ENABLED="true": with the flag off it is
 * a plain 404 (no static params, not in the sitemap), exactly like before the 2nd branch.
 */
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const room = (await branch2Enabled()) ? getPremierRoom(slug) : null;
  if (!room) return { title: 'Không tìm thấy phòng | Every Inn', robots: { index: false } };
  const origin = await getSiteOrigin();
  const title = `${room.name} | ${BRANCH_CBT.name} – 34 Cầm Bá Thước, P.Cầu Kiệu, TP.HCM`;
  return {
    title,
    description: `${room.name} – ${room.shortDesc} ${BRANCH_CBT.name}: ${BRAND_PITCH}`,
    alternates: buildLocaleAlternates(`/premier/${room.slug}`, 'vi'),
    openGraph: { title, description: room.shortDesc, url: `${origin}/premier/${room.slug}`, images: [{ url: room.photos[0]!.lg, width: 1280, height: 853, alt: room.name }], type: 'website', locale: 'vi_VN', siteName: 'Every Inn' },
  };
}

export default async function PremierRoomPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [branch2On, bookingOn, roomPricingOn] = await Promise.all([branch2Enabled(), webBookingEnabled(), roomPricingEnabled()]);
  if (!branch2On) notFound();
  const room = getPremierRoom(slug);
  if (!room) notFound();
  // RP-4: this studio's own price from Booking Core (null → the static widget, exactly as before)
  const pricingCtx = roomPricingOn ? await loadRoomPricing() : null;
  const panel = panelPropsFor(pricingCtx, room, room.name, bookingOn);
  const others = PREMIER_ROOMS.filter((r) => r.id !== room.id);

  return (
    <>
      <GoogleTag />
      <Branch2Schema />
      <Header showSelfBooking={bookingOn} pricesLink={!roomPricingOn} />
      <main id="room-detail-main" className={panel ? 'pre-detail rp-page' : 'pre-detail'}>
        <nav className="breadcrumb" aria-label="Đường dẫn trang">
          <div className="container">
            <ul>
              <li>
                <Link href="/">Trang chủ</Link>
              </li>
              <li>
                <Link href="/#class-premier">Premier</Link>
              </li>
              <li aria-current="page">{room.name}</li>
            </ul>
          </div>
        </nav>

        <section className="room-detail-header">
          <div className="container">
            <span className="class-tag">Premier · {BRANCH_CBT.name}</span>
            <h1>{room.name}</h1>
            <ul className="pre-tags pre-tags-lg" aria-label="Thông tin phòng">
              <li>
                <PremierIcon name="area" size={15} /> {room.area} m²
              </li>
              <li>
                <PremierIcon name="guests" size={15} /> {room.guestsLabel}
              </li>
              <li>
                <PremierIcon name="floor" size={15} /> Tầng {room.floor}
              </li>
              <li>
                <PremierIcon name="kitchen" size={15} /> {room.kitchen}
              </li>
            </ul>
            <PremierHighlights className="pre-hl-min pre-hl-detail" />
          </div>
        </section>

        <section className="container pre-detail-gallery" aria-label={`Ảnh ${room.name}`}>
          <PremierGallery photos={room.photos} alt={room.name} variant="detail" priority />
        </section>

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
                <h2>Điểm nổi bật của {room.roomNumber}</h2>
                <PremierFeatureList items={room.signature} variant="inline" withNotes />
              </div>

              <PremierPerk />

              <div className="content-block">
                <h2>Tiện nghi mọi studio Premier</h2>
                <PremierFeatureList items={PREMIER_COMMON} />
              </div>

              <div className="content-block">
                <h2>Nơi bạn sẽ ở</h2>
                <p className="loc-pitch">{BRAND_PITCH}</p>
                <ul className="pre-tags" aria-label="Khoảng cách">
                  {PREMIER_LOCATION.map((f) => (
                    <li key={f.label}>
                      <PremierIcon name={f.icon} size={14} /> {f.label}
                    </li>
                  ))}
                </ul>
                <BranchMap branch={BRANCH_CBT} />
              </div>
            </div>

            {panel ? <RoomPricePanel {...panel} /> : <RoomBookingWidget priceClass="premier" />}
          </div>
        </section>

        {others.length > 0 && (
          <section className="related-rooms" aria-label="Phòng Premier khác">
            <div className="container">
              <h2>Phòng Premier khác</h2>
              <div className="pre-grid">
                {others.map((r) => {
                  const info = findRoomPrice(pricingCtx, r);
                  return <PremierRoomCard key={r.id} room={r} fromPrice={info?.from ?? undefined} originalFromPrice={info?.fromOriginal ?? undefined} badge={info?.badge ?? undefined} />;
                })}
              </div>
            </div>
          </section>
        )}
        <GoogleReviews branchId={BRANCH_CBT.id} compact />
      </main>
      <Footer showSelfBooking={bookingOn} showBranch2 />
      <RoomClassNavBar showPremier={branch2On} activeClass="premier" />
      <FloatingContact />
    </>
  );
}
