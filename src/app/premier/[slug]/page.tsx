import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '../../../components/Header';
import Footer from '../../../components/Footer';
import PremierGallery from '../../../components/PremierGallery';
import PremierRoomCard from '../../../components/PremierRoomCard';
import RoomBookingWidget from '../../../components/RoomBookingWidget';
import { AreaIcon, GuestsIcon, FloorIcon, CheckIcon } from '../../../components/Icons';
import { BRANCH_CBT, PREMIER } from '../../../data/branches';
import { PREMIER_ROOMS, getPremierRoom } from '../../../data/premierRooms';
import { branch2Enabled, webBookingEnabled } from '../../../lib/server/bff';

/**
 * MP-4b: Premier room page (Every Inn Cầm Bá Thước). Exists ONLY when BRANCH2_ENABLED="true": with the flag off it is
 * a plain 404 (no static params, not in the sitemap), exactly like before the 2nd branch.
 */
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const room = (await branch2Enabled()) ? getPremierRoom(slug) : null;
  if (!room) return { title: 'Không tìm thấy phòng | Every Inn', robots: { index: false } };
  const title = `${room.name} | ${BRANCH_CBT.name} – 34 Cầm Bá Thước, P.Cầu Kiệu, TP.HCM`;
  return {
    title,
    description: `${room.name} – ${room.shortDesc}`,
    alternates: { canonical: `/premier/${room.slug}` },
    openGraph: { title, description: room.shortDesc, images: [{ url: room.photos[0]!.lg, width: 1280, height: 853, alt: room.name }], type: 'website', locale: 'vi_VN', siteName: 'Every Inn' },
  };
}

export default async function PremierRoomPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [branch2On, bookingOn] = await Promise.all([branch2Enabled(), webBookingEnabled()]);
  if (!branch2On) notFound();
  const room = getPremierRoom(slug);
  if (!room) notFound();
  const others = PREMIER_ROOMS.filter((r) => r.id !== room.id);

  return (
    <>
      <Header showSelfBooking={bookingOn} />
      <main id="room-detail-main" className="pre-detail">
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
            <div className="room-detail-meta">
              <span>
                <AreaIcon /> {room.area}m²
              </span>
              <span>
                <GuestsIcon /> Tối đa {room.guests} khách
              </span>
              <span>
                <FloorIcon /> Tầng {room.floor}
              </span>
              <span>🍳 {room.kitchen}</span>
            </div>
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
                <h2>Tiện nghi</h2>
                <div className="amenities-grid">
                  {room.amenities.map((label) => (
                    <div key={label} className="amenity-item">
                      <CheckIcon />
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="content-block">
                <h2>Đặc quyền Premier & chi nhánh</h2>
                <ul className="pre-highlights">
                  {PREMIER.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <p className="pre-address">📍 {BRANCH_CBT.address}</p>
              </div>
            </div>

            <RoomBookingWidget priceClass="premier" />
          </div>
        </section>

        {others.length > 0 && (
          <section className="related-rooms" aria-label="Phòng Premier khác">
            <div className="container">
              <h2>Phòng Premier khác</h2>
              <div className="pre-grid">
                {others.map((r) => (
                  <PremierRoomCard key={r.id} room={r} />
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
      <Footer showSelfBooking={bookingOn} showBranch2 />
    </>
  );
}
