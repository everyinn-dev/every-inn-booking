/**
 * data/premierRooms.ts — Premier studios S00–S03 of Every Inn Cầm Bá Thước (owner 2026-11-30, MP-4c).
 * Rendered ONLY when BRANCH2_ENABLED="true" (home block + /premier/[slug] pages; prod off until go-live).
 * Photos: landscape WebP served from this Worker's static assets (public/rooms/premier/<slug>, Cloudflare CDN,
 * 30-day edge cache in public/_headers): NN-720.webp for cards / phones, NN-1280.webp for wide screens.
 * Prices are not here: list prices live in data/pricing.ts (BASE_PRICES.premier) and in Booking Core.
 * Booking Core ids stay premier-pre00…03 (only the shown number changed to S00…S03).
 */
import type { PremierIconKey } from '../components/PremierIcons';

export interface PremierPhoto {
  /** 720 px wide (cards, phones) */
  sm: string;
  /** 1280 px wide (desktop detail) */
  lg: string;
}

export interface PremierFeature {
  icon: PremierIconKey;
  label: string;
  /** detail page only */
  note?: string;
}

export interface PremierRoom {
  /** Booking Core room id */
  id: string;
  slug: string;
  roomNumber: string;
  name: string;
  floor: number;
  area: number;
  /** what the landing shows for now (owner: "tạm thời ghi 2 khách"); Core may allow more */
  guestsLabel: string;
  kitchen: string;
  /** what makes THIS studio different — the accent tag on the card + "Điểm nổi bật" on the page */
  signature: PremierFeature[];
  shortDesc: string;
  description: string[];
  photos: PremierPhoto[];
}

/** Photos NN = 1…count in numeric order; `first` (owner's cover pick) moves to the front — files keep their names. */
const photos = (slug: string, count: number, first?: number): PremierPhoto[] => {
  const order = Array.from({ length: count }, (_, i) => i + 1);
  const ordered = first && first >= 1 && first <= count ? [first, ...order.filter((n) => n !== first)] : order;
  return ordered.map((num) => {
    const n = String(num).padStart(2, '0');
    return { sm: `/rooms/premier/${slug}/${n}-720.webp`, lg: `/rooms/premier/${slug}/${n}-1280.webp` };
  });
};

/** Every Premier studio has these (owner list). The kitchen is a tag on every card, so it is not repeated here. */
export const PREMIER_COMMON: PremierFeature[] = [
  { icon: 'projector', label: 'Máy chiếu 100" Full HD' },
  { icon: 'microwave', label: 'Lò vi sóng' },
  { icon: 'hood', label: 'Máy hút mùi' },
  { icon: 'wifi', label: 'Wifi riêng từng phòng' },
  { icon: 'wardrobe', label: 'Tủ quần áo' },
  { icon: 'table', label: 'Bàn ghế cao' },
  { icon: 'mirror', label: 'Gương toàn thân' },
  { icon: 'street', label: 'View đường phố' },
];

/** The one perk the landing highlights (owner: only this stays from the old bullet list). */
export const PREMIER_PERK = {
  title: 'Đặc quyền Premier khi đặt theo ngày',
  text: 'Check-in sớm hoặc check-out muộn tối đa 2 giờ, miễn phí.',
  note: 'Báo Home trước ít nhất 1 đêm · tuỳ phòng trống · không áp dụng combo giờ và qua đêm.',
};

/** MP-4c: the three things every Premier stay gets — the big tiles under the Premier header and on each studio page. */
export const PREMIER_HIGHLIGHTS: PremierFeature[] = [
  { icon: 'car', label: 'Ô tô đón tận cửa' },
  { icon: 'parking', label: 'Bãi đỗ ô tô liên kết (có phí)', note: 'Bãi gần nhà, bãi tự thu phí' },
  { icon: 'kitchen', label: 'Bếp riêng mọi phòng' },
];

export const PREMIER_LOCATION: PremierFeature[] = [
  { icon: 'plane', label: 'Sân bay ~15 phút' },
  { icon: 'pin', label: 'Tân Định < 10 phút' },
  { icon: 'car', label: 'Ô tô đón tận cửa' },
];

