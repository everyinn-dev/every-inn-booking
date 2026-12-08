"use client";
/** PTN-L /doi-tac — partner login (phone + password), then on to `next` (PTN-O: a safe same-origin path) or /dat-phong. */
import { useState } from "react";
import { api } from "@/lib/booking/client";
import { safeNext } from "@/lib/booking/partnerOrders";

export default function PartnerLogin({ next }: { next: string }) {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || !password) {
      setError("Nhập số điện thoại và mật khẩu.");
      return;
    }
    setBusy(true);
    setError(null);
    const r = await api<{ partner: { name: string } }>("POST", "/api/doi-tac/login", { phone: phone.trim(), password });
    if (r.ok) {
      window.location.href = safeNext(next);
      return;
    }
    setBusy(false);
    setError(r.error?.message ?? "Chưa đăng nhập được, bạn thử lại nhé.");
  };

  return (
    <main className="bk-page">
      <div className="bk-wrap" style={{ maxWidth: 440 }}>
        <form className="bk-card" onSubmit={submit} noValidate style={{ marginTop: 24 }}>
          <h1 className="bk-title" style={{ marginTop: 0 }}>
            Đăng nhập đối tác
          </h1>
          <p className="bk-sub">Đặt phòng cho khách của bạn với giá web và nhận hoa hồng.</p>
          <label className="bk-field">
            <span className="bk-field-label">Số điện thoại</span>
            <input className="bk-input" type="tel" inputMode="tel" autoComplete="username" autoFocus value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0906 123 456" disabled={busy} />
          </label>
          <label className="bk-field">
            <span className="bk-field-label">Mật khẩu</span>
            <div className="bk-row">
              <input className="bk-input" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} aria-invalid={!!error} />
              <button type="button" className="bk-btn bk-btn-outline" onClick={() => setShow((v) => !v)} aria-pressed={show}>
                {show ? "Ẩn" : "Hiện"}
              </button>
            </div>
          </label>
          {error ? <p className="bk-error-text" role="alert">{error}</p> : null}
          <button type="submit" className="bk-btn bk-btn-primary bk-btn-block" style={{ marginTop: 16 }} disabled={busy}>
            {busy ? "Đang đăng nhập…" : "Đăng nhập"}
          </button>
          <p className="bk-help" style={{ textAlign: "center" }}>
            Quên mật khẩu? Liên hệ Every Inn để được cấp lại.
          </p>
        </form>
      </div>
    </main>
  );
}
