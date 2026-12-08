"use client";

import { useEffect, useState } from "react";
import { vnd } from "@/shared/booking-kit/format";
import type { SearchRoom } from "@/shared/booking-kit/types";
import type { Addons } from "./RoomResultCard";

export interface HoldResult {
  ok: boolean;
  conflict?: HoldConflict;
  error?: string;
  /** PTN-L: PARTNER_AUTH_REQUIRED → the password step */
  code?: string;
}

export interface HoldConflict {
  existingRoomLabel: string;
  remainingSeconds: number;
}

interface PhoneHoldModalProps {
  open: boolean;
  room: SearchRoom | null;
  addons: Addons;
  staySubtitle: string;
  total: number;
  onClose: () => void;
  onConfirm: (phone: string, forceSwitch?: boolean, asGuest?: boolean) => Promise<HoldResult>;
  /** PTN-L: a logged-in partner holds straight away (no phone) */
  partner?: { name: string } | null;
  /** PTN-L: password step → /api/doi-tac/login */
  onPartnerLogin?: (phone: string, password: string) => Promise<{ ok: boolean; error?: string }>;
}

export default function PhoneHoldModal({
  open,
  room,
  addons,
  staySubtitle,
  total,
  onClose,
  onConfirm,
  partner = null,
  onPartnerLogin,
}: PhoneHoldModalProps) {
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<HoldConflict | null>(null);
  // PTN-L: "Số này cần xác nhận mật khẩu đối tác"
  const [askPassword, setAskPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  useEffect(() => {
    if (!open) {
      setError(null);
      setConflict(null);
      setAskPassword(false);
      setPassword("");
      return;
    }
    const saved = typeof window !== "undefined" ? localStorage.getItem("ei_guest_phone") : null;
    if (saved) setPhone(saved);
  }, [open]);

  // Handle ESC key to dismiss
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, submitting, onClose]);

  if (!open || !room) return null;

  const cleanPhone = phone.replace(/\D/g, "").replace(/^84/, "0");
  const phoneOk = /^0[35789]\d{8}$/.test(cleanPhone);

  const finish = (res: HoldResult, phoneUsed: string | null) => {
    if (res.ok) {
      if (phoneUsed) {
        try {
          localStorage.setItem("ei_guest_phone", phoneUsed);
        } catch {}
      }
      onClose();
    } else if (res.conflict) {
      setConflict(res.conflict);
    } else if (res.code === "PARTNER_AUTH_REQUIRED") {
      setAskPassword(true);
      setError(null);
    } else {
      setError(res.error ?? "Chưa giữ được phòng, bạn thử lại nhé.");
    }
  };

  // PTN-L: logged-in partner → straight hold (the hold phone is the partner's own, set by the server)
  const holdAsPartner = async (forceSwitch = false) => {
    setError(null);
    setSubmitting(true);
    const res = await onConfirm("", forceSwitch);
    setSubmitting(false);
    finish(res, null);
  };

  const loginAndHold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || !onPartnerLogin) return;
    setSubmitting(true);
    setError(null);
    const login = await onPartnerLogin(cleanPhone, password);
    if (!login.ok) {
      setSubmitting(false);
      setError(login.error ?? "Số điện thoại hoặc mật khẩu không đúng");
      return;
    }
    const res = await onConfirm(cleanPhone, false);
    setSubmitting(false);
    finish(res, null);
  };

  const continueAsGuest = async () => {
    setAskPassword(false);
    setPassword("");
    setError(null);
    setSubmitting(true);
    const res = await onConfirm(cleanPhone, false, true);
    setSubmitting(false);
    finish(res, cleanPhone);
  };

  const handleSubmit = async (e?: React.FormEvent, forceSwitch = false) => {
    if (e) e.preventDefault();
    if (partner) return holdAsPartner(forceSwitch);
    if (!phoneOk) {
      setError("Vui lòng nhập số điện thoại di động Việt Nam (vd: 0906 123 456).");
      return;
    }
    setError(null);
    setSubmitting(true);
    const res = await onConfirm(cleanPhone, forceSwitch);
    setSubmitting(false);
    finish(res, cleanPhone);
  };

  const remainingMinutes = conflict ? Math.max(1, Math.ceil(conflict.remainingSeconds / 60)) : 10;

  return (
    <>
      <div className="bk-scrim" onClick={() => !submitting && onClose()} />
      <div className="bk-sheet" role="dialog" aria-modal="true" aria-labelledby="bk-hold-title">
        <div className="bk-between" style={{ marginBottom: 8 }}>
          <div>
            <h3 id="bk-hold-title" style={{ margin: 0, fontSize: 18 }}>
              Giữ phòng {room.room.roomNumber}
            </h3>
            <p className="bk-sub" style={{ margin: "2px 0 0" }}>
              {staySubtitle}
              {addons.early ? ` · +${addons.early}h sớm` : ""}
              {addons.late ? ` · +${addons.late}h muộn` : ""}
            </p>
          </div>
          <div style={{ textAlign: "right" }}>
            <strong style={{ fontSize: 17 }}>{vnd(total)}</strong>
            <div className="bk-small bk-muted">Tạm tính</div>
          </div>
        </div>

        <hr className="bk-hr" />

        {conflict ? (
          <div style={{ marginTop: 12 }}>
            <div className="bk-banner bk-banner-warn" style={{ marginBottom: 14 }}>
              <div>
                <strong>Số điện thoại đang giữ phòng khác</strong>
                <p style={{ margin: "4px 0 0", fontSize: 13, lineHeight: 1.5 }}>
                  Bạn đang có 1 đơn giữ <b>{conflict.existingRoomLabel}</b> (còn khoảng {remainingMinutes} phút). Bạn có muốn huỷ phòng cũ để chuyển sang giữ phòng <b>{room.room.roomNumber}</b> này không?
                </p>
              </div>
            </div>
            <button
              type="button"
              className="bk-btn bk-btn-primary bk-btn-block"
              onClick={() => handleSubmit(undefined, true)}
              disabled={submitting}
            >
              {submitting ? "Đang đổi phòng…" : `Đổi sang phòng ${room.room.roomNumber}`}
            </button>
            <button
              type="button"
              className="bk-btn bk-btn-outline bk-btn-block"
              style={{ marginTop: 8 }}
              onClick={onClose}
              disabled={submitting}
            >
              Giữ nguyên phòng cũ
            </button>
          </div>
        ) : partner ? (
          <div style={{ marginTop: 12 }}>
            <p className="bk-help" style={{ marginTop: 0 }}>
              Giữ phòng cho khách của bạn (đối tác <b>{partner.name}</b>). Bước sau bạn nhập thông tin khách và gửi yêu cầu cho chủ nhà duyệt.
            </p>
            {error ? <p className="bk-error-text">{error}</p> : null}
            <button type="button" className="bk-btn bk-btn-primary bk-btn-block" style={{ marginTop: 12 }} onClick={() => holdAsPartner(false)} disabled={submitting}>
              {submitting ? "Đang giữ phòng…" : "Giữ phòng cho khách"}
            </button>
            <button type="button" className="bk-btn bk-btn-ghost bk-btn-block" style={{ marginTop: 4 }} onClick={onClose} disabled={submitting}>
              Để sau
            </button>
          </div>
        ) : askPassword ? (
          <form onSubmit={loginAndHold} style={{ marginTop: 12 }}>
            <div className="bk-banner bk-banner-info" style={{ marginBottom: 4 }}>
              Số này cần xác nhận mật khẩu đối tác.
            </div>
            <label className="bk-field">
              <span className="bk-field-label">Mật khẩu đối tác ({cleanPhone})</span>
              <div className="bk-row">
                <input
                  className="bk-input"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  autoFocus
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  disabled={submitting}
                  aria-invalid={!!error}
                />
                <button type="button" className="bk-btn bk-btn-outline" onClick={() => setShowPw((v) => !v)} aria-pressed={showPw}>
                  {showPw ? "Ẩn" : "Hiện"}
                </button>
              </div>
              {error ? <p className="bk-error-text">{error}</p> : null}
            </label>
            <button type="submit" className="bk-btn bk-btn-primary bk-btn-block" style={{ marginTop: 16 }} disabled={submitting || !password}>
              {submitting ? "Đang xác nhận…" : "Xác nhận & giữ phòng"}
            </button>
            <button type="button" className="bk-btn bk-btn-ghost bk-btn-block" style={{ marginTop: 4 }} onClick={continueAsGuest} disabled={submitting}>
              Không phải tôi — tiếp tục như khách
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => handleSubmit(e, false)} style={{ marginTop: 12 }}>
            <label className="bk-field" style={{ marginTop: 0 }}>
              <span className="bk-field-label">Số điện thoại của bạn</span>
              <input
                className="bk-input"
                type="tel"
                inputMode="numeric"
                autoFocus
                placeholder="0906 123 456"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (error) setError(null);
                }}
                disabled={submitting}
                aria-invalid={!!error}
              />
              <p className="bk-help">
                Home bảo lưu phòng cho riêng bạn trong 10 phút và gửi mã khóa phòng qua Zalo/SMS.
              </p>
              {error ? <p className="bk-error-text">{error}</p> : null}
            </label>

            <div style={{ marginTop: 16 }}>
              <button
                type="submit"
                className="bk-btn bk-btn-primary bk-btn-block"
                disabled={submitting || !cleanPhone}
              >
                {submitting ? "Đang bảo lưu…" : "Bảo lưu phòng 10 phút"}
              </button>
              <button
                type="button"
                className="bk-btn bk-btn-ghost bk-btn-block"
                style={{ marginTop: 4 }}
                onClick={onClose}
                disabled={submitting}
              >
                Để sau
              </button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}

