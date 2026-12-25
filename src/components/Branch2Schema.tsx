import React from "react";
import { REVIEWS_BY_BRANCH } from "@/data/reviews";
import { PREMIER_ROOMS } from "@/data/premierRooms";
import { getSiteOriginSync } from "@/lib/server/siteOrigin";
import { DEFAULT_LOCALE, isDayStayOnlyLocale } from "@/i18n/locales";
import { localePremierPath } from "@/i18n/urls";

/**
 * MKT-4 — Branch 2 (`prop-02`, Every Inn Cầm Bá Thước — Premier Studios) LodgingBusiness JSON-LD.
 * Mounted ONLY when `BRANCH2_ENABLED` is true so `HotelSchema.tsx` in `<head>` never leaks Branch 2 when flag is off.
 */
export default function Branch2Schema({ locale = DEFAULT_LOCALE }: { locale?: string }) {
  const origin = getSiteOriginSync();
  const cbtReviews = REVIEWS_BY_BRANCH["prop-02"];
  const dayOnly = isDayStayOnlyLocale(locale);

  const schema = {
    "@context": "https://schema.org",
    "@type": ["Hotel", "LodgingBusiness"],
    "@id": `${origin}/#branch-cbt`,
    name: "Every Inn Cầm Bá Thước - Serviced Studios & Co-Living",
    parentOrganization: {
      "@id": `${origin}/#hotel`,
    },
    description: dayOnly
      ? "Spacious 35–40 m² private-kitchen serviced studios with 100-inch Full HD projectors and dedicated in-room Wi-Fi in Phan Xich Long, Ho Chi Minh City (5 mins to District 1, ~15 mins to SGN Airport)."
      : "Hệ thống Studio 35–40 m² có bếp riêng, máy chiếu 100 inch Full HD và Wi-Fi riêng từng phòng tại 34 Cầm Bá Thước, khu Phan Xích Long, sát Quận 1 (5 phút), đi sân bay ~15 phút.",
    url: dayOnly ? `${origin}/${locale}#class-premier` : `${origin}/#class-premier`,
    telephone: "+84985845514",
    email: "hi.everyinn@gmail.com",
    priceRange: dayOnly ? "889,000₫ - 979,000₫" : "409.000₫ - 979.000₫",
    currenciesAccepted: "VND",
    checkinTime: "15:00",
    checkoutTime: "12:00",
    address: {
      "@type": "PostalAddress",
      streetAddress: "34 Cầm Bá Thước",
      addressLocality: "Phường Cầu Kiệu",
      addressRegion: "Thành phố Hồ Chí Minh",
      postalCode: "700000",
      addressCountry: "VN",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 10.8019899,
      longitude: 106.6801328,
    },
    ...(cbtReviews?.source.rating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: cbtReviews.source.rating,
            reviewCount: cbtReviews.source.count,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
    hasMap: "https://maps.app.goo.gl/9tfvsXeN24cdWY9v9",
    containsPlace: PREMIER_ROOMS.map((studio) => ({
      "@type": "HotelRoom",
      "@id": `${origin}${localePremierPath(studio.slug, locale)}#room`,
      name: studio.name,
      floorSize: {
        "@type": "QuantitativeValue",
        value: studio.area,
        unitCode: "MTK",
      },
      occupancy: {
        "@type": "QuantitativeValue",
        maxValue: 2,
      },
      offers: {
        "@type": "Offer",
        name: dayOnly ? `Daily Stay (15:00 - 12:00) - ${studio.name}` : `Phòng Ngày (15:00 - 12:00) - ${studio.name}`,
        price: studio.slug === "s02" || studio.slug === "s03" ? "889000" : "979000",
        priceCurrency: "VND",
        availability: "https://schema.org/InStock",
        url: `${origin}${localePremierPath(studio.slug, locale)}`,
      },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
