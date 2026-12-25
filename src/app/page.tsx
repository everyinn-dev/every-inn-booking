import Header from '../components/Header';
import Hero from '../components/Hero';
import Rooms, { SharedValueStrip } from '../components/Rooms';
import Pricing from '../components/Pricing';
import PromoShowcase from '../components/PromoShowcase';
import LoyaltyLookup from '../components/LoyaltyLookup';
import GoogleReviews from '../components/GoogleReviews';
import Location from '../components/Location';
import Footer from '../components/Footer';
import HomeBooking from '../components/booking/HomeBooking';
import GoogleTag from '../components/GoogleTag';
import Branch2Schema from '../components/Branch2Schema';
import FaqSection from '../components/FaqSection';
import FloatingContact from '../components/FloatingContact';
import RoomClassNavBar from '../components/RoomClassNavBar';
import { branch2Enabled, loyaltyEnabled, roomPricingEnabled, webBookingEnabled } from '../lib/server/bff';
import { findRoomPrice, loadRoomPricing } from '../lib/server/roomPricing';
import { ROOMS } from '../data/rooms';
import { PREMIER_ROOMS } from '../data/premierRooms';

export const dynamic = "force-dynamic";

export default async function Home() {
  const [bookingOn, loyaltyOn, branch2On, roomPricingOn] = await Promise.all([webBookingEnabled(), loyaltyEnabled(), branch2Enabled(), roomPricingEnabled()]);
  // RP-4: room cards show each room's own "Từ …" from Booking Core; the price table below is not rendered
  const pricingCtx = roomPricingOn ? await loadRoomPricing() : null;
  const fromPrices: Record<string, number> = {};
  const originalPrices: Record<string, number> = {};
  // PC-3: the "-15%" sticker of each card comes from Core's public promotions (none when Core is unreachable)
  const badges: Record<string, string> = {};
  for (const r of [...ROOMS, ...(branch2On ? PREMIER_ROOMS : [])]) {
    const info = findRoomPrice(pricingCtx, r);
    if (info?.from) fromPrices[r.id] = info.from;
    if (info?.fromOriginal) originalPrices[r.id] = info.fromOriginal;
    if (info?.badge) badges[r.id] = info.badge;
  }
  const campaigns = pricingCtx?.campaigns ?? [];
  return (
    <>
      <GoogleTag />
      {branch2On && <Branch2Schema />}
      <Header showSelfBooking={bookingOn} pricesLink={!roomPricingOn} />
      <Hero pricesLink={!roomPricingOn} />
      {/* LSB-4: omitted completely when WEB_BOOKING_ENABLED=false so prod guests see no self-booking UI */}
      {bookingOn && <HomeBooking />}
      {/* Season promo cards: inside the price table when it is shown, else in their own strip above the rooms */}
      {roomPricingOn && <PromoShowcase section campaigns={campaigns} webBooking={bookingOn} />}
      {/* MP-4: Premier / Cầm Bá Thước only when BRANCH2_ENABLED=true */}
      <Rooms showPremier={branch2On} prices={roomPricingOn ? fromPrices : undefined} originalPrices={roomPricingOn ? originalPrices : undefined} badges={badges} />
      {/* Loyalty lookup (hạng thành viên & tem): shown only when LOYALTY_ENABLED=true (dev).
          Omitted completely when false (prod) — set LOYALTY_ENABLED="true" in wrangler.jsonc to bring it back. */}
      {loyaltyOn && <LoyaltyLookup comingSoon={false} />}
      <GoogleReviews />
      <Location showBranch2={branch2On} />
      {/* RP-4: with ROOM_PRICING_ENABLED each room page shows its own price; the table stays for prod (flag off) */}
      {!roomPricingOn && <Pricing showPremier={branch2On} campaigns={campaigns} />}
      <FaqSection />
      <SharedValueStrip />
      <Footer showSelfBooking={bookingOn} showBranch2={branch2On} />
      <RoomClassNavBar showPremier={branch2On} />
      <FloatingContact />
    </>
  );
}
