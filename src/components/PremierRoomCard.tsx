import React from 'react';
import Link from 'next/link';
import PremierGallery from './PremierGallery';
import { PremierIcon } from './PremierIcons';
import { BASE_PRICES, getCheapestPrice, fmtVND } from '../data/pricing';
import type { PremierRoom } from '../data/premierRooms';
import { DEFAULT_LOCALE, formatMoney, isDayStayOnlyLocale } from '@/i18n/locales';
import { getDictionary } from '@/i18n/dictionaries';
import { localePremierPath } from '@/i18n/urls';

/**
 * MP-4c: landscape Premier studio card. Tags: 3 neutral facts (area · guests · kitchen) + the studio's own
 * highlight(s) as accent tags, all with the same line icons.
 * The whole card opens the studio: the photo is its own link (so swiping still works) and the title link stretches
 * over the text area (`.pre-card-link::after`).
 */
export default function PremierRoomCard({
  room,
  priority = false,
  fromPrice,
  originalFromPrice,
  badge,
  locale = DEFAULT_LOCALE,
}: {
  room: PremierRoom;
  priority?: boolean;
  fromPrice?: number;
  originalFromPrice?: number;
  badge?: string;
  locale?: string;
}) {
  const dayOnly = isDayStayOnlyLocale(locale);
  const dict = getDictionary(locale);
  const tr = dict.rooms.premierTranslations[room.slug];
  const href = localePremierPath(room.slug, locale);
  const cheapest = fromPrice ?? (dayOnly ? BASE_PRICES.premier.dayroom : getCheapestPrice('premier'));

  return (
    <article className="pre-card" aria-label={room.name}>
      <div className="pre-card-media">
        <PremierGallery photos={room.photos} alt={room.name} variant="card" href={href} priority={priority} />
        <span className="pre-card-tag">{dict.rooms.floorLabel(room.floor)}</span>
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
            {dayOnly ? (
              <>
                {originalFromPrice && originalFromPrice > cheapest && <s className="pre-card-price-orig">{formatMoney(originalFromPrice, locale)}</s>}
                {dict.rooms.fromPrefix} {formatMoney(cheapest, locale)}{dict.rooms.perNightSuffix}
              </>
            ) : (
              <>
                {originalFromPrice && originalFromPrice > cheapest && <s className="pre-card-price-orig">{fmtVND(originalFromPrice)}</s>}
                từ {fmtVND(cheapest)}
              </>
            )}
          </span>
        </div>
        <ul className="pre-tags" aria-label={dayOnly ? 'Room details' : 'Thông tin phòng'}>
          <li>
            <PremierIcon name="area" size={14} /> {room.area} m²
          </li>
          <li>
            <PremierIcon name="guests" size={14} /> {dayOnly && tr ? tr.guestsLabel : room.guestsLabel}
          </li>
          <li>
            <PremierIcon name="kitchen" size={14} /> {dayOnly && tr ? tr.kitchen : room.kitchen}
          </li>
          {room.signature.map((f, idx) => {
            const label = dayOnly && tr?.signature[idx] ? tr.signature[idx]!.label : f.label;
            return (
              <li key={f.label} className="is-accent">
                <PremierIcon name={f.icon} size={14} /> {label}
              </li>
            );
          })}
        </ul>
        <p className="pre-card-desc">{dayOnly && tr ? tr.shortDesc : room.shortDesc}</p>
      </div>
    </article>
  );
}
