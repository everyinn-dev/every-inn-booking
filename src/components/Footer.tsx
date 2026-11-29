import React from 'react';
import Link from 'next/link';
import { LOGO_URL } from '@/data/rooms';
import { BRANCH_CBT } from '@/data/branches';

/** `showBranch2` = BRANCH2_ENABLED (MP-4): the 2nd address renders only when on. */
export default function Footer({ showSelfBooking = false, showBranch2 = false }: { showSelfBooking?: boolean; showBranch2?: boolean }) {
  return (
    <footer className="site-footer" role="contentinfo">
      <div className="container footer-inner">
        <Link href="/" className="logo footer-logo" aria-label="Every Inn – Trang chủ">
          <img
            src={LOGO_URL}
            alt="Every Inn Logo"
            className="logo-img footer-logo-img"
            width="52"
            height="52"
          />
          <span className="logo-text">EVERY INN</span>
        </Link>
        <p className="footer-tagline">Hotels · Homes · Everything In</p>
        <address className="footer-address">
          69/24L1 Nguyễn Công Hoan, Phường Cầu Kiệu (Quận Phú Nhuận cũ), Thành phố Hồ Chí Minh.
        </address>
        {showBranch2 && <address className="footer-address">{BRANCH_CBT.name}: {BRANCH_CBT.address}</address>}
        <div className="footer-links">
          <a
            href="https://www.instagram.com/everyinn.home/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram @everyinn.home"
          >
            @everyinn.home
          </a>
          <a
            href="https://maps.app.goo.gl/pVwBsHvNMaGWDGZz8"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Every Inn trên Google Maps"
          >
            Google Maps
          </a>
          {showSelfBooking && <Link href="/checkin">🔑 Tra cứu mã phòng & hướng dẫn check-in</Link>}
          <a href="tel:+840906314109">0906.314.109</a>
          <a href="mailto:hi.everyinn@gmail.com">hi.everyinn@gmail.com</a>
        </div>
        <p className="footer-copy">© 2026 Every Inn. All rights reserved.</p>
      </div>
    </footer>
  );
}
