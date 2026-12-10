import { agent, readJson } from "@/lib/server/bff";
import { partnerOk, partnerRoute, sessionTokenOf } from "@/lib/server/channels/partner";

export const dynamic = "force-dynamic";

/** PTN-P POST — "Tôi đã chuyển khoản" (hold extended, the owner gets a ping card); 5/min per session. */
export async function POST(req: Request, c: { params: Promise<{ token: string }> }) {
  const token = (await c.params).token;
  return partnerRoute(req, { limiter: "PAID_RL", key: () => `paid:${token.slice(0, 16)}` }, async (ctx, r) => {
    await sessionTokenOf(c);
    const b = await readJson(r, 1024).catch(() => ({}) as Record<string, unknown>);
    const res = await agent(ctx.env, req, "POST", `/internal/v1/web/sessions/${token}/paid`, { ...(typeof b.note === "string" ? { note: b.note.slice(0, 200) } : {}) }, { actor: ctx.actor });
    return partnerOk(ctx, res.data);
  });
}
