import { notFound, redirect } from "next/navigation";
import Header from "@/components/Header";
import PartnerCheckoutPage from "@/components/booking/PartnerCheckoutPage";
import PartnerBar from "@/components/partner/PartnerBar";
import PartnerUnavailable from "@/components/partner/PartnerUnavailable";
import { bffEnv, partnerBookingEnabled, TOKEN_RE } from "@/lib/server/bff";
import { actorHeaders } from "@/lib/server/channels/partner";
import { loginRedirect, pagePartner } from "@/lib/server/channels/partnerPage";
import { parseSeenPrice } from "@/lib/booking/partnerView";
import type { SessionView } from "@/shared/booking-kit/types";

export const dynamic = "force-dynamic";

/** First paint of the partner's own session (agent-core answers 404 for anyone else's token → "Không tìm thấy đơn"). */
async function initialSession(token: string, actor: Record<string, string>): Promise<SessionView | null> {
  if (!TOKEN_RE.test(token)) return null;
  const env = await bffEnv();
  if (!env.AGENT_CORE) return null;
  try {
    const res = await env.AGENT_CORE.fetch(new Request(`https://agent-core.internal/internal/v1/web/sessions/${token}`, { headers: { "x-ei-caller": "landing-bff", accept: "application/json", ...actor } }));
    if (!res.ok) return null;
    return ((await res.json()) as { session: SessionView }).session;
  } catch {
    return null;
  }
}

/** PTN-P /partner/dat-phong/<token> — guest info → bill → pay / request a price → confirmed + check-in link. */
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await partnerBookingEnabled())) notFound();
  const { token } = await params;
  const pp = await pagePartner();
  if (pp.state === "down") return <PartnerUnavailable />;
  if (pp.state !== "ok") redirect(loginRedirect(TOKEN_RE.test(token) ? `/partner/dat-phong/${token}` : "/partner/dat-phong", pp.state));
  const initial = await initialSession(token, actorHeaders(pp.partner, pp.assertion));
  // `?gia=` = the total the partner saw on the search page when pressing "Giữ phòng" (PartnerCheckoutPage compares)
  const seenPrice = parseSeenPrice((await searchParams).gia);
  return (
    <>
      <Header showSelfBooking={false} partner="in" />
      <PartnerBar name={pp.partner.name} sessionExpiresAt={pp.partner.sessionExpiresAt} incomeUrl={pp.incomeUrl} />
      <PartnerCheckoutPage token={token} initial={initial} seenPrice={seenPrice} />
    </>
  );
}
