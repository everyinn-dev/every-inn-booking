import React from "react";
import { HOTLINE, HOTLINE_TEL, IG_URL, MESSENGER_URL, WHATSAPP_URL, ZALO_URL } from "@/data/contact";
import { IgIcon, MessengerIcon, PhoneIcon, WhatsAppIcon, ZaloIcon } from "./Icons";
import ScrollToTop from "./ScrollToTop";

/**
 * MKT-1b — Right-edge fixed vertical circular contact rail (stacked bottom → up).
 * - Default Vietnamese (`locale === 'vi'`): 3 circular buttons bottom → up: Zalo, Call, Messenger.
 * - All other locales (`locale !== 'vi'`, e.g. `en`, `ko`, `ja`): 3 circular buttons bottom → up: WhatsApp, Call, Instagram.
 * Integrates ScrollToTop cleanly at the top of the rail so right-edge buttons never collide.
 */
export default function FloatingContact({ locale = "vi" }: { locale?: string }) {
  const isVi = locale === "vi";

  return (
    <nav
      className="ei-float-contact"
      data-locale={locale}
      aria-label={isVi ? "Liên hệ nhanh Every Inn" : "Quick contact Every Inn"}
    >
      {isVi ? (
        <>
          <a
            href={ZALO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ei-fc-circle is-zalo"
            data-track="zalo_click"
            data-tooltip="Zalo"
            aria-label="Nhắn Zalo Every Inn"
          >
            <ZaloIcon size={20} />
          </a>
          <a
            href={HOTLINE_TEL}
            className="ei-fc-circle is-phone"
            data-track="phone_click"
            data-tooltip={`Gọi ${HOTLINE}`}
            aria-label={`Gọi Every Inn ${HOTLINE}`}
          >
            <PhoneIcon size={18} />
          </a>
          <a
            href={MESSENGER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ei-fc-circle is-messenger"
            data-track="messenger_click"
            data-tooltip="Messenger"
            aria-label="Nhắn Messenger Every Inn"
          >
            <MessengerIcon size={20} />
          </a>
        </>
      ) : (
        <>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ei-fc-circle is-whatsapp"
            data-track="whatsapp_click"
            data-tooltip="WhatsApp"
            aria-label="Chat on WhatsApp with Every Inn"
          >
            <WhatsAppIcon size={21} />
          </a>
          <a
            href={HOTLINE_TEL}
            className="ei-fc-circle is-phone"
            data-track="phone_click"
            data-tooltip={`Call ${HOTLINE}`}
            aria-label={`Call Every Inn ${HOTLINE}`}
          >
            <PhoneIcon size={18} />
          </a>
          <a
            href={IG_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ei-fc-circle is-ig"
            data-track="instagram_click"
            data-tooltip="Instagram"
            aria-label="Message Every Inn on Instagram"
          >
            <IgIcon />
          </a>
        </>
      )}
      <ScrollToTop inline label={isVi ? "Lên đầu trang" : "Back to top"} />
    </nav>
  );
}
