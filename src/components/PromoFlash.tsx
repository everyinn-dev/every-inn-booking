'use client';
import React from 'react';
import { getEffectivePrices, type RoomClassKey } from '../data/pricing';

/**
 * The pulsing "-15%" on a room card on the days the landing promo applies (data/pricing.ts PRICE_MANAGER.promo).
 * Evaluated in the guest's browser clock (VN) — the server only renders a first guess.
 */
export default function PromoFlash({ priceClass, className = 'room-sale-badge' }: { priceClass: RoomClassKey; className?: string }) {
  const { isSale, badgeText } = getEffectivePrices(priceClass);
  if (!isSale) return null;
  return (
    <span className={className} suppressHydrationWarning>
      {badgeText}
    </span>
  );
}
