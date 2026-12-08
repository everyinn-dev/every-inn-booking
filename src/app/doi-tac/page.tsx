import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Header from "@/components/Header";
import PartnerLogin from "@/components/booking/PartnerLogin";
import { partnerBookingEnabled } from "@/lib/server/bff";
import { pagePartner, queryString } from "@/lib/server/partnerPage";
import { safeNext } from "@/lib/booking/partnerOrders";

export const dynamic = "force-dynamic";
// PTN-L hidden partner entry: not linked from the home page, never indexed
export const metadata: Metadata = { title: "Đối tác | Every Inn", robots: { index: false, follow: false, nocache: true }, referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await partnerBookingEnabled())) notFound();
  const { next: rawNext, ...rest } = await searchParams;
  // PTN-O: ?next=/doi-tac/don… (same-origin, allow-listed paths only); otherwise on to /dat-phong with the search kept
  const next = safeNext(typeof rawNext === "string" ? rawNext : undefined, `/dat-phong${queryString(rest)}`);
  const pp = await pagePartner();
  if (pp.partner) redirect(next);
  return (
    <>
      <Header showSelfBooking={false} />
      <PartnerLogin next={next} />
    </>
  );
}
