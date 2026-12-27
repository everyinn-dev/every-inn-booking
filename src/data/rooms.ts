/**
 * data/rooms.ts
 * ─────────────────────────────────────────────────────────────
 * Single source of truth for Every Inn room data.
 * To update a room: edit its entry here.
 * Pricing is controlled separately in data/pricing.ts.
 * ─────────────────────────────────────────────────────────────
 */

import type { RoomClassKey } from './pricing';

// ── Cloudinary configuration ─────────────────────────────────
export const CLOUDINARY_CLOUD_NAME = 'everyinn';
const CDN_BASE = `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload`;

export const cdn = (path: string, tx: string = '') => {
  if (!path) return '';
  if (path.startsWith('/')) return path;
  const match = path.match(/image\/upload\/(.*)$/);
  const relPath = match ? match[1] : path.replace(/^\//, '');
  if (relPath.startsWith('c_')) {
    const slashIdx = relPath.indexOf('/');
    const preTx = relPath.slice(0, slashIdx);
    const rest = relPath.slice(slashIdx + 1);
    return tx ? `${CDN_BASE}/${preTx}/${tx}/${rest}` : `${CDN_BASE}/${preTx}/${rest}`;
  }
  return tx ? `${CDN_BASE}/${tx}/${relPath}` : `${CDN_BASE}/${relPath}`;
};

export const LOGO_URL = `${CDN_BASE}/v1788681602/My%20Brand/LOGO_1_wbjveg.png`;

// ── Image library ─────────────────────────────────────────────
export const ROOM_IMAGES = {
  r101: [
    '/rooms/haven/101/01-1080.webp',
    '/rooms/haven/101/02-1080.webp',
    '/rooms/haven/101/03-1080.webp',
    '/rooms/haven/101/04-1080.webp',
    '/rooms/haven/101/05-1080.webp',
    '/rooms/haven/101/06-1080.webp',
    '/rooms/haven/101/07-1080.webp',
  ],
  r102: [
    'v1785587031/102_wxxqae.jpg',
    'v1785586738/31_vs7ujv.png',
    'v1785586737/33_t5ygir.png',
    'v1785586735/32_got5uc.png',
    'v1785586731/21_jhgkki.jpg',
    'v1785586729/24_sfsork.jpg',
    'v1785586729/22_wnvebn.jpg',
    'v1785586726/20_sc3x5z.jpg',
  ],
  r201: [
    '/rooms/haven/201/01-1080.webp',
    '/rooms/haven/201/02-1080.webp',
    '/rooms/haven/201/03-1080.webp',
    '/rooms/haven/201/04-1080.webp',
    '/rooms/haven/201/05-1080.webp',
    '/rooms/haven/201/06-1080.webp',
    '/rooms/haven/201/07-1080.webp',
  ],
  r202: [
    '/rooms/signature/202/01-1080.webp',
    '/rooms/signature/202/02-1080.webp',
    '/rooms/signature/202/03-1080.webp',
    '/rooms/signature/202/04-1080.webp',
    '/rooms/signature/202/05-1080.webp',
    '/rooms/signature/202/06-1080.webp',
    '/rooms/signature/202/07-1080.webp',
    '/rooms/signature/202/08-1080.webp',
  ],
  r301: [
    '/rooms/haven/301/01-1080.webp',
    '/rooms/haven/301/02-1080.webp',
    '/rooms/haven/301/03-1080.webp',
    '/rooms/haven/301/04-1080.webp',
    '/rooms/haven/301/05-1080.webp',
    '/rooms/haven/301/06-1080.webp',
    '/rooms/haven/301/07-1080.webp',
  ],
  r302: [
    'v1785587031/302_ilj56i.jpg',
    'v1785586733/13_qkd1r9.jpg',
    'v1785586725/16_hpwlke.jpg',
    'v1785586725/18_txlaru.jpg',
    'v1785586723/19_pwu1l1.jpg',
    'v1785586721/15_oqyhu1.jpg',
    'v1785586724/14_b8l9ak.jpg',
  ],
};

const makeImages = (paths: string | string[]) => {
  const arr = Array.isArray(paths) ? paths : [paths];
  const first = arr[0] || '';
  return {
    thumbnail: first.endsWith('-1080.webp') ? first.replace('-1080.webp', '-720.webp') : cdn(first, 'c_fill,w_1080,h_1350,q_80,f_auto'),
    hero: cdn(first, 'c_fill,w_1080,h_1350,q_80,f_auto'),
    gallery: arr.map((p) => cdn(p, 'c_fill,w_1080,h_1350,q_80,f_auto')),
  };
};

export interface RoomInfo {
  id: string;
  class: string;
  priceClass: RoomClassKey;
  roomNumber: string;
  name: string;
  area: number;
  guests: number;
  bedType: string;
  floor: number;
  shortDesc: string;
  description: string[];
  amenities: { icon: string; label: string }[];
  images: ReturnType<typeof makeImages>;
  videoUrl: string;
  videoPoster?: string;
  tiktokEmbed?: string;
}

// ── Room data ─────────────────────────────────────────────────
export const ROOMS: RoomInfo[] = [

  // ══════════════════════════════════════════════════════════
  //  SIGNATURE CLASS  (102 · 202 · 302)
  // ══════════════════════════════════════════════════════════
  {
    id: 'signature-102',
    class: 'Signature',
    priceClass: 'signature',
    roomNumber: '102',
    name: 'Signature 102',
    area: 24,
    guests: 2,
    bedType: 'Giường Đôi',
    floor: 1,
    shortDesc: 'Phòng ban công tầng 1, cửa sổ full size, đón ánh sáng từ sáng sớm.',
    description: [
      'Signature 102 là phòng góc tầng 1 — cửa sổ full size đón ánh sáng tự nhiên từ hai hướng. Nằm ngay trong hẻm yên tĩnh tại Nguyễn Công Hoan, phòng mang lại sự tĩnh lặng hiếm có giữa lòng Sài Gòn.',
      'Không gian được thiết kế tối giản nhưng có chiều sâu: giường đôi, nệm cao cấp, hệ thống đèn ấm và những chi tiết nhỏ được chọn lọc kỹ để bạn thật sự nghỉ ngơi — không phải chỉ "ngủ lại".',
    ],
    amenities: [
      { icon: 'tv', label: 'Máy chiếu full HD 80inch' },
      { icon: 'wifi', label: 'Wifi tốc độ cao' },
      { icon: 'ac', label: 'Điều hoà inverter' },
      { icon: 'fridge', label: 'Tủ lạnh mini' },
      { icon: 'microwave', label: 'Lò vi sóng' },
      { icon: 'kettle', label: 'Ấm đun nước' },
      { icon: 'dryer', label: 'Máy sấy tóc' },
      { icon: 'bath', label: 'Nhà vệ sinh riêng bên trong' },
      { icon: 'bath', label: 'Dầu gội & Sữa tắm' },
      { icon: 'key', label: 'Tự nhận phòng 24/7' },
    ],
    images: makeImages(ROOM_IMAGES.r102),
    videoUrl: '/videos/rooms/102.mp4',
    videoPoster: '/videos/rooms/posters/102.jpg',
    tiktokEmbed: `<blockquote class="tiktok-embed" cite="https://www.tiktok.com/@everyinn.home/video/7670910873006886165" data-video-id="7670910873006886165" style="max-width: 605px;min-width: 325px;" > <section> <a target="_blank" title="@everyinn.home" href="https://www.tiktok.com/@everyinn.home?refer=embed">@everyinn.home</a> Ra mắt homestay mới toanh tại trung tâm Sài Gòn 🥳 5 sao 🌟 đánh giá, có máy chiếu màn hình lớn cực chill lun nè ❤️ Home được thiết kế phong cách hiện đại, chuyên nghiệp, self-checkin tiện lợi bất kể ngày đêm và đảm bảo riêng tư nhóoo <a title="everyinnphanxichlong" target="_blank" href="https://www.tiktok.com/tag/everyinnphanxichlong?refer=embed">#EveryInnPhanXichLong</a> <a title="homestaysg" target="_blank" href="https://www.tiktok.com/tag/homestaysg?refer=embed">#homestaysg</a> <a title="homestaysaigon" target="_blank" href="https://www.tiktok.com/tag/homestaysaigon?refer=embed">#HomestaySaigon</a> <a title="staycation" target="_blank" href="https://www.tiktok.com/tag/staycation?refer=embed">#staycation</a> <a title="saigon" target="_blank" href="https://www.tiktok.com/tag/saigon?refer=embed">#saigon</a> <a target="_blank" title="♬ original sound - Just Create - JC" href="https://www.tiktok.com/music/original-sound-Just-Create-7577021211508230930?refer=embed">♬ original sound - Just Create - JC</a> </section> </blockquote>`,
  },

  {
    id: 'signature-202',
    class: 'Signature',
    priceClass: 'signature',
    roomNumber: '202',
    name: 'Signature 202',
    area: 24,
    guests: 2,
    bedType: 'Giường Đôi',
    floor: 2,
    shortDesc: 'Tầng 2, cửa sổ lớn hướng trước — view thoáng, phòng rộng nhất dòng Signature.',
    description: [
      'Signature 202 nằm ở tầng 2 với cửa sổ lớn hướng ra phía trước, đón cả nắng sáng lẫn gió chiều. Đây là một trong những phòng được đặt nhiều nhất tại Every Inn — nhờ không gian rộng và tầm nhìn thoáng mà vẫn đủ riêng tư.',
      'Mọi thứ trong phòng đều được kiểm soát — từ độ cứng của nệm đến màu ánh đèn đọc sách — để đảm bảo bạn có giấc ngủ tốt nhất, dù đây là điểm dừng chân một đêm hay kỳ nghỉ dài ngày.',
    ],
    amenities: [
      { icon: 'tv', label: 'Smart TV' },
      { icon: 'wifi', label: 'Wifi tốc độ cao' },
      { icon: 'ac', label: 'Điều hoà inverter' },
      { icon: 'fridge', label: 'Tủ lạnh mini' },
      { icon: 'microwave', label: 'Lò vi sóng' },
      { icon: 'kettle', label: 'Ấm đun nước' },
      { icon: 'dryer', label: 'Máy sấy tóc' },
      { icon: 'bath', label: 'Nhà vệ sinh riêng bên trong' },
      { icon: 'bath', label: 'Dầu gội & Sữa tắm' },
      { icon: 'key', label: 'Tự nhận phòng 24/7' },
    ],
    images: makeImages(ROOM_IMAGES.r202),
    videoUrl: '/videos/rooms/202.mp4',
    videoPoster: '/videos/rooms/posters/202.jpg',
    tiktokEmbed: `<blockquote class="tiktok-embed" cite="https://www.tiktok.com/@everyinn.home/video/7668553883463109909" data-video-id="7668553883463109909" style="max-width: 605px;min-width: 325px;" > <section> <a target="_blank" title="@everyinn.home" href="https://www.tiktok.com/@everyinn.home?refer=embed">@everyinn.home</a> Căn phòng “thơ” - No.202 by Every Inn home Một trong những căn phòng được dự là sẽ có độ kín lịch rất cao vì trải nghiệm vỗ về các giác quan tuyệt vời. Nằm đây với chiếc giường ngủ ngon êm ái, thưởng thức bản nhạc yêu thích cùng người ấy trong ánh đèn dịu được hắt nghệ thuật …  <a title="everyinn" target="_blank" href="https://www.tiktok.com/tag/everyinn?refer=embed">#everyinn</a> <a title="homestaysg" target="_blank" href="https://www.tiktok.com/tag/homestaysg?refer=embed">#homestaysg</a> <a title="staycationsaigon" target="_blank" href="https://www.tiktok.com/tag/staycationsaigon?refer=embed">#StaycationSaigon</a> <a title="phanxichlong" target="_blank" href="https://www.tiktok.com/tag/phanxichlong?refer=embed">#PhanXichLong</a> <a title="datenightideas" target="_blank" href="https://www.tiktok.com/tag/datenightideas?refer=embed">#datenightideas</a> <a target="_blank" title="♬ âm thanh gốc  - everyinn.home" href="https://www.tiktok.com/music/âm-thanh-gốc-everyinnhome-7668553928669514504?refer=embed">♬ âm thanh gốc  - everyinn.home</a> </section> </blockquote>`,
  },

  {
    id: 'signature-302',
    class: 'Signature',
    priceClass: 'signature',
    roomNumber: '302',
    name: 'Signature 302',
    area: 24,
    guests: 2,
    bedType: 'Giường Đôi',
    floor: 3,
    shortDesc: 'Tầng cao nhất, yên tĩnh tuyệt đối — dành cho ai thực sự cần nghỉ ngơi.',
    description: [
      'Signature 302 là đỉnh cao của dòng Signature. Vị trí tầng 3 mang lại sự yên tĩnh vượt trội so với các phòng bên dưới — không tiếng ồn từ đường, không rung chấn từ hẻm. Chỉ có ánh sáng buổi sáng tràn qua cửa sổ lớn và tĩnh lặng.',
      'Lựa chọn lý tưởng cho những ai về sau chuyến bay đêm từ Tân Sơn Nhất, cần phục hồi năng lượng hoàn toàn trước một ngày mới dài.',
    ],
    amenities: [
      { icon: 'tv', label: 'Máy chiếu full HD 80inch' },
      { icon: 'wifi', label: 'Wifi tốc độ cao' },
      { icon: 'ac', label: 'Điều hoà inverter' },
      { icon: 'fridge', label: 'Tủ lạnh mini' },
      { icon: 'microwave', label: 'Lò vi sóng' },
      { icon: 'kettle', label: 'Ấm đun nước' },
      { icon: 'dryer', label: 'Máy sấy tóc' },
      { icon: 'bath', label: 'Nhà vệ sinh riêng bên trong' },
      { icon: 'bath', label: 'Dầu gội & Sữa tắm' },
      { icon: 'key', label: 'Tự nhận phòng 24/7' },
    ],
    images: makeImages(ROOM_IMAGES.r302),
    videoUrl: '/videos/rooms/302.mp4',
    videoPoster: '/videos/rooms/posters/302.jpg',
    tiktokEmbed: `<blockquote class="tiktok-embed" cite="https://www.tiktok.com/@everyinn.home/video/7669270715660619028" data-video-id="7669270715660619028" style="max-width: 605px;min-width: 325px;" > <section> <a target="_blank" title="@everyinn.home" href="https://www.tiktok.com/@everyinn.home?refer=embed">@everyinn.home</a> “Home giá này mình ở khách sạn cũng thế” - Ơ nhưng mà thế là thế nàoo 🙄🙄🙄 là xinh thế này, trung tâm thế này, là tiện nghi thế này thì ưng quá đi chứ! <a title="homestaysg" target="_blank" href="https://www.tiktok.com/tag/homestaysg?refer=embed">#homestaysg</a> <a title="everyinn" target="_blank" href="https://www.tiktok.com/tag/everyinn?refer=embed">#everyinn</a> <a title="phanxichlong" target="_blank" href="https://www.tiktok.com/tag/phanxichlong?refer=embed">#PhanXichLong</a> <a title="staycation" target="_blank" href="https://www.tiktok.com/tag/staycation?refer=embed">#staycation</a> <a target="_blank" title="♬ Thành phố phía Đông - VƯƠNG BÌNH" href="https://www.tiktok.com/music/Thành-phố-phía-Đông-7432299985347152656?refer=embed">♬ Thành phố phía Đông - VƯƠNG BÌNH</a> </section> </blockquote>`,
  },

  // ══════════════════════════════════════════════════════════
  //  HAVEN CLASS  (101 · 201 · 301)
  // ══════════════════════════════════════════════════════════
  {
    id: 'haven-101',
    class: 'Haven',
    priceClass: 'haven',
    roomNumber: '101',
    name: 'Haven 101',
    area: 16,
    guests: 2,
    bedType: 'Giường Đôi',
    floor: 1,
    shortDesc: 'Gọn gàng, sạch sẽ, góc nào cũng cưngg — một Haven đúng nghĩa.',
    description: [
      'Haven 101 là căn phòng nhỏ gọn tại Tầng 1 ở Every Inn, đủ tiện nghi và không có gì thừa. Nếu bạn cần một chỗ nghỉ lại gần sân bay Tân Sơn Nhất mà không muốn trả tiền cho những tiện ích bạn không dùng — đây là câu trả lời.',
      'Không gian được vệ sinh kỹ giữa mỗi lượt khách, ga giường thay mới 100%. Tự nhận phòng bằng mã cửa — tiện lợi cho mọi giờ đặt, kể cả đêm khuya hay sáng sớm.',
    ],
    amenities: [
      { icon: 'tv', label: 'Smart TV' },
      { icon: 'wifi', label: 'Wifi tốc độ cao' },
      { icon: 'ac', label: 'Điều hoà inverter' },
      { icon: 'kettle', label: 'Ấm đun nước' },
      { icon: 'dryer', label: 'Máy sấy tóc' },
      { icon: 'bath', label: 'Nhà vệ sinh riêng bên trong' },
      { icon: 'bath', label: 'Dầu gội & Sữa tắm' },
      { icon: 'towel', label: 'Khăn tắm mới' },
      { icon: 'key', label: 'Tự nhận phòng 24/7' },
    ],
    images: makeImages(ROOM_IMAGES.r101),
    videoUrl: '/videos/rooms/101.mp4',
    videoPoster: '/videos/rooms/posters/101.jpg',
    tiktokEmbed: `<blockquote class="tiktok-embed" cite="https://www.tiktok.com/@everyinn.home/video/7684568587209575701" data-video-id="7684568587209575701" style="max-width: 605px;min-width: 325px;" > <section> <a target="_blank" title="@everyinn.home" href="https://www.tiktok.com/@everyinn.home?refer=embed">@everyinn.home</a> <p>Căn phòng lên tầng lầu 1, tách biệt với nhà xe, yên tĩnh và ấm áp tại Every Inn Phan Xích Long 📍</p> <a target="_blank" title="♬ Thành phố phía Đông - VƯƠNG BÌNH" href="https://www.tiktok.com/music/Thành-phố-phía-Đông-7432299985347152656?refer=embed">♬ Thành phố phía Đông - VƯƠNG BÌNH</a> </section> </blockquote>`,
  },

  {
    id: 'haven-201',
    class: 'Haven',
    priceClass: 'haven',
    roomNumber: '201',
    name: 'Haven 201',
    area: 16,
    guests: 2,
    bedType: 'Giường Đôi',
    floor: 2,
    shortDesc: 'Tầng 2 yên tĩnh, ánh sáng dịu — lý tưởng để nạp lại năng lượng.',
    description: [
      'Haven 201 nằm ở tầng 2, yên tĩnh hơn tầng 1 và có ánh sáng dịu hơn so với tầng 3. Phòng không quá rộng, không quá nhỏ — vừa đủ để bạn thở, nghỉ và ngủ ngon.',
      'Nhiều khách thường xuyên của Every Inn chọn Haven 201 làm "phòng quen" của mình — bởi sự yên tĩnh nhất quán và cảm giác riêng tư đủ để làm việc hay nghỉ dưỡng.',
    ],
    amenities: [
      { icon: 'tv', label: 'Máy chiếu full HD 80inch' },
      { icon: 'wifi', label: 'Wifi tốc độ cao' },
      { icon: 'ac', label: 'Điều hoà inverter' },
      { icon: 'kettle', label: 'Ấm đun nước' },
      { icon: 'dryer', label: 'Máy sấy tóc' },
      { icon: 'bath', label: 'Nhà vệ sinh riêng bên trong' },
      { icon: 'bath', label: 'Dầu gội & Sữa tắm' },
      { icon: 'towel', label: 'Khăn tắm mới' },
      { icon: 'key', label: 'Tự nhận phòng 24/7' },
    ],
    images: makeImages(ROOM_IMAGES.r201),
    videoUrl: '/videos/rooms/201.mp4',
    videoPoster: '/videos/rooms/posters/201.jpg',
    tiktokEmbed: `<blockquote class="tiktok-embed" cite="https://www.tiktok.com/@everyinn.home/video/7679381944097885461" data-video-id="7679381944097885461" style="max-width: 605px;min-width: 325px;" > <section> <a target="_blank" title="@everyinn.home" href="https://www.tiktok.com/@everyinn.home?refer=embed">@everyinn.home</a> Staycation duy nhất mình thấy vừa phơi đồ vừa có thể ngắm trọn view Landmark triệu đô. <a title="everyinn" target="_blank" href="https://www.tiktok.com/tag/everyinn?refer=embed">#EveryInn</a> <a title="selfcheckin" target="_blank" href="https://www.tiktok.com/tag/selfcheckin?refer=embed">#SelfCheckin</a> <a title="homestayphunhuan" target="_blank" href="https://www.tiktok.com/tag/homestayphunhuan?refer=embed">#homestayphunhuan</a> <a title="staycationsaigon" target="_blank" href="https://www.tiktok.com/tag/staycationsaigon?refer=embed">#staycationsaigon</a> <a title="nightvibes" target="_blank" href="https://www.tiktok.com/tag/nightvibes?refer=embed">#nightvibes</a> <a target="_blank" title="♬ son original - Pearlfection" href="https://www.tiktok.com/music/son-original-7529274421769472769?refer=embed">♬ son original - Pearlfection</a> </section> </blockquote>`,
  },

  {
    id: 'haven-301',
    class: 'Haven',
    priceClass: 'haven',
    roomNumber: '301',
    name: 'Haven 301',
    area: 16,
    guests: 2,
    bedType: 'Giường Đôi',
    floor: 3,
    shortDesc: 'Cao nhất dòng Haven — cách âm tốt nhất, view thoáng, giá vẫn hợp lý.',
    description: [
      'Haven 301 kết hợp được điểm mạnh của tầng cao (yên tĩnh, thoáng) với mức giá thân thiện của dòng Haven. Đây là lựa chọn được nhiều khách lựa chọn khi ở dài hơn 2 đêm.',
      'Cách Tân Sơn Nhất chỉ vài phút, nhưng khi đóng cửa phòng lại, bạn sẽ không biết mình đang ở trung tâm thành phố sôi động nhất Việt Nam.',
    ],
    amenities: [
      { icon: 'tv', label: 'Smart TV 55"' },
      { icon: 'wifi', label: 'Wifi tốc độ cao' },
      { icon: 'ac', label: 'Điều hoà inverter' },
      { icon: 'kettle', label: 'Ấm đun nước' },
      { icon: 'dryer', label: 'Máy sấy tóc' },
      { icon: 'bath', label: 'Nhà vệ sinh riêng bên trong' },
      { icon: 'bath', label: 'Dầu gội & Sữa tắm' },
      { icon: 'towel', label: 'Khăn tắm mới' },
      { icon: 'key', label: 'Tự nhận phòng 24/7' },
    ],
    images: makeImages(ROOM_IMAGES.r301),
    videoUrl: '/videos/rooms/301.mp4',
    videoPoster: '/videos/rooms/posters/301.jpg',
    tiktokEmbed: `<blockquote class="tiktok-embed" cite="https://www.tiktok.com/@everyinn.home/video/7673145147688832277" data-video-id="7673145147688832277" style="max-width: 605px;min-width: 325px;" > <section> <a target="_blank" title="@everyinn.home" href="https://www.tiktok.com/@everyinn.home?refer=embed">@everyinn.home</a> Homestay Phan Xích Long gần nhà ga, sân bay. Đi quận 1 chỉ cách 300m <a title="everyinnphanxichlong" target="_blank" href="https://www.tiktok.com/tag/everyinnphanxichlong?refer=embed">#EveryInnPhanXichLong</a> <a title="homestaysg" target="_blank" href="https://www.tiktok.com/tag/homestaysg?refer=embed">#homestaysg</a> <a title="staycation" target="_blank" href="https://www.tiktok.com/tag/staycation?refer=embed">#staycation</a> <a title="homestayphunhuan" target="_blank" href="https://www.tiktok.com/tag/homestayphunhuan?refer=embed">#HomestayPhuNhuan</a> <a target="_blank" title="♬ nhạc nền - Nam Nhân - k." href="https://www.tiktok.com/music/nhạc-nền-Nam-Nhân-7423024568308189968?refer=embed">♬ nhạc nền - Nam Nhân - k.</a> </section> </blockquote>`,
  },
];

// ── Helpers ───────────────────────────────────────────────────
export const getRoomById = (id: string) => ROOMS.find((r) => r.id === id) ?? null;
export const getRoomsByClass = (cls: string) => ROOMS.filter((r) => r.class === cls);
export const ROOM_CLASSES = ['Signature', 'Haven'];
