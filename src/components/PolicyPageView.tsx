import React from "react";
import Link from "next/link";
import Header from "./Header";
import Footer from "./Footer";
import GoogleTag from "./GoogleTag";
import FloatingContact from "./FloatingContact";
import RoomClassNavBar from "./RoomClassNavBar";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getDictionary } from "@/i18n/dictionaries";
import { localeHomePath } from "@/i18n/urls";

/**
 * MKT-4 — Shared stay policy, booking terms & privacy view for `/chinh-sach` (VI) and `/[locale]/policy` (EN, etc.).
 * Meets Google Ads destination transparency & ad policy requirements.
 */
export default function PolicyPageView({
  locale = DEFAULT_LOCALE,
  bookingOn = false,
  roomPricingOn = true,
  branch2On = true,
}: {
  locale?: string;
  bookingOn?: boolean;
  roomPricingOn?: boolean;
  branch2On?: boolean;
}) {
  const dict = getDictionary(locale);
  const homeHref = localeHomePath(locale);

  return (
    <>
      <GoogleTag />
      <Header showSelfBooking={bookingOn} pricesLink={!roomPricingOn} locale={locale} />
      <main className="ei-policy-page">
        <div className="container ei-policy-wrap">
          <Link href={homeHref} className="ei-policy-back">
            {dict.policy.backHome}
          </Link>
          <header className="ei-policy-head">
            <h1>{dict.policy.heading}</h1>
            <p>{dict.policy.subheading}</p>
          </header>

          <div className="ei-policy-sections">
            {dict.policy.sections.map((sec) => (
              <section key={sec.title} className="ei-policy-card">
                <h2>{sec.title}</h2>
                <ul>
                  {sec.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </main>
      <Footer showSelfBooking={bookingOn} showBranch2={branch2On} locale={locale} />
      <RoomClassNavBar
        showPremier={branch2On}
        activeClass="signature"
        homePath={homeHref}
        label={dict.nav.mobileClassBarLabel}
        ariaLabel={dict.nav.mobileClassBarAria}
      />
      <FloatingContact locale={locale} />
    </>
  );
}
