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

/**
 * Premier (all at Cầm Bá Thước). Rooms, features, perk and photos: data/premierRooms.ts.
 * Owner copy 2026-11-30 (MP-4c).
 */
export const PREMIER = {
  name: "Premier",
  branch: BRANCH_CBT,
  tagline:
    "Studio rộng 35–40 m² có bếp riêng, ô tô đưa đón tận cửa nhà. Every Inn Cầm Bá Thước — 34 Cầm Bá Thước, Phường Cầu Kiệu (Quận Phú Nhuận cũ). Đi sân bay 15 phút, vị trí trung tâm, đi Tân Định chưa đến 10 phút.",
} as const;
