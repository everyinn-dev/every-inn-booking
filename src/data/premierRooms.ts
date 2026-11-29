/**
 * data/premierRooms.ts — MP-4b: Premier rooms of Every Inn Cầm Bá Thước with their photos.
 * Rendered ONLY when BRANCH2_ENABLED="true" (home block + /premier/[id] pages; prod off until go-live).
 * Photos are landscape WebP served from this Worker's static assets (public/rooms/premier, Cloudflare CDN,
 * long cache in public/_headers): <id>/NN-720.webp for cards / phones, NN-1280.webp for wide screens.
 * Prices are not here: list prices live in data/pricing.ts (BASE_PRICES.premier) and Booking Core.
 */
import { BRANCH_CBT } from './branches';

export interface PremierPhoto {
  /** 720 px wide (cards, phones) */
  sm: string;
  /** 1280 px wide (desktop detail / zoom) */
  lg: string;
}

export interface PremierRoom {
  id: string;
  slug: string;
  roomNumber: string;
  name: string;
  floor: number;
  area: number;
  guests: number;
  kitchen: string;
  shortDesc: string;
  description: string[];
  amenities: string[];
  photos: PremierPhoto[];
}

const photos = (slug: string, count: number): PremierPhoto[] =>
  Array.from({ length: count }, (_, i) => {
    const n = String(i + 1).padStart(2, '0');
    return { sm: `/rooms/premier/${slug}/${n}-720.webp`, lg: `/rooms/premier/${slug}/${n}-1280.webp` };
  });

const COMMON_AMENITIES = [
  'Bếp riêng trong phòng',
  'Wifi tốc độ cao',
  'Điều hoà inverter',
  'Nhà vệ sinh riêng',
  'Khăn tắm, dầu gội & sữa tắm',
  'Tự nhận phòng 24/7',
  'Ô tô đưa đón tận cửa nhà',
];

export const PREMIER_ROOMS: PremierRoom[] = [
  {
    id: 'premier-pre00',
    slug: 'pre00',
    roomNumber: 'PRE00',
    name: 'Premier PRE00',
    floor: 1,
    area: 38,
    guests: 4,
    kitchen: 'Bếp trong phòng',
    shortDesc: 'Phòng 38 m² tầng 1, cửa sổ lớn đón nắng, góc làm việc và bếp riêng.',
    description: [
      'PRE00 nằm ở tầng 1 với khung cửa sổ lớn nhìn ra mảng xanh, ghế đọc sách sát cửa và bàn tròn cho hai người — vừa nghỉ ngơi vừa làm việc thoải mái.',
      `Phòng có bếp riêng, rộng 38 m², nhận tối đa 4 khách. ${BRANCH_CBT.name} — ô tô đưa đón vào tận cửa nhà.`,
    ],
    amenities: COMMON_AMENITIES,
    photos: photos('pre00', 4),
  },
  {
    id: 'premier-pre01',
    slug: 'pre01',
    roomNumber: 'PRE01',
    name: 'Premier PRE01',
    floor: 1,
    area: 38,
    guests: 4,
    kitchen: 'Bếp trong phòng',
    shortDesc: 'Phòng 38 m² tầng 1 tông xanh dịu, sofa sát cửa sổ và máy chiếu.',
    description: [
      'PRE01 mang tông tường xanh dịu mắt, giường lớn, sofa trắng sát cửa sổ và máy chiếu cho buổi tối xem phim thư giãn.',
      `Phòng có bếp riêng, rộng 38 m², nhận tối đa 4 khách. ${BRANCH_CBT.name} — ô tô đưa đón vào tận cửa nhà.`,
    ],
    amenities: [...COMMON_AMENITIES, 'Máy chiếu'],
    photos: photos('pre01', 6),
  },
  {
    id: 'premier-pre02',
    slug: 'pre02',
    roomNumber: 'PRE02',
    name: 'Premier PRE02',
    floor: 2,
    area: 40,
    guests: 4,
    kitchen: 'Bếp trong phòng',
    shortDesc: 'Phòng 40 m² tầng 2 trắng sáng, bàn ăn, bếp riêng và góc sofa.',
    description: [
      'PRE02 rộng 40 m² ở tầng 2, không gian trắng sáng với bàn ăn nhỏ, tủ quần áo lớn, bếp riêng và góc sofa cạnh cửa kính.',
      `Nhận tối đa 4 khách — hợp cho nhóm bạn hoặc gia đình nhỏ ở dài ngày. ${BRANCH_CBT.name} — ô tô đưa đón vào tận cửa nhà.`,
    ],
    amenities: [...COMMON_AMENITIES, 'Máy chiếu'],
    photos: photos('pre02', 9),
  },
  {
    id: 'premier-pre03',
    slug: 'pre03',
    roomNumber: 'PRE03',
    name: 'Premier PRE03',
    floor: 3,
    area: 45,
    guests: 4,
    kitchen: 'Tách bếp',
    shortDesc: 'Phòng 45 m² tầng 3 — tách bếp, sân vườn full kính ngập nắng.',
    description: [
      'PRE03 là phòng rộng nhất (45 m²) ở tầng 3: khu bếp tách riêng, phòng khách nhỏ với sofa và sân vườn full kính trồng cây xanh, ngập ánh sáng tự nhiên.',
      `Nhận tối đa 4 khách, hợp cho kỳ nghỉ dài hoặc gia đình. ${BRANCH_CBT.name} — ô tô đưa đón vào tận cửa nhà.`,
    ],
    amenities: ['Tách bếp + sân vườn full kính', ...COMMON_AMENITIES.filter((a) => a !== 'Bếp riêng trong phòng')],
    photos: photos('pre03', 9),
  },
];

export const getPremierRoom = (slug: string) => PREMIER_ROOMS.find((r) => r.slug === slug) ?? null;
