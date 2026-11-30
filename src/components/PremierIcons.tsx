import React from 'react';

/**
 * MP-4c: one line-icon set for Premier tags / features (24×24, stroke = currentColor, 1.7 px) so every tag on the
 * landing reads the same. Keys are what data/premierRooms.ts uses.
 */
export type PremierIconKey =
  | 'area'
  | 'guests'
  | 'kitchen'
  | 'window'
  | 'balcony'
  | 'garden'
  | 'bedroom'
  | 'landmark'
  | 'street'
  | 'projector'
  | 'wifi'
  | 'microwave'
  | 'hood'
  | 'wardrobe'
  | 'table'
  | 'mirror'
  | 'gift'
  | 'plane'
  | 'pin'
  | 'car'
  | 'parking'
  | 'floor';

const PATHS: Record<PremierIconKey, React.ReactNode> = {
  area: (
    <>
      <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
    </>
  ),
  guests: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8" />
      <path d="M16 5.2a3 3 0 0 1 0 5.6M17.5 14.5c1.6.6 2.7 2.2 3 4.5" />
    </>
  ),
  kitchen: (
    <>
      <path d="M4 10h16v2a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6v-2Z" />
      <path d="M2.5 10h1.5M20 10h1.5M9 6.5c0-1 1-1.5 1-2.5M13 6.5c0-1 1-1.5 1-2.5" />
    </>
  ),
  window: (
    <>
      <rect x="4" y="3.5" width="16" height="17" rx="1.2" />
      <path d="M12 3.5v17M4 12h16" />
    </>
  ),
  balcony: (
    <>
      <path d="M6 11V4.5h12V11" />
      <path d="M3 11h18M4.5 11v9M19.5 11v9M3 20h18M8.5 11v9M12 11v9M15.5 11v9" />
    </>
  ),
  garden: (
    <>
      <path d="M12 21v-8" />
      <path d="M12 13c0-4 2.5-7 7-7 0 4.5-3 7-7 7Z" />
      <path d="M12 15c0-3.2-2-5.5-6-5.5 0 3.6 2.4 5.5 6 5.5Z" />
    </>
  ),
  bedroom: (
    <>
      <path d="M3 19v-8.5M21 19v-5a2.5 2.5 0 0 0-2.5-2.5H3" />
      <path d="M3 16h18M7.5 11.5V10a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 12.5 10v1.5" />
    </>
  ),
  landmark: (
    <>
      <path d="M12 2.5v3M10 21l1-15.5h2L14 21" />
      <path d="M7 21h10M9.3 13h5.4" />
    </>
  ),
  street: (
    <>
      <path d="M3 21V10l5-3v14M8 21V4l6 3v14M14 21v-9l7 2v7M2 21h20" />
    </>
  ),
  projector: (
    <>
      <rect x="2.5" y="8" width="19" height="9" rx="2" />
      <circle cx="16" cy="12.5" r="2.4" />
      <path d="M6 12.5h4M5 17v2M19 17v2" />
    </>
  ),
  wifi: (
    <>
      <path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.3a9.5 9.5 0 0 1 13 0M8.7 15.6a5 5 0 0 1 6.6 0" />
      <circle cx="12" cy="19" r="1" />
    </>
  ),
  microwave: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="1.5" />
      <rect x="5.5" y="8" width="9" height="8" rx="1" />
      <path d="M18 8.5v1M18 12v1M18 15.5v.5" />
    </>
  ),
  hood: (
    <>
      <path d="M9 3h6v5H9zM4 13l5-5h6l5 5H4Z" />
      <path d="M8 16.5v1M12 16.5v3M16 16.5v1" />
    </>
  ),
  wardrobe: (
    <>
      <rect x="4.5" y="3" width="15" height="17" rx="1" />
      <path d="M12 3v17M10 11v2M14 11v2M6.5 20v1.5M17.5 20v1.5" />
    </>
  ),
  table: (
    <>
      <path d="M4 8h16M6 8l-1 13M18 8l1 13M8 8v4h8V8" />
    </>
  ),
  mirror: (
    <>
      <ellipse cx="12" cy="10" rx="5.5" ry="7.5" />
      <path d="M12 17.5V21M8.5 21h7M9.5 8.5l2-2M10 12l4-4" />
    </>
  ),
  gift: (
    <>
      <rect x="3.5" y="8" width="17" height="4" rx="1" />
      <path d="M5 12v8.5h14V12M12 8v12.5" />
      <path d="M12 8c-1.5-3.5-5.5-3.5-5.5-1S12 8 12 8Zm0 0c1.5-3.5 5.5-3.5 5.5-1S12 8 12 8Z" />
    </>
  ),
  plane: (
    <>
      <path d="M10.5 13.5 4 12l-1.5 1.5 5 2.5 2.5 5L11.5 19.5 10 13" />
      <path d="M10 14 19 5c1-1 2.5-1.2 2.8-.8.4.3.2 1.8-.8 2.8l-9 9" />
      <path d="m13.5 10.5-2-7.5L13 1.5l5 6" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  car: (
    <>
      <path d="M4 16.5V12l2-5h12l2 5v4.5" />
      <path d="M3 12h18v4.5H3zM7 16.5V19M17 16.5V19" />
      <circle cx="7.5" cy="14.2" r=".6" />
      <circle cx="16.5" cy="14.2" r=".6" />
    </>
  ),
  parking: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M10 17V7.5h3a2.75 2.75 0 0 1 0 5.5h-3" />
    </>
  ),
  floor: (
    <>
      <path d="M4 20h4v-4h4v-4h4V8h4" />
    </>
  ),
};

export function PremierIcon({ name, size = 16, className }: { name: PremierIconKey; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
