/**
 * data/branches.ts — the chain's branches and the Premier class (Every Inn Cầm Bá Thước).
 * Everything that reads PREMIER / BRANCH_CBT must render only when BRANCH2_ENABLED="true" (MP-4; prod on since MP-6).
 * Prices live in data/pricing.ts (BASE_PRICES.premier) and in Booking Core.
 */

export interface BranchInfo {
  id: string;
  /** full name, e.g. "Every Inn Nguyễn Công Hoan" */
  name: string;
  /** short name for chips / tabs */
  short: string;
  /** room classes at this branch (landing copy) */
  classes: string;
  street: string;
  address: string;
  mapsUrl: string;
  /** Google Maps "Share → Embed a map" src */
  embedUrl: string;
  /** small print under the map (e.g. a former name Google may still show) */
  mapNote?: string;
}

/** One line every page can reuse (owner 2026-11-30; updated MKT-1): what Every Inn is and where. */
export const BRAND_PITCH =
  'Khách sạn và căn hộ trung tâm, ngay khu Phan Xích Long, sát Quận 1 – Tân Định (5 phút), ga Metro Ba Son (~10 phút), đi sân bay chỉ 15 phút.';

export const BRANCH_PXL: BranchInfo = {
  id: "prop-01",
  name: "Every Inn Nguyễn Công Hoan",
  short: "Nguyễn Công Hoan",
  classes: "Signature · Haven",
  street: "69/24L1 Nguyễn Công Hoan",
  address: "69/24L1 Nguyễn Công Hoan, Phường Cầu Kiệu (Quận Phú Nhuận cũ), Thành phố Hồ Chí Minh.",
  mapsUrl: "https://maps.app.goo.gl/pVwBsHvNMaGWDGZz8",
  embedUrl:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3919.149118604015!2d106.68634177462755!3d10.799888889350292!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x317529888f02f98b%3A0xbe09bebbc5faf92e!2sEvery%20Inn%20-%20Apartments%20%26%20Hotel!5e0!3m2!1svi!2s!4v1791093605081!5m2!1svi!2s",
};

export const BRANCH_CBT: BranchInfo = {
  id: "prop-02",
  name: "Every Inn Cầm Bá Thước",
  short: "Cầm Bá Thước",
  classes: "Premier",
  street: "34 Cầm Bá Thước",
  address: "34 Cầm Bá Thước, Phường Cầu Kiệu (Quận Phú Nhuận cũ), Thành phố Hồ Chí Minh.",
  mapsUrl: "https://maps.app.goo.gl/9tfvsXeN24cdWY9v9",
  embedUrl:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3919.1217014514814!2d106.68013279678955!3d10.80198990000001!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x317529e846cbe0d1%3A0xe86325c0ccfb2f90!2zRXZlcnkgSW5uIEPhuqdtIELDoSBUaMaw4bubYyAtIEFwYXJ0bWVudHMgYW5kIEhvdGVscw!5e0!3m2!1svi!2s!4v1796054169319!5m2!1svi!2s",
  mapNote: "Bản đồ có thể còn hiện tên cũ “Manor Staycation & Home” — Manor đã sáp nhập vào Every Inn, cùng địa chỉ 34 Cầm Bá Thước.",
};

export const BRANCH_NAME: Record<string, string> = {
  [BRANCH_PXL.id]: BRANCH_PXL.short,
  [BRANCH_CBT.id]: BRANCH_CBT.short,
};

/**
 * Premier (all at Cầm Bá Thước). Rooms, features, perk and photos: data/premierRooms.ts.
 * The tagline stays short: location and airport are in BRAND_PITCH, car / parking / kitchen are the highlight icons.
 */
export const PREMIER = {
  name: "Premier",
  branch: BRANCH_CBT,
  tagline: "Studio 35–40 m² riêng tư, có bếp và máy chiếu 100 inch.",
} as const;
