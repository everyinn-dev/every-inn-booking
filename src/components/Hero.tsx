import React from 'react';
import Link from 'next/link';
import Image from 'next/image';

/** RP-4: pricesLink=false when the home price table is not rendered (prices live on each room page). */
export default function Hero({ pricesLink = true }: { pricesLink?: boolean }) {
  return (
    <section className="hero" aria-label="Every Inn – Hotels, Homes and Everything In">
      <img
        src="https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1920,h_1080,q_80,f_auto/v1785586463/36_iwxmar.jpg"
        srcSet="
          https://res.cloudinary.com/everyinn/image/upload/c_fill,w_720,h_1280,q_80,f_auto/v1785586463/36_iwxmar.jpg 720w,
          https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1200,h_800,q_80,f_auto/v1785586463/36_iwxmar.jpg 1200w,
          https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1920,h_1080,q_80,f_auto/v1785586463/36_iwxmar.jpg 1920w
        "
        sizes="(max-width: 640px) 720px, (max-width: 1024px) 1200px, 100vw"
        alt="Every Inn – Phòng Signature 102, Nguyễn Công Hoan"
        width="1920"
        height="1080"
        fetchPriority="high"
        decoding="sync"
        style={{ objectFit: 'cover', position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />
      <div className="hero-content">
        <p className="hero-tagline">Hotels · Homes · Everything In</p>
        <h1>
          EVERY INN
          <span className="sr-only"> – Khách sạn & căn hộ trung tâm Phan Xích Long, sát Quận 1, TP.HCM</span>
        </h1>
        <p className="hero-sub">Một nơi để vừa hòa mình vào nhịp sống Sài Gòn, vừa giữ cho mình một góc bình yên riêng.</p>
        <div className="hero-actions">
          {pricesLink ? (
            <>
              <Link href="#pricing" className="btn-primary">Xem bảng giá</Link>
              <Link href="#rooms" className="btn-outline-light">Khám phá phòng</Link>
            </>
          ) : (
            <>
              <Link href="#rooms" className="btn-primary">Xem phòng &amp; giá</Link>
              <Link href="#location" className="btn-outline-light">Xem vị trí</Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
