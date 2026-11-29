import React from 'react';
import Link from 'next/link';
import PremierGallery from './PremierGallery';
import { getCheapestPrice, fmtVND } from '../data/pricing';
import type { PremierRoom } from '../data/premierRooms';

/** MP-4b: landscape Premier room card (full-width photo strip, facts, from-price, link to /premier/<slug>). */
export default function PremierRoomCard({ room, priority = false }: { room: PremierRoom; priority?: boolean }) {
  const href = `/premier/${room.slug}`;
  return (
    <article className="pre-card" aria-label={room.name}>
      <div className="pre-card-media">
        <PremierGallery photos={room.photos} alt={room.name} variant="card" href={href} priority={priority} />
        <span className="pre-card-tag">Tầng {room.floor}</span>
      </div>
      <div className="pre-card-body">
        <div className="pre-card-title">
          <h4>
            <Link href={href}>{room.name}</Link>
          </h4>
          <span className="pre-card-price">từ {fmtVND(getCheapestPrice('premier'))}</span>
        </div>
        <ul className="pre-card-facts">
          <li>{room.area} m²</li>
          <li>Tối đa {room.guests} khách</li>
          <li>{room.kitchen}</li>
        </ul>
        <p className="pre-card-desc">{room.shortDesc}</p>
      </div>
    </article>
  );
}
