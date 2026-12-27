'use client';

import React, { useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import { RoomInfo } from '../data/rooms';
import { BASE_PRICES, getCheapestPrice, fmtVND } from '../data/pricing';
import { DEFAULT_LOCALE, formatMoney, isDayStayOnlyLocale } from '@/i18n/locales';
import { getDictionary } from '@/i18n/dictionaries';
import { localeRoomPath } from '@/i18n/urls';
import { AreaIcon, GuestsIcon, FloorIcon } from './Icons';

interface RoomCardProps {
  room: RoomInfo;
  /** RP-4 / PC-4: this room's cheapest price from Booking Core (after public promo); else the static class price */
  fromPrice?: number;
  /** PC-4: original list price when `fromPrice` is discounted by Core */
  originalFromPrice?: number;
  /** PC-3: the promotion sticker from Booking Core ("-15%"); absent = none */
  badge?: string;
  locale?: string;
}

export default function RoomCard({ room, fromPrice, originalFromPrice, badge, locale = DEFAULT_LOCALE }: RoomCardProps) {
  const dayOnly = isDayStayOnlyLocale(locale);
  const dict = getDictionary(locale);
  const tr = dict.rooms.roomTranslations[room.id];
  const cheapest =
    fromPrice ?? (dayOnly ? BASE_PRICES[room.priceClass].dayroom : getCheapestPrice(room.priceClass));

  const images = room.images.gallery?.length ? room.images.gallery : [room.images.thumbnail];
  const total = images.length;
  const [currentIndex, setCurrentIndex] = useState(0);

  // Swipe gesture tracking
  const touchStartX = useRef<number>(0);
  const touchStartY = useRef<number>(0);
  const isDragging = useRef<boolean>(false);
  const didSwipe = useRef<boolean>(false);

  const prevSlide = useCallback((e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (total <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  const nextSlide = useCallback((e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (total <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % total);
  }, [total]);

  // Touch handlers for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    didSwipe.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const diffX = e.touches[0].clientX - touchStartX.current;
    const diffY = e.touches[0].clientY - touchStartY.current;
    if (Math.abs(diffX) > 10 && Math.abs(diffX) > Math.abs(diffY)) {
      didSwipe.current = true;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const diffX = e.changedTouches[0].clientX - touchStartX.current;
    const diffY = e.changedTouches[0].clientY - touchStartY.current;
    if (Math.abs(diffX) > 35 && Math.abs(diffX) > Math.abs(diffY)) {
      didSwipe.current = true;
      if (diffX > 0) {
        prevSlide();
      } else {
        nextSlide();
      }
    }
  };

  // Mouse drag handlers for desktop
  const handleMouseDown = (e: React.MouseEvent) => {
    touchStartX.current = e.clientX;
    touchStartY.current = e.clientY;
    isDragging.current = true;
    didSwipe.current = false;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current) return;
    const diffX = e.clientX - touchStartX.current;
    const diffY = e.clientY - touchStartY.current;
    if (Math.abs(diffX) > 10 && Math.abs(diffX) > Math.abs(diffY)) {
      didSwipe.current = true;
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (!isDragging.current) return;
    isDragging.current = false;
    const diffX = e.clientX - touchStartX.current;
    const diffY = e.clientY - touchStartY.current;
    if (Math.abs(diffX) > 35 && Math.abs(diffX) > Math.abs(diffY)) {
      didSwipe.current = true;
      if (diffX > 0) {
        prevSlide();
      } else {
        nextSlide();
      }
    }
  };

  // Prevent navigation if user was swiping images
  const handleClickCapture = (e: React.MouseEvent) => {
    if (didSwipe.current) {
      e.preventDefault();
      e.stopPropagation();
      didSwipe.current = false;
    }
  };

  return (
    <Link
      href={localeRoomPath(room.id, locale)}
      className="room-card"
      aria-label={dayOnly ? `View ${room.name}` : `Xem phòng ${room.name}`}
      onClickCapture={handleClickCapture}
    >
      <div
        className="room-img"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          isDragging.current = false;
        }}
      >
        <div
          className="room-img-track"
          style={{ transform: `translateX(-${currentIndex * 100}%)` }}
        >
          {images.map((src, idx) => {
            const isLocalWebp = src.endsWith('-1080.webp');
            const smSrc = isLocalWebp ? src.replace('-1080.webp', '-720.webp') : src;
            return (
              <img
                key={idx}
                src={smSrc}
                srcSet={isLocalWebp ? `${smSrc} 720w, ${src} 1080w` : undefined}
                sizes={isLocalWebp ? '(min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw' : undefined}
                alt={dayOnly ? `${room.name} – photo ${idx + 1}` : `${room.name} – ảnh ${idx + 1}`}
                width="1080"
                height="1350"
                loading={idx === 0 ? 'eager' : 'lazy'}
                decoding="async"
                draggable={false}
              />
            );
          })}
        </div>

        <span className="room-badge">{dict.rooms.floorLabel(room.floor)}</span>
        {badge && <span className="room-sale-badge">{badge}</span>}

        {total > 1 && (
          <>
            <button
              type="button"
              className="card-arrow prev"
              onClick={prevSlide}
              aria-label={dayOnly ? `Previous photo of ${room.name}` : `Xem ảnh trước của phòng ${room.name}`}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              className="card-arrow next"
              onClick={nextSlide}
              aria-label={dayOnly ? `Next photo of ${room.name}` : `Xem ảnh sau của phòng ${room.name}`}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>

            <div className="card-dots" aria-hidden="true">
              {images.map((_, idx) => (
                <span
                  key={idx}
                  className={`card-dot ${idx === currentIndex ? 'active' : ''}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setCurrentIndex(idx);
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="room-info">
        <h4>{room.name}</h4>
        <div className="room-meta">
          <span>
            <AreaIcon /> {room.area}m²
          </span>
          <span>
            <GuestsIcon /> {dict.rooms.guestsLabel(room.guests)}
          </span>
          <span>
            <FloorIcon /> {dict.rooms.floorLabel(room.floor)}
          </span>
        </div>
        <p className="room-short-desc">{dayOnly && tr ? tr.shortDesc : room.shortDesc}</p>
        <div className="room-price">
          <span className="price-amount">
            {dayOnly ? (
              <>
                {originalFromPrice && originalFromPrice > cheapest && <s className="room-price-orig">{formatMoney(originalFromPrice, locale)}</s>}
                {dict.rooms.fromPrefix} {formatMoney(cheapest, locale)}{dict.rooms.perNightSuffix}
              </>
            ) : (
              <>
                {originalFromPrice && originalFromPrice > cheapest && <s className="room-price-orig">{fmtVND(originalFromPrice)}</s>}
                Từ {fmtVND(cheapest)}
              </>
            )}
          </span>
          <span className="book-link">{dict.rooms.viewRoomCta}</span>
        </div>
      </div>
    </Link>
  );
}
