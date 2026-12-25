import React from 'react';

export const AreaIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="2" />
  </svg>
);

export const GuestsIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

export const FloorIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </svg>
);

export const IgIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

/** Zalo: speech bubble with the "Zalo" mark (currentColor, so it follows the button colour). */
export const ZaloIcon = ({ size = 18 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
    <path d="M12 3C6.75 3 2.5 6.6 2.5 11.05c0 2.5 1.33 4.73 3.43 6.21L5.3 20.5l3.66-1.86c.96.27 1.98.41 3.04.41 5.25 0 9.5-3.6 9.5-8S17.25 3 12 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <text x="12" y="13.6" textAnchor="middle" fontSize="6.4" fontWeight="700" fontFamily="Arial, sans-serif" fill="currentColor">Zalo</text>
  </svg>
);

/** Messenger: the bubble with the lightning zig-zag (currentColor). */
export const MessengerIcon = ({ size = 18 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
    <path d="M12 2.8C6.8 2.8 2.8 6.6 2.8 11.6c0 2.6 1.1 4.9 2.9 6.5v3.1l2.9-1.6c1 .3 2.2.5 3.4.5 5.2 0 9.2-3.8 9.2-8.6S17.2 2.8 12 2.8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="m6.8 14.2 3.1-4.9 2.6 2.1 3.2-2.1-3.1 4.9-2.6-2.1-3.2 2.1Z" fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
  </svg>
);

/** WhatsApp: chat circle with handset silhouette (currentColor). */
export const WhatsAppIcon = ({ size = 18 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
    <path d="M12.04 2.8a9 9 0 0 0-7.77 13.54L3.1 20.9l4.7-1.15A9 9 0 1 0 12.04 2.8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M9.3 8.5c-.2-.45-.42-.46-.62-.47h-.53c-.2 0-.5.07-.76.36-.26.29-1 1-1 2.42s1.02 2.8 1.17 3c.14.19 1.98 3.17 4.89 4.32 2.42.95 2.91.76 3.44.71.52-.05 1.7-.7 1.94-1.37.24-.67.24-1.25.17-1.37-.07-.12-.26-.19-.55-.33-.29-.15-1.7-.84-1.97-.94-.26-.1-.45-.14-.65.15-.19.29-.74.93-.91 1.12-.17.2-.33.22-.62.08-.29-.15-1.22-.45-2.32-1.44-.86-.76-1.44-1.7-1.6-1.99-.17-.29-.02-.45.12-.59.13-.13.29-.34.43-.5.15-.17.2-.29.29-.48.1-.2.05-.36-.02-.5-.08-.15-.63-1.56-.88-2.1Z" fill="currentColor" />
  </svg>
);

/** Phone handset icon for hotline CTAs (currentColor). */
export const PhoneIcon = ({ size = 18 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
);

export const BedIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="2" y="7" width="20" height="14" rx="2" />
    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
  </svg>
);

export const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const CalendarIcon = ({ size = 18 }: { size?: number }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="4" width="18" height="18" rx="3" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

