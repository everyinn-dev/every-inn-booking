import React from 'react';
import Link from 'next/link';
import PremierGallery from './PremierGallery';
import { PremierIcon } from './PremierIcons';
import { getCheapestPrice, fmtVND } from '../data/pricing';
import type { PremierRoom } from '../data/premierRooms';

/**
 * MP-4c: landscape Premier studio card. Tags: 3 neutral facts (area · guests · kitchen) + the studio's own
 * highlight(s) as accent tags, all with the same line icons.
 * The whole card opens the studio: the photo is its own link (so swiping still works) and the title link stretches
 * over the text area (`.pre-card-link::after`).
 */
export default function PremierRoomCard({ room, priority = false, fromPrice, originalFromPrice, badge }: { room: PremierRoom; priority?: boolean; fromPrice?: number; originalFromPrice?: number; badge?: string }) {
  const href = `/premier/${room.slug}`;
  const cheapest = fromPrice ?? getCheapestPrice('premier');
  return (
    <article className="pre-card" aria-label={room.name}>
      <div className="pre-card-media">
        <PremierGallery photos={room.photos} alt={room.name} variant="card" href={href} priority={priority} />
        <span className="pre-card-tag">Tầng {room.floor}</span>
        {/* PC-3: sticker from Booking Core's public promotions */}
        {badge && <span className="room-sale-badge">{badge}</span>}
      </div>
      <div className="pre-card-body">
        <div className="pre-card-title">
          <h4>
            <Link href={href} className="pre-card-link">
              {room.name}
            </Link>
          </h4>
          <span className="pre-card-price">
            {originalFromPrice && originalFromPrice > cheapest && <s className="pre-card-price-orig">{fmtVND(originalFromPrice)}</s>}
            từ {fmtVND(cheapest)}
          </span>
        </div>
        <ul className="pre-tags" aria-label="Thông tin phòng">
          <li>
            <PremierIcon name="area" size={14} /> {room.area} m²
          </li>
          <li>
            <PremierIcon name="guests" size={14} /> {room.guestsLabel}
          </li>
          <li>
            <PremierIcon name="kitchen" size={14} /> {room.kitchen}
          </li>
          {room.signature.map((f) => (
            <li key={f.label} className="is-accent">
              <PremierIcon name={f.icon} size={14} /> {f.label}
            </li>
          ))}
        </ul>
        <p className="pre-card-desc">{room.shortDesc}</p>
      </div>
    </article>
  );
}
