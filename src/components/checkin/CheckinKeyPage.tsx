"use client";
/**
 * PTN-P /nhan-phong/<key> — the check-in page a partner forwards to its guest: booking code, times, the 4 guide blocks,
 * door codes only when agent-core returns them (OD-5 window). Never prices or commission. Unknown key → generic 404.
 */
import { useCallback, useEffect, useState } from "react";
import { dayOf, timeOf, whenOf } from "@/shared/booking-kit/format";
import type { CheckinKeyView } from "@/shared/booking-kit/types";
import { api, copyText } from "@/lib/booking/client";
import { formatDoorCode } from "@/lib/booking/checkinGuide";
import GuidePage from "./GuidePage";

export default function CheckinKeyPage({ checkinKey }: { checkinKey: string }) {
  const [view, setView] = useState<CheckinKeyView | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    const r = await api<CheckinKeyView>("GET", `/api/checkin-key/${checkinKey}`);
    setLoading(false);
    // a background refresh that fails keeps what the guest already sees
    if (quiet && !r.ok) return;
    if (r.ok && r.data) {
      setView(r.data);
      setError(null);
    } else setError(r.error ?? { code: "ERROR", message: "Chưa tải được." });
  }, [checkinKey]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);
  const copy = async (label: string, v: string) => setToast((await copyText(v)) ? `Đã copy ${label}` : "Không copy được — giữ lâu để copy");

  if (loading && !view) {
    return (
      <main className="bk-page">
        <div className="bk-wrap" style={{ maxWidth: 640 }}>
          <div className="bk-skeleton" aria-hidden />
        </div>
      </main>
    );
  }
  if (!view) {
    const nf = error?.code === "CHECKIN_LINK_NOT_FOUND" || error?.code === "NOT_FOUND";
    return (
      <main className="bk-page">
        <div className="bk-wrap" style={{ maxWidth: 520 }}>
          <div className="bk-card bk-empty" style={{ marginTop: 24 }}>
            <p className="bk-strong">{nf ? "Không tìm thấy đường dẫn nhận phòng" : "Chưa tải được hướng dẫn"}</p>
            <p className="bk-sub">{nf ? "Đường dẫn không đúng hoặc đã bị thu hồi. Bạn liên hệ người đặt phòng giúp bạn nhé." : error?.message}</p>
            {!nf ? (
              <button type="button" className="bk-btn bk-btn-outline" style={{ marginTop: 12 }} onClick={() => void load()}>
                Thử lại
              </button>
            ) : null}
          </div>
        </div>
      </main>
    );
  }

  const b = view.booking;
  const g = view.guide;
  const c = view.codes;
  if (b.status === "cancelled") {
    return (
      <main className="bk-page">
        <div className="bk-wrap" style={{ maxWidth: 520 }}>
          <div className="bk-card bk-empty" style={{ marginTop: 24 }}>
            <p className="bk-strong">Đơn đã huỷ</p>
            <p className="bk-sub">Đơn {b.code} đã huỷ nên hướng dẫn nhận phòng không còn hiệu lực.</p>
          </div>
        </div>
      </main>
    );
  }
  // CI-2: the redesigned per-branch guide (legacy rendering below for an older backend)
  if (view.page?.configured) return <GuidePage page={view.page} checkinKey={checkinKey} onRefresh={() => load(true)} />;
  const imgs = [
    { url: g.step2Images.checkinImageUrl, alt: g.step2Images.checkinImageAlt, cap: "Nhận phòng" },
    { url: g.step2Images.checkoutImageUrl, alt: g.step2Images.checkoutImageAlt, cap: "Trả phòng" },
  ];
  return (
    <main className="bk-page">
      <div className="bk-wrap" style={{ maxWidth: 640 }}>
        <h1 className="bk-title">Hướng dẫn nhận phòng</h1>
        <p className="bk-sub">
          Mã đặt phòng <b>{b.code}</b> · {b.roomLabel}
        </p>
        <div className="bk-card" style={{ marginTop: 12 }}>
          <div className="bk-times" style={{ marginTop: 0 }}>
            <div className="bk-time">
              <span>Nhận phòng</span>
              <strong>{timeOf(b.checkinAt)}</strong>
              <span>{dayOf(b.checkinAt)}</span>
            </div>
            <div className="bk-time">
              <span>Trả phòng</span>
              <strong>{timeOf(b.checkoutAt)}</strong>
              <span>{dayOf(b.checkoutAt)}</span>
            </div>
          </div>
          {!c ? (
            <div className="bk-banner bk-banner-info" style={{ marginTop: 12 }}>
              Mã cửa hiện từ {whenOf(view.codesVisibleFrom)}. Bạn mở lại trang này lúc đó nhé.
            </div>
          ) : null}
        </div>
        <section className="bk-card">
          <div className="bk-section-label">
            <span className="bk-block-n">1</span>Mã cửa & nội quy
          </div>
          <div className="bk-codes">
            {[
              ["Mã cổng", c?.gateCode ? formatDoorCode(c.gateCode) : null, "mã cổng"],
              ["Hộp khoá lấy thẻ", c?.lockboxCode ?? null, "mã hộp khoá"],
              [`Wifi ${c?.wifiName ?? ""}`, c?.wifiPassword ?? null, "mật khẩu wifi"],
            ].map(([label, v, copyLabel]) => (
              <button key={label as string} type="button" className="bk-code" data-locked={!v} onClick={() => v && copy(copyLabel as string, v)} disabled={!v}>
                <span>{label}</span>
                <strong>{v ?? "••••"}</strong>
                <small>{v ? "Chạm để copy" : `Hiện lúc ${whenOf(view.codesVisibleFrom)}`}</small>
              </button>
            ))}
          </div>
          <p className="bk-guide-text" style={{ marginTop: 12 }}>
            {g.step1MainText}
          </p>
          {g.step1GoogleMapsUrl ? (
            <a className="bk-btn bk-btn-primary" style={{ marginTop: 12 }} href={g.step1GoogleMapsUrl} target="_blank" rel="noopener noreferrer">
              Mở Google Maps
            </a>
          ) : null}
        </section>
        <section className="bk-card">
          <div className="bk-section-label">
            <span className="bk-block-n">2</span>Hình hướng dẫn
          </div>
          <div className="bk-guide-imgs">
            {imgs.map((im) => (
              <figure key={im.cap}>
                {im.url ? <img src={im.url} alt={im.alt} loading="lazy" /> : <div className="bk-placeholder">Ảnh hướng dẫn {im.cap.toLowerCase()} sắp cập nhật</div>}
                <figcaption>{im.cap}</figcaption>
              </figure>
            ))}
          </div>
        </section>
        {g.step3TaxiText ? (
          <section className="bk-card">
            <div className="bk-section-label">
              <span className="bk-block-n">3</span>Đi taxi / xe công nghệ
            </div>
            <p className="bk-guide-text">{g.step3TaxiText}</p>
            {g.step3TaxiDropoffAddress ? (
              <button type="button" className="bk-btn bk-btn-outline bk-btn-block" style={{ marginTop: 12 }} onClick={() => copy("địa chỉ đặt xe", g.step3TaxiDropoffAddress!)}>
                Copy địa chỉ {g.step3TaxiDropoffAddress.split(",")[0]} để đặt Grab/Be
              </button>
            ) : null}
          </section>
        ) : null}
        <section className="bk-card">
          <div className="bk-section-label">
            <span className="bk-block-n">4</span>Video lối vào
          </div>
          {g.step4Video.videoUrl ? (
            <video className="bk-video" src={g.step4Video.videoUrl} poster={g.step4Video.posterUrl ?? undefined} controls playsInline preload="metadata" />
          ) : (
            <div className="bk-placeholder" style={{ minHeight: 120 }}>
              Video đường vào sắp cập nhật — bạn xem ảnh ở mục 2 nhé.
            </div>
          )}
          <p className="bk-help">{g.step4Video.caption}</p>
        </section>
        <button type="button" className="bk-btn bk-btn-ghost bk-btn-block" onClick={() => void load()} disabled={loading}>
          {loading ? "Đang tải…" : "Tải lại"}
        </button>
      </div>
      {toast ? (
        <div className="bk-toast" role="status">
          {toast}
        </div>
      ) : null}
    </main>
  );
}
