import React from 'react';
import Link from 'next/link';
import { LOGO_URL } from '@/data/rooms';
import { BRANCH_CBT, BRANCH_PXL } from '@/data/branches';
import { HOTLINE, HOTLINE_TEL, IG_URL, MESSENGER_URL, WHATSAPP_URL, ZALO_URL } from '@/data/contact';
import { DEFAULT_LOCALE, isDayStayOnlyLocale } from '@/i18n/locales';
import { getDictionary } from '@/i18n/dictionaries';
import { localeHomePath, localePolicyPath } from '@/i18n/urls';
import { IgIcon, MessengerIcon, WhatsAppIcon, ZaloIcon } from './Icons';

/** `showBranch2` = BRANCH2_ENABLED (MP-4): the 2nd address renders only when on. */
export default function Footer({
  showSelfBooking = false,
  showBranch2 = false,
  locale = DEFAULT_LOCALE,
}: {
  showSelfBooking?: boolean;
  showBranch2?: boolean;
  locale?: string;
}) {
  const dict = getDictionary(locale);
  const dayOnly = isDayStayOnlyLocale(locale);
  const addrPxl = dict.rooms.branchAddresses[BRANCH_PXL.id] ?? BRANCH_PXL;
  const addrCbt = dict.rooms.branchAddresses[BRANCH_CBT.id] ?? BRANCH_CBT;

  return (
    <footer className="site-footer" role="contentinfo">
      <div className="container footer-inner">
        <Link href={localeHomePath(locale)} className="logo footer-logo" aria-label={dict.nav.homeAria}>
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
          {addrPxl.name}: {addrPxl.address}
        </address>
        {showBranch2 && <address className="footer-address">{addrCbt.name}: {addrCbt.address}</address>}
        <a className="footer-call" href={HOTLINE_TEL} data-track="phone_click" aria-label={`${dict.nav.callAria} ${HOTLINE}`}>
          <strong>
            <span aria-hidden="true">📞</span> {HOTLINE}
          </strong>
          <small>{dayOnly ? dict.footer.tapToCall : 'Bấm để gọi'}</small>
        </a>
        <div className="footer-social" role="group" aria-label="Nhắn tin cho Every Inn">
          <a href={ZALO_URL} target="_blank" rel="noopener noreferrer" data-track="zalo_click" aria-label="Zalo Every Inn">
            <ZaloIcon size={22} />
          </a>
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" data-track="whatsapp_click" aria-label="WhatsApp Every Inn">
            <WhatsAppIcon size={22} />
          </a>
          <a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" data-track="messenger_click" aria-label="Messenger Every Inn">
            <MessengerIcon size={22} />
          </a>
          <a href={IG_URL} target="_blank" rel="noopener noreferrer" data-track="instagram_click" aria-label="Instagram @everyinn.home">
            <IgIcon />
          </a>
        </div>
        <div className="footer-links">
          <Link href={localePolicyPath(locale)}>{dict.footer.policyLink}</Link>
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
          <a href="mailto:hi.everyinn@gmail.com">hi.everyinn@gmail.com</a>
        </div>
        <p className="footer-copy">© 2026 Every Inn. All rights reserved.</p>
      </div>
    </footer>
  );
}
