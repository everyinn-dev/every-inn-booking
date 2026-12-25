import React from 'react';
import { GOOGLE_REVIEWS_SOURCE } from '../data/reviews';
import { getSiteOriginSync } from '../lib/server/siteOrigin';

export default function HotelSchema() {
  const origin = getSiteOriginSync();
  const schema = {
    '@context': 'https://schema.org',
    '@type': ['Hotel', 'LodgingBusiness'],
    '@id': `${origin}/#hotel`,
    name: 'Every Inn - Apartments & Hotel',
    alternateName: [
      'Every Inn',
      'Every Inn Saigon',
      'Every Inn Phú Nhuận',
      'Every Inn Nguyễn Công Hoan',
      'Every Inn Cầu Kiệu'
    ],
    description:
      'Every Inn – khách sạn và căn hộ trung tâm, ngay khu Phan Xích Long, 5 phút tới Nhà thờ & Chợ Tân Định (Quận 1), ~10 phút tới ga Metro Ba Son, đi sân bay Tân Sơn Nhất ~15 phút. Tự nhận phòng 24/7 có quản gia hỗ trợ, giặt sấy & gửi xe máy miễn phí.',
    url: `${origin}/`,
    logo: 'https://res.cloudinary.com/everyinn/image/upload/v1788681602/My%20Brand/LOGO_1_wbjveg.png',
    image: [
      'https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1200,h_630,q_80,f_auto/v1785586726/20_sc3x5z.jpg',
      'https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1920,h_1080,q_80,f_auto/v1785586463/36_iwxmar.jpg',
      'https://res.cloudinary.com/everyinn/image/upload/v1785587031/102_wxxqae.jpg',
      'https://res.cloudinary.com/everyinn/image/upload/v1785587029/101_t0zzks.jpg',
      'https://res.cloudinary.com/everyinn/image/upload/v1785587029/201_mwm5gt.jpg',
      'https://res.cloudinary.com/everyinn/image/upload/v1785586468/new_tyggz1.jpg'
    ],
    telephone: '+84985845514',
    email: 'hi.everyinn@gmail.com',
    priceRange: '314.000₫ - 799.000₫',
    currenciesAccepted: 'VND',
    paymentAccepted: 'Tiền mặt, Chuyển khoản ngân hàng (Bank Transfer)',
    checkinTime: '15:00',
    checkoutTime: '12:00',
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
          'Sunday',
        ],
        opens: '00:00',
        closes: '23:59',
      },
    ],
    address: {
      '@type': 'PostalAddress',
      streetAddress: '69/24L1 Nguyễn Công Hoan',
      addressLocality: 'Phường Cầu Kiệu',
      addressRegion: 'Thành phố Hồ Chí Minh',
      postalCode: '700000',
      addressCountry: 'VN',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: 10.7998889,
      longitude: 106.6863418,
    },
    // Real Google Maps figures (see src/data/reviews.ts) — keep in sync, never invent.
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: GOOGLE_REVIEWS_SOURCE.rating,
      reviewCount: GOOGLE_REVIEWS_SOURCE.count,
      bestRating: 5,
      worstRating: 1,
    },
    hasMap: 'https://maps.app.goo.gl/pVwBsHvNMaGWDGZz8',
    sameAs: [
      'https://www.instagram.com/everyinn.home/',
      'https://maps.app.goo.gl/pVwBsHvNMaGWDGZz8',
    ],
    amenityFeature: [
      {
        '@type': 'LocationFeatureSpecification',
        name: 'Free Wi-Fi',
        value: true,
      },
      {
        '@type': 'LocationFeatureSpecification',
        name: 'Air Conditioning',
        value: true,
      },
      {
        '@type': 'LocationFeatureSpecification',
        name: '24-Hour Self Check-in / Smart Lock',
        value: true,
      },
      {
        '@type': 'LocationFeatureSpecification',
        name: 'Smart TV (YouTube & Netflix)',
        value: true,
      },
      {
        '@type': 'LocationFeatureSpecification',
        name: 'Mini Fridge',
        value: true,
      },
      {
        '@type': 'LocationFeatureSpecification',
        name: 'Hair Dryer & Electric Kettle',
        value: true,
      },
      {
        '@type': 'LocationFeatureSpecification',
        name: 'Private Bathroom & Fresh Towels',
        value: true,
      },
      {
        '@type': 'LocationFeatureSpecification',
        name: 'Close to Tan Son Nhat Airport (~15 mins)',
        value: true,
      },
    ],
    containsPlace: [
      {
        '@type': 'HotelRoom',
        name: 'Haven Class (Phòng 101, 201, 301)',
        description:
          'Căn hộ mini 16m², giường đôi Queen, tự nhận phòng 24/7 bằng mã khóa thông minh, gần sân bay Tân Sơn Nhất.',
        occupancy: {
          '@type': 'QuantitativeValue',
          value: 2,
          unitCode: 'C62',
        },
        floorSize: {
          '@type': 'QuantitativeValue',
          value: 16,
          unitCode: 'MTK',
        },
        bed: {
          '@type': 'BedDetails',
          numberOfBeds: 1,
          typeOfBed: 'Queen Bed',
        },
        offers: [
          {
            '@type': 'Offer',
            name: 'Combo 3 Giờ - Haven',
            price: '369000',
            priceCurrency: 'VND',
            availability: 'https://schema.org/InStock',
            validFrom: '2026-01-01',
            url: `${origin}/#rooms`,
          },
          {
            '@type': 'Offer',
            name: 'Qua Đêm (21:00 - 09:00) - Haven',
            price: '569000',
            priceCurrency: 'VND',
            availability: 'https://schema.org/InStock',
            validFrom: '2026-01-01',
            url: `${origin}/#rooms`,
          },
          {
            '@type': 'Offer',
            name: 'Phòng Ngày (15:00 - 12:00) - Haven',
            price: '669000',
            priceCurrency: 'VND',
            availability: 'https://schema.org/InStock',
            validFrom: '2026-01-01',
            url: `${origin}/#rooms`,
          },
        ],
      },
      {
        '@type': 'HotelRoom',
        name: 'Signature Class (Phòng 102, 202, 302)',
        description:
          'Căn hộ mini 24m², hai mặt cửa sổ thoáng sáng, giường đôi nệm cao cấp, tự nhận phòng 24/7.',
        occupancy: {
          '@type': 'QuantitativeValue',
          value: 2,
          unitCode: 'C62',
        },
        floorSize: {
          '@type': 'QuantitativeValue',
          value: 24,
          unitCode: 'MTK',
        },
        bed: {
          '@type': 'BedDetails',
          numberOfBeds: 1,
          typeOfBed: 'Queen Bed',
        },
        offers: [
          {
            '@type': 'Offer',
            name: 'Combo 3 Giờ - Signature',
            price: '389000',
            priceCurrency: 'VND',
            availability: 'https://schema.org/InStock',
            validFrom: '2026-01-01',
            url: `${origin}/#rooms`,
          },
          {
            '@type': 'Offer',
            name: 'Qua Đêm (21:00 - 09:00) - Signature',
            price: '649000',
            priceCurrency: 'VND',
            availability: 'https://schema.org/InStock',
            validFrom: '2026-01-01',
            url: `${origin}/#rooms`,
          },
          {
            '@type': 'Offer',
            name: 'Phòng Ngày (15:00 - 12:00) - Signature',
            price: '799000',
            priceCurrency: 'VND',
            availability: 'https://schema.org/InStock',
            validFrom: '2026-01-01',
            url: `${origin}/#rooms`,
          },
        ],
      },
    ],
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'Every Inn có hỗ trợ nhận phòng tự động 24/7 (Self Check-in) không?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Có. Every Inn áp dụng quy trình tự nhận phòng 24/7 bằng mã số khóa thông minh (smart lock) và luôn có quản gia hỗ trợ. Giờ tiêu chuẩn Phòng Ngày là nhận phòng 15:00 – trả phòng 12:00 hôm sau.',
        },
      },
      {
        '@type': 'Question',
        name: 'Every Inn cách sân bay Tân Sơn Nhất (SGN), Tân Định (Quận 1) và ga Metro Ba Son bao xa?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Từ Every Inn chỉ mất 5 phút tới Nhà thờ & Chợ Tân Định (Quận 1), khoảng 10 phút tới ga Metro Ba Son và khoảng 15 phút ra sân bay Tân Sơn Nhất (SGN), ngay khu phố ẩm thực Phan Xích Long.',
        },
      },
      {
        '@type': 'Question',
        name: 'Các gói thuê phòng và tiện ích trọn gói tuần/tháng tại Every Inn gồm những gì?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Every Inn có gói linh hoạt theo giờ (Combo 3 Giờ, giá ưu đãi từ 314.000₫), Qua Đêm, Theo Ngày và gói thuê tuần/tháng trọn gói (bao điện nước, Wi-Fi tốc độ cao, giặt sấy tự phục vụ miễn phí có sẵn nước giặt xả, gửi xe máy miễn phí trong sảnh và dọn phòng hằng tuần). Đặt nhiều đêm giảm thêm 10–15%, ưu đãi doanh nghiệp từ 20% (nhắn Zalo/WhatsApp 0985 845 514).',
        },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
    </>
  );
}
