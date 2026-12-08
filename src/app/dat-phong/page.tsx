import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SearchPage from "@/components/booking/SearchPage";
import PartnerBar from "@/components/booking/PartnerBar";
import { pagePartner, queryString } from "@/lib/server/partnerPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Đặt phòng | Every Inn – tự nhận phòng 24/7",
  description: "Xem phòng trống theo giờ, qua đêm hoặc theo ngày và giữ phòng 10 phút ngay trên web. Tự nhận phòng 24/7 tại Nguyễn Công Hoan.",
  alternates: { canonical: "/dat-phong" },
};

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // PTN-L gating: WEB_BOOKING_ENABLED (guests) / PARTNER_BOOKING_ENABLED (partners, after /doi-tac login)
  const pp = await pagePartner();
  if (pp.access === "off") notFound();
  if (pp.access === "login") redirect(`/doi-tac${queryString(await searchParams)}`);
  const partner = pp.partner ? { name: pp.partner.name } : null;
  return (
    <>
      <Header showSelfBooking={true} />
      {partner ? <PartnerBar name={partner.name} requestsUrl={pp.requestsUrl} /> : null}
      <Suspense fallback={<main className="bk-page" />}>
        <SearchPage partner={partner} />
      </Suspense>
      <Footer showSelfBooking={true} />
    </>
  );
}
