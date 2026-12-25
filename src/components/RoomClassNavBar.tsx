'use client';

import React, { useEffect, useMemo, useState } from 'react';

export type NavRoomClass = 'premier' | 'signature' | 'haven';

export interface RoomClassNavBarProps {
  showPremier?: boolean;
  /** Provided on room detail pages (`/room/[id]`, `/premier/[slug]`) to highlight current class and jump back to Home anchors */
  activeClass?: NavRoomClass;
  /** Home path prefix (`"/"` for default VI, `"/en"` etc. for other locales) */
  homePath?: string;
  /** Left compact label (`"Hạng phòng"` in VI, `"Rooms"` in EN) */
  label?: string;
  ariaLabel?: string;
}

interface ClassNavItem {
  key: NavRoomClass;
  name: string;
  anchorId: string;
}

/**
 * MKT-1b — Mobile (< 768px) bottom room-class quick navigation bar.
 * Single horizontal row: "Hạng phòng" + [Premier] · [Signature] · [Haven].
 * Preserves ?utm_*&gclid=... query strings strictly before #class-* hash.
 */
export default function RoomClassNavBar({
  showPremier = false,
  activeClass,
  homePath = '/',
  label = 'Hạng phòng',
  ariaLabel = 'Điều hướng nhanh hạng phòng',
}: RoomClassNavBarProps) {
  const items = useMemo<ClassNavItem[]>(() => {
    const list: ClassNavItem[] = [];
    if (showPremier) {
      list.push({ key: 'premier', name: 'Premier', anchorId: 'class-premier' });
    }
    list.push(
      { key: 'signature', name: 'Signature', anchorId: 'class-signature' },
      { key: 'haven', name: 'Haven', anchorId: 'class-haven' },
    );
    return list;
  }, [showPremier]);

  const [observedClass, setObservedClass] = useState<NavRoomClass | null>(null);
  const currentClass = activeClass ?? observedClass;

  useEffect(() => {
    if (activeClass) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const elements = items
      .map((item) => ({ key: item.key, el: document.getElementById(item.anchorId) }))
      .filter((entry): entry is { key: NavRoomClass; el: HTMLElement } => entry.el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const matched = elements.find((e) => e.el === entry.target);
            if (matched) setObservedClass(matched.key);
          }
        }
      },
      { rootMargin: '-20% 0px -60% 0px', threshold: 0.01 },
    );

    for (const { el } of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [activeClass, items]);

  const normalizedHome = homePath === '/' ? '/' : homePath.replace(/\/+$/, '');

  const buildHref = (anchorId: string) => {
    if (!activeClass) return `#${anchorId}`;
    return normalizedHome === '/' ? `/#${anchorId}` : `${normalizedHome}#${anchorId}`;
  };

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>, item: ClassNavItem) => {
    if (!activeClass) {
      const target = document.getElementById(item.anchorId);
      if (!target) return;
      e.preventDefault();
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      setObservedClass(item.key);
      const nextUrl = `${window.location.pathname}${window.location.search}#${item.anchorId}`;
      window.history.replaceState(null, '', nextUrl);
      return;
    }

    // On room detail pages, preserve any Google Ads / UTM query string (?gclid=...&utm_*=...) before #hash
    if (window.location.search) {
      e.preventDefault();
      const base = normalizedHome === '/' ? '/' : normalizedHome;
      window.location.assign(`${base}${window.location.search}#${item.anchorId}`);
    }
  };

  return (
    <nav className="ei-class-bar" aria-label={ariaLabel}>
      <span className="ei-class-bar-label">{label}</span>
      <div className="ei-class-bar-pills">
        {items.map((item) => {
          const isActive = currentClass === item.key;
          return (
            <a
              key={item.key}
              href={buildHref(item.anchorId)}
              className={`ei-class-pill${isActive ? ' is-active' : ''}`}
              aria-current={isActive ? 'true' : undefined}
              onClick={(e) => handleClick(e, item)}
            >
              {item.name}
            </a>
          );
        })}
      </div>
    </nav>
  );
}