export const PREMIER_ROOMS: PremierRoom[] = [
  {
    id: 'premier-pre00',
    slug: 's00',
    roomNumber: 'S00',
    name: 'Premier S00',
    floor: 1,
    area: 35,
    guestsLabel: '2 khách',
    kitchen: 'Bếp riêng',
    signature: [{ icon: 'floor', label: 'Ngay tầng 1', note: 'Ra vào thuận tiện' }, { icon: 'window', label: 'Cửa sổ fullsize', note: 'Khung cửa sổ lớn ngập ánh sáng, có ghế ngồi sát cửa' }],
    shortDesc: 'Studio 35 m² với khung cửa sổ fullsize ngập nắng, bếp riêng và máy chiếu 100".',
    description: [
      'S00 là studio 35 m² ở tầng 1 với khung cửa sổ fullsize đón trọn ánh sáng, giường lớn, bàn ăn tròn và góc bếp riêng đầy đủ.',
      'Buổi tối chỉ cần kéo rèm, bật máy chiếu 100 inch Full HD là có ngay một góc xem phim riêng tư.',
    ],
    photos: photos('s00', 11),
  },
  {
    id: 'premier-pre01',
    slug: 's01',
    roomNumber: 'S01',
    name: 'Premier S01',
    floor: 1,
    area: 35,
    guestsLabel: '2 khách',
    kitchen: 'Bếp riêng',
    signature: [{ icon: 'floor', label: 'Ngay tầng 1', note: 'Ra vào thuận tiện' }, { icon: 'balcony', label: 'Ban công', note: 'Ban công riêng để hít thở, phơi đồ' }],
    shortDesc: 'Studio 35 m² có ban công, tông xanh dịu mắt, bếp riêng và máy chiếu 100".',
    description: [
      'S01 là studio 35 m² ở tầng 1 có ban công riêng, tông tường xanh dịu mắt, sofa trắng sát cửa sổ.',
      'Bếp riêng, máy chiếu 100 inch Full HD và wifi riêng phòng — hợp cho cả nghỉ ngơi lẫn làm việc dài ngày.',
    ],
    photos: photos('s01', 6),
  },
  {
    id: 'premier-pre02',
    slug: 's02',
    roomNumber: 'S02',
    name: 'Premier S02',
    floor: 2,
    area: 35,
    guestsLabel: '2 khách',
    kitchen: 'Bếp riêng',
    signature: [{ icon: 'balcony', label: 'Ban công', note: 'Ban công riêng ở tầng 2' }],
    shortDesc: 'Studio 35 m² tầng 2 có ban công, không gian trắng sáng, bàn ăn và bếp riêng.',
    description: [
      'S02 là studio 35 m² ở tầng 2 có ban công riêng, không gian trắng sáng với bàn ăn nhỏ, tủ quần áo lớn và bếp riêng.',
      'Máy chiếu 100 inch Full HD, wifi riêng phòng — thoải mái cho kỳ nghỉ ngắn lẫn ở dài ngày.',
    ],
    photos: photos('s02', 9, 2),
  },
  {
    id: 'premier-pre03',
    slug: 's03',
    roomNumber: 'S03',
    name: 'Premier S03',
    floor: 3,
    area: 40,
    guestsLabel: '2 khách',
    kitchen: 'Tách bếp',
    signature: [
      { icon: 'garden', label: 'Sân vườn kính', note: 'Sân vườn full kính có máy lạnh, ngập cây xanh' },
      { icon: 'bedroom', label: '1 phòng ngủ tách bếp', note: 'Phòng ngủ riêng, bếp tách biệt' },
      { icon: 'landmark', label: 'View landmark', note: 'Nhìn ra landmark thành phố' },
    ],
    shortDesc: 'Studio 40 m² dạng 1 phòng ngủ tách bếp, sân vườn full kính có máy lạnh, view landmark.',
    description: [
      'S03 là phòng rộng nhất (40 m²) ở tầng 3, thiết kế dạng 1 phòng ngủ tách bếp với phòng khách nhỏ và sân vườn full kính có máy lạnh, ngập cây xanh và ánh sáng tự nhiên.',
      'Từ sân vườn nhìn ra view landmark thành phố — lựa chọn đặc biệt cho kỳ nghỉ dài hoặc dịp kỷ niệm.',
    ],
    photos: photos('s03', 9, 7),
  },
];

export const getPremierRoom = (slug: string) => PREMIER_ROOMS.find((r) => r.slug === slug) ?? null;
