import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Header from "@/components/Header";
import PartnerOrders from "@/components/booking/PartnerOrders";
import { partnerBookingEnabled } from "@/lib/server/bff";
import { pagePartner } from "@/lib/server/partnerPage";
import { ORDER_ID_RE, orderHref } from "@/lib/booking/partnerOrders";

export const dynamic = "force-dynamic";
// PTN-O partner order list: private, never indexed
export const metadata: Metadata = { title: "Đơn của tôi | Every Inn", robots: { index: false, follow: false, nocache: true }, referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await partnerBookingEnabled())) notFound();
  const sp = await searchParams;
  const id = typeof sp.id === "string" && ORDER_ID_RE.test(sp.id) ? sp.id : null;
  const pp = await pagePartner();
  if (!pp.partner) redirect(`/doi-tac?next=${encodeURIComponent(orderHref(id))}`);
  return (
    <>
      <Header showSelfBooking={false} />
      <PartnerOrders name={pp.partner.name} incomeUrl={pp.incomeUrl} initialId={id} />
    </>
  );
}
