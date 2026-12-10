import { agent } from "@/lib/server/bff";
import { partnerOk, partnerRoute } from "@/lib/server/channels/partner";

export const dynamic = "force-dynamic";

/** PTN-P GET /api/partner/pulse?v= — availability long-poll (≤ 25 s), same as guests. */
export async function GET(req: Request) {
  return partnerRoute(req, {}, async (ctx) => {
    const v = Math.max(0, Number(new URL(req.url).searchParams.get("v") ?? "0") || 0);
    const r = await agent<{ version: number; changed: boolean }>(ctx.env, req, "GET", `/internal/v1/web/pulse?v=${v}&timeout=25000`, undefined, { timeoutMs: 30_000 });
    return partnerOk(ctx, r.data);
  });
}
