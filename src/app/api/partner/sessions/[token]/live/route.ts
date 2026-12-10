import { agent } from "@/lib/server/bff";
import { partnerOk, partnerRoute, sessionTokenOf } from "@/lib/server/channels/partner";

export const dynamic = "force-dynamic";

/** PTN-P GET ?v= — long-poll (≤ 25 s): 200 when the session changed (payment, ✅ / ❌ on Telegram), 304 otherwise. */
export async function GET(req: Request, c: { params: Promise<{ token: string }> }) {
  return partnerRoute(req, {}, async (ctx) => {
    const token = await sessionTokenOf(c);
    const v = Math.max(0, Number(new URL(req.url).searchParams.get("v") ?? "0") || 0);
    const r = await agent(ctx.env, req, "GET", `/internal/v1/web/sessions/${token}/live?v=${v}&timeout=25000`, undefined, { timeoutMs: 30_000, actor: ctx.actor });
    if (r.status === 304) return new Response(null, { status: 304, headers: { "Cache-Control": "private, no-store" } });
    return partnerOk(ctx, r.data);
  });
}
