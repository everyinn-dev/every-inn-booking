import { notFound, redirect } from "next/navigation";
import Header from "@/components/Header";
import PartnerLogin from "@/components/partner/PartnerLogin";
import { partnerBookingEnabled } from "@/lib/server/bff";
import { safePartnerNext } from "@/lib/server/channels/partner";
import { pagePartner } from "@/lib/server/channels/partnerPage";

export const dynamic = "force-dynamic";

/** PTN-P /partner — partner login (phone + password). Already logged in → /partner/dat-phong (or a safe `next`). */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await partnerBookingEnabled())) notFound();
  const sp = await searchParams;
  const next = safePartnerNext(typeof sp.next === "string" ? sp.next : undefined);
  const pp = await pagePartner();
  if (pp.state === "ok") redirect(next);
  return (
    <>
      <Header showSelfBooking={false} partner="login" />
      <PartnerLogin next={next} expired={sp.expired === "1" || pp.state === "expired"} busy={pp.state === "down"} />
    </>
  );
}
