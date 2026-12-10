/** PTN-P: Admin (identity) unreachable — never falls back to the guest flow. */
export default function PartnerUnavailable() {
  return (
    <main className="bk-page">
      <div className="bk-wrap" style={{ maxWidth: 480 }}>
        <div className="bk-card bk-empty" style={{ marginTop: 24 }}>
          <p className="bk-strong">Hệ thống đang bận</p>
          <p className="bk-sub">Chưa kiểm tra được phiên đăng nhập đối tác. Bạn thử tải lại trang sau ít phút nhé.</p>
        </div>
      </div>
    </main>
  );
}
