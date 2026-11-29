/**
 * data/branches.ts — MP-4: the chain's branches and the Premier class (Every Inn Cầm Bá Thước).
 * Everything that reads PREMIER / BRANCH_CBT must render only when BRANCH2_ENABLED="true" (prod: false until the
 * owner approves go-live). Prices live in data/pricing.ts (BASE_PRICES.premier) and in Booking Core.
 */

export interface BranchInfo {
  id: string;
  name: string;
  address: string;
  mapsUrl: string | null;
}

export const BRANCH_PXL: BranchInfo = {
  id: "prop-01",
  name: "Every Inn Phan Xích Long",
  address: "69/24L1 Nguyễn Công Hoan, Phường Cầu Kiệu (Quận Phú Nhuận cũ), Thành phố Hồ Chí Minh.",
  mapsUrl: "https://maps.app.goo.gl/pVwBsHvNMaGWDGZz8",
};

export const BRANCH_CBT: BranchInfo = {
  id: "prop-02",
  name: "Every Inn Cầm Bá Thước",
  address: "34 Cầm Bá Thước, Phường Cầu Kiệu (Quận Phú Nhuận cũ), Thành phố Hồ Chí Minh.",
  mapsUrl: null,
};

export const BRANCH_NAME: Record<string, string> = {
  [BRANCH_PXL.id]: "Phan Xích Long",
  [BRANCH_CBT.id]: "Cầm Bá Thước",
};

/** Premier rooms (all at Cầm Bá Thước). Photos come later; the landing shows a text card until then. */
export const PREMIER = {
  name: "Premier",
  branch: BRANCH_CBT,
  tagline: "Căn hộ rộng 38–45 m² có bếp riêng, ô tô đưa đón tận cửa nhà.",
  rooms: [
    { number: "PRE00", floor: 1, area: 38, note: "Bếp trong phòng" },
    { number: "PRE01", floor: 1, area: 38, note: "Bếp trong phòng" },
    { number: "PRE02", floor: 2, area: 40, note: "Bếp trong phòng" },
    { number: "PRE03", floor: 3, area: 45, note: "Tách bếp, sân vườn full kính" },
  ],
  highlights: [
    "Rộng 38–45 m², tối đa 4 khách (từ khách thứ 3 phụ thu 150.000đ)",
    "Bếp riêng trong phòng — PRE03 tách bếp, có sân vườn full kính",
    "Ô tô đưa đón, đỗ tận cửa nhà",
    "Có bãi đỗ ô tô liên kết gần nhà (bãi thu phí, Home không thu)",
    "Đặc quyền đặt theo ngày: check-in sớm hoặc check-out muộn tối đa 2 giờ miễn phí (báo trước ít nhất 1 đêm, tuỳ phòng trống)",
  ],
} as const;
