import React from "react";
import { HOTLINE, HOTLINE_TEL, MESSENGER_URL, WHATSAPP_URL, ZALO_URL } from "@/data/contact";
import { MessengerIcon, PhoneIcon, WhatsAppIcon, ZaloIcon } from "./Icons";

/**
 * MKT-1 — Floating quick-contact bar on public marketing pages.
 * Pure Server Component (0 bytes client JS, 0ms INP impact).
 * Positioned bottom-left and lifts automatically above `.rp-bar` on mobile room detail pages (`body:has(.rp-bar)`).
 */
export default function FloatingContact() {
  return (
    <nav className="ei-float-contact" aria-label="Liên hệ nhanh Every Inn">
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="ei-fc-btn is-whatsapp"
        data-track="whatsapp_click"
        aria-label="Nhắn WhatsApp Every Inn"
      >
        <WhatsAppIcon size={18} />
        <span>WhatsApp</span>
      </a>
      <a
        href={ZALO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="ei-fc-btn is-zalo"
        data-track="zalo_click"
        aria-label="Nhắn Zalo Every Inn"
      >
        <ZaloIcon size={18} />
        <span>Zalo</span>
      </a>
      <a
        href={MESSENGER_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="ei-fc-btn is-messenger"
        data-track="messenger_click"
        aria-label="Nhắn Messenger Every Inn"
      >
        <MessengerIcon size={18} />
        <span className="ei-fc-hide-xs">Messenger</span>
      </a>
      <a
        href={HOTLINE_TEL}
        className="ei-fc-btn is-phone"
        data-track="phone_click"
        aria-label={`Gọi Every Inn ${HOTLINE}`}
      >
        <PhoneIcon size={16} />
        <span className="ei-fc-phone-full">{HOTLINE}</span>
        <span className="ei-fc-phone-short">Gọi</span>
      </a>
    </nav>
  );
}
