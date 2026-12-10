import { partnerOk, partnerRoute } from "@/lib/server/channels/partner";

export const dynamic = "force-dynamic";

/** PTN-P GET /api/partner/me — who is logged in (name, session end) + the Admin "Thu nhập" link. 401 = log in again. */
export async function GET(req: Request) {
  return partnerRoute(req, {}, async (ctx) => {
    const base = (ctx.env.ADMIN_PUBLIC_URL ?? process.env?.ADMIN_PUBLIC_URL ?? "").replace(/\/$/, "");
    return partnerOk(ctx, { partner: { name: ctx.partner.name, sessionExpiresAt: ctx.partner.sessionExpiresAt }, incomeUrl: base ? `${base}/partner/income` : null });
  });
}
