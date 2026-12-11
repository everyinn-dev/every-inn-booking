import { notFound, redirect } from "next/navigation";
import Header from "@/components/Header";
import PartnerBar from "@/components/partner/PartnerBar";
import PartnerOrders from "@/components/partner/PartnerOrders";
import PartnerUnavailable from "@/components/partner/PartnerUnavailable";
import { partnerBookingEnabled } from "@/lib/server/bff";
import { loginRedirect, pagePartner } from "@/lib/server/channels/partnerPage";

export const dynamic = "force-dynamic";

/** PTN-P /partner/don — "Đơn của tôi" (opened in a new tab from the partner bar). */
export default async function Page() {
  if (!(await partnerBookingEnabled())) notFound();
  const pp = await pagePartner();
  if (pp.state === "down") return <PartnerUnavailable />;
  if (pp.state !== "ok") redirect(loginRedirect("/partner/don", pp.state));
  return (
    <>
      <Header showSelfBooking={false} partner="in" />
      <PartnerBar name={pp.partner.name} sessionExpiresAt={pp.partner.sessionExpiresAt} incomeUrl={pp.incomeUrl} ordersLink={false} />
      <PartnerOrders />
    </>
  );
}
