'use client';
/**
 * MP-4b: landscape photo gallery for Premier rooms (card + detail page). 3:2 frame so a wide room photo is seen whole,
 * cross-fade between photos, swipe on phones, arrows on hover devices, dots / counter, thumbnail strip on the detail
 * page. Only the current photo and its neighbours are mounted (light on mobile data). Photos come from this Worker's
 * static assets (Cloudflare CDN): 720 px for phones / cards, 1280 px for wide screens.
 */
import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import type { PremierPhoto } from '../data/premierRooms';

interface Props {
  photos: PremierPhoto[];
  alt: string;
  variant: 'card' | 'detail';
  /** card: tapping the photo opens the room page */
  href?: string;
  /** first photo eager-loads (above the fold) */
  priority?: boolean;
}

const SIZES = {
  card: '(min-width: 1024px) 560px, (min-width: 640px) 50vw, 100vw',
  detail: '(min-width: 820px) 760px, 100vw',
};

export default function PremierGallery({ photos, alt, variant, href, priority = false }: Props) {
  const [index, setIndex] = useState(0);
  const touch = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const total = photos.length;

  const go = useCallback((next: number) => setIndex(((next % total) + total) % total), [total]);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (t) touch.current = { x: t.clientX, y: t.clientY, moved: false };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    const t = e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    // horizontal swipe only (vertical = the page scrolls)
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      start.moved = true;
      go(index + (dx < 0 ? 1 : -1));
    }
  };
  // a swipe must not also open the room page
  const onClickCapture = (e: React.MouseEvent) => {
    if (touch.current?.moved) {
      e.preventDefault();
      e.stopPropagation();
      touch.current = null;
    }
  };

  if (total === 0) return null;

  const frame = (
    <div className="pg-frame" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onClickCapture={onClickCapture}>
      {photos.map((p, i) => {
        const near = i === index || i === (index + 1) % total || i === (index - 1 + total) % total;
        if (!near) return null;
        return (
          <img
            key={p.sm}
            className={`pg-img${i === index ? ' is-active' : ''}`}
            src={p.sm}
            srcSet={`${p.sm} 720w, ${p.lg} 1280w`}
            sizes={SIZES[variant]}
            alt={`${alt} – ảnh ${i + 1}/${total}`}
            width={1280}
            height={853}
            loading={i === 0 && priority ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            aria-hidden={i !== index}
          />
        );
      })}
      {total > 1 && <span className="pg-count">{`${index + 1}/${total}`}</span>}
    </div>
  );

  return (
    <div className={`pg pg-${variant}`} aria-roledescription="carousel" aria-label={`Ảnh ${alt}`}>
      {href ? (
        <Link href={href} className="pg-link" aria-label={`Xem chi tiết ${alt}`}>
          {frame}
        </Link>
      ) : (
        frame
      )}

      {total > 1 && (
        <>
          <button type="button" className="pg-btn pg-prev" onClick={() => go(index - 1)} aria-label="Ảnh trước">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <button type="button" className="pg-btn pg-next" onClick={() => go(index + 1)} aria-label="Ảnh sau">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
          {variant === 'card' && (
            <div className="pg-dots" role="tablist" aria-label="Chọn ảnh">
              {photos.map((p, i) => (
                <button
                  key={p.sm}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Ảnh ${i + 1}`}
                  className={`pg-dot${i === index ? ' is-active' : ''}`}
                  onClick={() => go(i)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {variant === 'detail' && total > 1 && (
        <div className="pg-thumbs" role="tablist" aria-label="Chọn ảnh">
          {photos.map((p, i) => (
            <button
              key={p.sm}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Ảnh ${i + 1}`}
              className={`pg-thumb${i === index ? ' is-active' : ''}`}
              onClick={() => go(i)}
            >
              <img src={p.sm} alt="" width={120} height={80} loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
