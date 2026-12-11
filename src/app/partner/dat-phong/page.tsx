import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import Header from "@/components/Header";
import SearchPage from "@/components/booking/SearchPage";
import PartnerBar from "@/components/partner/PartnerBar";
import PartnerUnavailable from "@/components/partner/PartnerUnavailable";
import { partnerBookingEnabled } from "@/lib/server/bff";
import { loginRedirect, pagePartner, queryString } from "@/lib/server/channels/partnerPage";

export const dynamic = "force-dynamic";

/** PTN-P /partner/dat-phong — the guest search UI on the partner channel (commission, split stay, hold at once). */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await partnerBookingEnabled())) notFound();
  const pp = await pagePartner();
  if (pp.state === "down") return <PartnerUnavailable />;
  if (pp.state !== "ok") redirect(loginRedirect(`/partner/dat-phong${queryString(await searchParams)}`, pp.state));
  return (
    <>
      <Header showSelfBooking={false} partner="in" />
      <PartnerBar name={pp.partner.name} sessionExpiresAt={pp.partner.sessionExpiresAt} incomeUrl={pp.incomeUrl} />
      <Suspense fallback={<main className="bk-page" />}>
        <SearchPage channel="partner" />
      </Suspense>
    </>
  );
}
