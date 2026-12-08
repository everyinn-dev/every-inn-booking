import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Header from "@/components/Header";
import CheckoutPage from "@/components/booking/CheckoutPage";
import PartnerBar from "@/components/booking/PartnerBar";
import { bffEnv, TOKEN_RE } from "@/lib/server/bff";
import { partnerActorHeaders, type Partner } from "@/lib/server/partnerAuth";
import { pagePartner } from "@/lib/server/partnerPage";
import type { SessionView } from "@/shared/booking-kit/types";

export const dynamic = "force-dynamic";
// the token is a capability: never index, never leak through Referer
export const metadata: Metadata = { title: "Giữ phòng | Every Inn", robots: { index: false, follow: false }, referrer: "no-referrer" };

async function initialSession(token: string, partner: Partner | null): Promise<SessionView | null> {
  if (!TOKEN_RE.test(token)) return null;
  const env = await bffEnv();
  if (!env.AGENT_CORE) return null;
  try {
    // PTN-L: agent-core isolates partner sessions by the partner identity
    const res = await env.AGENT_CORE.fetch(
      new Request(`https://agent-core.internal/internal/v1/web/sessions/${token}`, { headers: { "x-ei-caller": "landing-bff", accept: "application/json", ...(partner ? partnerActorHeaders(partner) : {}) } }),
    );
    if (!res.ok) return null;
    return ((await res.json()) as { session: SessionView }).session;
  } catch {
    return null;
  }
}

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const pp = await pagePartner();
  if (pp.access === "off") notFound();
  if (pp.access === "login") redirect("/doi-tac");
  const initial = await initialSession(token, pp.partner);
  return (
    <>
      <Header showSelfBooking={true} />
      {pp.partner ? <PartnerBar name={pp.partner.name} requestsUrl={pp.requestsUrl} /> : null}
      <CheckoutPage token={token} initial={initial} requestsUrl={pp.partner ? pp.requestsUrl : null} />
    </>
  );
}
