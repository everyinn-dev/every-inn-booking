/** PTN-L: shared plumbing for the partner request routes (/api/guest/sessions/[token]/{submit,cancel}-request, request). */
import { BffError, TOKEN_RE } from "./bff";

const IDEMPOTENCY = /^[A-Za-z0-9._:-]{8,128}$/;

export async function sessionToken(ctx: { params: Promise<{ token: string }> }): Promise<string> {
  const { token } = await ctx.params;
  if (!TOKEN_RE.test(token)) throw new BffError(404, "SESSION_NOT_FOUND", "Phiên đặt phòng không tồn tại.");
  return token;
}

/** The browser's Idempotency-Key (one per click, reused on retry) → forwarded to agent-core. */
export function idempotencyKey(req: Request): Record<string, string> {
  const k = req.headers.get("idempotency-key");
  if (!k || !IDEMPOTENCY.test(k)) throw new BffError(400, "IDEMPOTENCY_KEY_REQUIRED", "Yêu cầu không hợp lệ, bạn tải lại trang rồi thử lại nhé.");
  return { "idempotency-key": k };
}
