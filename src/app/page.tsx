import Header from '../components/Header';
import Hero from '../components/Hero';
import Rooms from '../components/Rooms';
import Pricing from '../components/Pricing';
import LoyaltyLookup from '../components/LoyaltyLookup';
import GoogleReviews from '../components/GoogleReviews';
import Location from '../components/Location';
import Footer from '../components/Footer';
import HomeBooking from '../components/booking/HomeBooking';
import { branch2Enabled, loyaltyEnabled, webBookingEnabled } from '../lib/server/bff';

export const dynamic = "force-dynamic";

export default async function Home() {
  const [bookingOn, loyaltyOn, branch2On] = await Promise.all([webBookingEnabled(), loyaltyEnabled(), branch2Enabled()]);
  return (
    <>
      <Header showSelfBooking={bookingOn} />
      <Hero />
      {/* LSB-4: omitted completely when WEB_BOOKING_ENABLED=false so prod guests see no self-booking UI */}
      {bookingOn && <HomeBooking />}
      {/* MP-4: Premier / Cầm Bá Thước only when BRANCH2_ENABLED=true (prod false until go-live) */}
      <Rooms showPremier={branch2On} />
      {/* Loyalty lookup (hạng thành viên & tem): shown only when LOYALTY_ENABLED=true (dev).
          Omitted completely when false (prod) — set LOYALTY_ENABLED="true" in wrangler.jsonc to bring it back. */}
      {loyaltyOn && <LoyaltyLookup comingSoon={false} />}
      <GoogleReviews />
      <Location />
      <Pricing showPremier={branch2On} />
      <Footer showSelfBooking={bookingOn} showBranch2={branch2On} />
    </>
  );
}
