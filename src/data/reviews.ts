/**
 * Curated Google Maps reviews shown on the home page (hand-picked, not live).
 * Source: https://maps.app.goo.gl/KT6uebooCtsLT2dy7 — update rating/count when it changes.
 * Photos live in /public/reviews (downloaded copies; never hotlink googleusercontent).
 * Text is verbatim from the reviewer.
 */
export interface GoogleReview {
  name: string;
  stars: 5;
  text: string;
  photos: string[];
}

// MANUAL values, not realtime. `rating` drives the number, the partial-fill stars and the
// AggregateRating JSON-LD (HotelSchema); update rating/count together, then deploy.
export const GOOGLE_REVIEWS_SOURCE = {
  rating: 5.0,
  count: 31,
  url: 'https://maps.app.goo.gl/KT6uebooCtsLT2dy7',
} as const;

export const GOOGLE_REVIEWS: GoogleReview[] = [
  {
    name: 'dung phương',
    stars: 5,
    text:
      'Mình book home này khá ngẫu hứng qua Instagram thôi, nhưng đến nơi thì thật sự rất ưng. Phòng sạch sẽ, xinh y như hình, không gian thoải mái và tạo cảm giác rất dễ chịu.\n\nĐiểm mình thích nhất là admin và chủ home cực kỳ dễ thương, nhiệt tình, hỗ trợ nhanh và thân thiện nên trải nghiệm càng trọn vẹn hơn.\n\nTrộm vía tìm được một chỗ ở đáng yêu như vậy. Chắc chắn sẽ quay lại nếu có dịp! 🤍',
    photos: ['/reviews/dung-phuong-1.jpg', '/reviews/dung-phuong-2.jpg'],
  },
  {
    name: 'Ánh cEm',
    stars: 5,
    text:
      'Book bừa home trên ig sợ scam mà trúng ngay secret. 1 chiếc airbnb mới, sạch sẽ, admin nhiệt tình, tự check-in nhưng vẫn được hỗ trợ mang hành lý lên lầu vì thang bộ ấy. Điều hoà mát, máy chiếu nét, chăn ga thơm, dễ ngủ lắm🤣 Tiện đi lại, nhà trong hẻm nên không tiện ô tô vào thôi chứ xe máy vô tư. Sẽ qlai nếu có dịp vô SG',
    photos: ['/reviews/anh-cem-1.jpg', '/reviews/anh-cem-2.jpg'],
  },
  {
    name: 'Dánh Dánh',
    stars: 5,
    text:
      'mấy bà coi cái home nè, chỗ này giúp tui đẻ ra mấy tấm hình peak vi ci eo, chủ home siu nhiệt tình nha, ko có gì phải chê 🥹',
    photos: ['/reviews/danh-danh-1.jpg', '/reviews/danh-danh-2.jpg'],
  },
  {
    name: 'Hy Hoàng',
    stars: 5,
    text: 'Cái home peak vãi chưởng =)))) admin hơi bị cute, chủ home cũng nhiệt tình nữa, service tận răng ❤️',
    photos: ['/reviews/hy-hoang-1.jpg', '/reviews/hy-hoang-2.jpg'],
  },
  {
    name: 'Hà Đinh',
    stars: 5,
    text:
      'Phòng 301 ở tầng 3 nên hồi đầu mình hơi ngại đi leo cao nhưng cầu thang cũng dễ đi và anh chủ hỗ trợ khiêng vali nhiệt tình, phòng có bàn cao làm việc ok',
    photos: ['/reviews/ha-dinh-1.jpg', '/reviews/ha-dinh-2.jpg'],
  },
  {
    name: 'Hạ Nắng',
    stars: 5,
    text:
      'Chiếc home mới xinh iu làm sao! Phòng sạch, thơm, đủ đồ dùng, mạng mạnh, admin siêu nhiệt tình và hỗ trợ khách lun nàaa. Nhất định mình sẽ ghé lại!',
    photos: ['/reviews/ha-nang-1.jpg'],
  },
];

/**
 * Reviews per branch (room pages show the reviews of the room's own branch).
 * Cầm Bá Thước is new: add its curated reviews + rating/count here once guests leave them on Google Maps
 * (photos in /public/reviews/cbt/…). While `reviews` is empty its pages show a "chi nhánh mới" card and the
 * Nguyễn Công Hoan reviews, clearly labelled as such.
 */
export interface BranchReviews {
  branchName: string;
  source: { rating: number | null; count: number; url: string };
  reviews: GoogleReview[];
  /** shown under the heading (e.g. reviews written before a rename / merger) */
  note?: string;
}

/**
 * Every Inn Cầm Bá Thước — Google Maps place 0xe86325c0ccfb2f90 (formerly "Manor Staycation & Home", merged into
 * Every Inn in 2026). Hand-picked from the Business Profile on 2026-12-01: 4,8★ / 35 reviews. Text verbatim; photos
 * are downloaded copies (900×900, owner asked 2026-12-01) in /public/reviews/cbt — never hotlink googleusercontent.
 */
export const CBT_REVIEWS: GoogleReview[] = [
  {
    name: 'Thư Bùi',
    stars: 5,
    text: 'Mình công tác nên chọn ở phòng nằm ở lầu 1, toilet hơi bé so với các phòng còn lại nhưng sạch sẽ vô cùng luôn á, bếp núc đầy đủ xịn cực, máy chiếu nét xịn nhaa',
    photos: ['/reviews/cbt/thu-bui-2.jpg', '/reviews/cbt/thu-bui-1.jpg'],
  },
  {
    name: 'Vi Hà',
    stars: 5,
    text: 'Mình vs ny lên SG chơi vô tình biết đến chỗ này, ko gian sáng sủa bài trí decor đẹp, có máy chiếu bếp nấu các thứ đầy đủ, WC hơi bé nma với nhu cầu của mình thì ko vấn đề gì. Mở ngăn bếp thấy chủ home có vẻ OCD giúng mình :))))) nchung khá ưng & sẽ quay lại',
    photos: ['/reviews/cbt/vi-ha-1.jpg', '/reviews/cbt/vi-ha-2.jpg'],
  },
  {
    name: 'Thanh Mai',
    stars: 5,
    text: 'Cái home này nó chill nó sang mà nó privite xĩu 🥹 Phòng đầy đủ tiện nghi từ bếp đến máy chiếu, phòng thì thơmm. Bồ tui mê chỗ này roài đó nha home',
    photos: ['/reviews/cbt/thanh-mai-1.jpg'],
  },
  {
    name: 'Thanh Ngoc Tran',
    stars: 5,
    text: 'Home xinh yêu lắm mấy mom ơi, sạch sẽ với dịch vụ oke lắm. Mình thích nhất bé mèo siêu dth ở đây.',
    photos: ['/reviews/cbt/thanh-ngoc-tran-1.jpg'],
  },
  {
    name: 'Thuy Trang Nguyen',
    stars: 5,
    text: 'Manor không làm mình thất vọng chút nào 🌹. Khu vực ở gần khu Phan Xích Long ăn uống cafe siêu tiện, phòng rộng rãi và thoáng. Có bé mèo lễ tân thân thiện cute vô cùng 🫶🏻',
    photos: [],
  },
  {
    name: 'Tâm Như Nguyễn Hữu',
    stars: 5,
    text: 'Phòng xinh, mới và sạch sẽ lắmmm. Mình giới thiệu bạn bè tới ai cũng ưng hehe. Có dịp sẽ quay lại <3',
    photos: [],
  },
];

/** Shown wherever Google may still show the old name (map card, reviews). */
export const CBT_MERGER_NOTE =
  'Manor Staycation & Home đã sáp nhập vào Every Inn — Google có thể còn hiển thị tên cũ “Manor” và các đánh giá trước sáp nhập.';

export const REVIEWS_BY_BRANCH: Record<string, BranchReviews> = {
  'prop-01': { branchName: 'Every Inn Nguyễn Công Hoan', source: GOOGLE_REVIEWS_SOURCE, reviews: GOOGLE_REVIEWS },
  'prop-02': {
    branchName: 'Every Inn Cầm Bá Thước',
    source: { rating: 4.8, count: 35, url: 'https://maps.app.goo.gl/9tfvsXeN24cdWY9v9' },
    reviews: CBT_REVIEWS,
    note: CBT_MERGER_NOTE,
  },
};
