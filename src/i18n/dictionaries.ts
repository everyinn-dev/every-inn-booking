import type { PremierFeature } from "@/data/premierRooms";
import type { SupportedLocale } from "./locales";

export interface FaqItem {
  question: string;
  answer: string;
}

export interface PolicySection {
  title: string;
  items: string[];
}

export interface RoomTranslation {
  bedType: string;
  shortDesc: string;
  description: string[];
  amenities: string[];
}

export interface PremierRoomTranslation {
  guestsLabel: string;
  kitchen: string;
  signature: { label: string; note?: string }[];
  shortDesc: string;
  description: string[];
}

export interface LocaleDictionary {
  meta: {
    homeTitle: string;
    homeDescription: string;
    homeOgTitle: string;
    homeOgDescription: string;
    notFoundTitle: string;
    policyTitle: string;
    policyDescription: string;
  };
  nav: {
    rooms: string;
    location: string;
    pricing: string;
    policy: string;
    homeAria: string;
    openMenu: string;
    closeMenu: string;
    callAria: string;
    langButtonAria: string;
    mobileClassBarLabel: string;
    mobileClassBarAria: string;
  };
  hero: {
    tagline: string;
    srSubtitle: string;
    subtitle: string;
    viewRoomsAndRates: string;
    viewLocation: string;
    viewPricing: string;
    exploreRooms: string;
    imgAlt: string;
  };
  promos: {
    sectionHeading: string;
    fromDate: string;
    untilDate: string;
    upcoming: string;
    lastDay: string;
    daysLeft: (n: number) => string;
    viewTerms: string;
    noteWebOn: string;
    noteWebOff: string;
    defaultCardTitle: string;
    termsClose: string;
    termsFooter: string;
  };
  rooms: {
    sectionHeading: string;
    brandPitch: string;
    threeClasses: string;
    twoClasses: string;
    popularBadge: string;
    newBranchBadge: string;
    signatureTagline: string;
    signaturePillars: string[];
    havenTagline: string;
    havenPillars: string[];
    premierTagline: string;
    premierPillars: string[];
    premierCommonTitle: string;
    premierCommon: PremierFeature[];
    premierHighlights: PremierFeature[];
    premierPerk: { title: string; text: string; note: string };
    premierLocation: PremierFeature[];
    branchAddresses: Record<string, { name: string; short: string; street: string; address: string; mapNote?: string }>;
    floorLabel: (floor: number) => string;
    guestsLabel: (n: number) => string;
    fromPrefix: string;
    perNightSuffix: string;
    viewRoomCta: string;
    roomTranslations: Record<string, RoomTranslation>;
    premierTranslations: Record<string, PremierRoomTranslation>;
  };
  perks: {
    sectionAria: string;
    cards: { title: string; bullets: string[] }[];
    directCtaLead: string;
    callButton: (hotline: string) => string;
  };
  detail: {
    breadcrumbAria: string;
    breadcrumbHome: string;
    roomDescription: string;
    roomAmenities: string;
    roomHighlights: (roomNumber: string) => string;
    premierCommonAmenities: string;
    whereYouStay: string;
    relatedClassRooms: (cls: string) => string;
    otherPremierStudios: string;
    getDirections: string;
  };
  pricePanel: {
    dailyStayBadge: string;
    nightUnit: string;
    totalUnit: string;
    checkinLabel: string;
    checkoutLabel: string;
    guestsLabel: string;
    guestCount: (n: number) => string;
    selectDatesHint: string;
    contactForQuoteHint: string;
    holidayIncluded: string;
    extraGuestsLine: (count: number) => string;
    nightsLine: (nights: number, rateText: string) => string;
    appliedNightsSub: (applied: number, total: number) => string;
    totalAfterPromo: string;
    estimatedTotal: string;
    promoKicker: string;
    viewDetails: string;
    bookPromoLead: string;
    bookTitle: string;
    systemPriceNote: string;
    quoteFallbackNote: string;
    primaryWhatsappCta: string;
    directCallPrefix: string;
    extraGuestRule: (fromGuest: number, feeText: string) => string;
    selfCheckinNote: string;
    mobileViewPriceCta: string;
    mobilePromoChip: string;
    priceNotesAsk: string;
    priceNotesInvoice: string;
    coverageAll: string;
    coveragePartial: (applied: number, total: number) => string;
  };
  reviews: {
    kicker: string;
    homeHeading: string;
    branchHeading: (branchName: string) => string;
    basedOn: (count: number) => string;
    viewOnMaps: string;
  };
  location: {
    twoBranchesHeading: string;
    oneBranchHeading: string;
    selectBranchAria: string;
  };
  faq: {
    heading: string;
    subheading: string;
    items: FaqItem[];
  };
  policy: {
    heading: string;
    subheading: string;
    backHome: string;
    sections: PolicySection[];
  };
  footer: {
    tapToCall: string;
    policyLink: string;
  };
}

const EN_AMENITIES_COMMON = {
  projector80: '80" Full HD Cinema Projector',
  smartTv: "Smart TV (Netflix & YouTube)",
  smartTv55: '55" Smart TV (Netflix & YouTube)',
  wifi: "High-Speed Wi-Fi",
  ac: "Inverter Air Conditioning",
  fridge: "Mini Fridge",
  microwave: "Microwave",
  kettle: "Electric Kettle",
  dryer: "Hair Dryer",
  bath: "Private En-Suite Bathroom",
  toiletries: "Body Wash & Shampoo Provided",
  towels: "Fresh Bath Towels",
  checkin: "24/7 Smart-Lock Self Check-in",
};

export const DICTIONARIES: Record<SupportedLocale, LocaleDictionary> = {
  vi: {
    meta: {
      homeTitle: "Every Inn | Khách sạn & căn hộ trung tâm – Phan Xích Long, sát Quận 1, sân bay 15 phút",
      homeDescription:
        "Every Inn – khách sạn và căn hộ trung tâm, ngay khu Phan Xích Long, sát Quận 1 – Tân Định (5 phút), ga Metro Ba Son (~10 phút), đi sân bay chỉ 15 phút. Tự nhận phòng 24/7, giặt sấy & gửi xe máy miễn phí.",
      homeOgTitle: "Every Inn Saigon | Homestay, Apartel & Co-Living Space",
      homeOgDescription:
        "Khách sạn và căn hộ trung tâm, ngay khu Phan Xích Long, 5 phút qua Tân Định Quận 1, ~10 phút ga Metro Ba Son, đi sân bay ~15 phút. Tự nhận phòng 24/7, giặt sấy & gửi xe máy miễn phí.",
      notFoundTitle: "Không tìm thấy phòng | Every Inn",
      policyTitle: "Chính sách lưu trú, thanh toán & bảo mật | Every Inn",
      policyDescription:
        "Quy định giờ nhận trả phòng (15:00 – 12:00), chính sách đặt cọc, đổi lịch, hoàn huỷ, khai báo lưu trú và chính sách bảo mật thông tin tại hệ thống Every Inn TP.HCM.",
    },
    nav: {
      rooms: "Hạng phòng",
      location: "Vị trí",
      pricing: "Bảng giá",
      policy: "Chính sách",
      homeAria: "Every Inn – Trang chủ",
      openMenu: "Mở menu",
      closeMenu: "Đóng menu",
      callAria: "Gọi Every Inn",
      langButtonAria: "Chọn ngôn ngữ",
      mobileClassBarLabel: "Hạng phòng",
      mobileClassBarAria: "Điều hướng nhanh hạng phòng",
    },
    hero: {
      tagline: "Hotels · Homes · Everything In",
      srSubtitle: " – Khách sạn & căn hộ trung tâm Phan Xích Long, sát Quận 1, TP.HCM",
      subtitle: "Một nơi để vừa hòa mình vào nhịp sống Sài Gòn, vừa giữ cho mình một góc bình yên riêng.",
      viewRoomsAndRates: "Xem phòng & giá",
      viewLocation: "Xem vị trí",
      viewPricing: "Xem bảng giá",
      exploreRooms: "Khám phá phòng",
      imgAlt: "Every Inn – Phòng Signature 102, Nguyễn Công Hoan",
    },
    promos: {
      sectionHeading: "Ưu đãi đang diễn ra",
      fromDate: "từ",
      untilDate: "đến hết",
      upcoming: "Sắp diễn ra",
      lastDay: "Hôm nay là ngày cuối",
      daysLeft: (n) => `Còn ${n} ngày`,
      viewTerms: "Xem điều khoản",
      noteWebOn: "Ưu đãi được hệ thống tự tính trên giá phòng khi xem, đặt trực tuyến hoặc khi Home báo giá.",
      noteWebOff: "Giá hệ thống tự tính theo ưu đãi khi xem từng phòng — hãy liên hệ Home để kiểm tra lịch trống và giá chính xác nhé.",
      defaultCardTitle: "Ưu đãi trực tiếp",
      termsClose: "Đóng",
      termsFooter: "Giá cuối cùng do hệ thống tính khi đặt phòng hoặc khi Home báo giá.",
    },
    rooms: {
      sectionHeading: "Lựa chọn Hạng phòng dành cho bạn",
      brandPitch:
        "Khách sạn và căn hộ trung tâm, ngay khu Phan Xích Long, sát Quận 1 – Tân Định (5 phút), ga Metro Ba Son (~10 phút), đi sân bay chỉ 15 phút.",
      threeClasses: "Ba hạng phòng tại hai chi nhánh cho mọi nhu cầu lưu trú.",
      twoClasses: "Hai hạng phòng cho mọi nhu cầu lưu trú.",
      popularBadge: "Phổ biến nhất",
      newBranchBadge: "Chi nhánh mới",
      signatureTagline:
        "Không gian boutique cao cấp, cửa sổ / ban công thoáng đón sáng tự nhiên — lý tưởng cho Staycation cặp đôi & cuối tuần.",
      signaturePillars: [
        "Staycation cặp đôi & cuối tuần",
        'Máy chiếu 80" Full HD (102, 302) / Smart TV (202)',
        "Ô tô đón trả đầu hẻm (~30m)",
        "Gửi xe máy miễn phí trong sảnh",
      ],
      havenTagline: "Phòng riêng gọn gàng, sạch đẹp, tiết kiệm — đủ tiện nghi cho mọi hành trình ngắn ngày hoặc công tác.",
      havenPillars: [
        "Phòng riêng sạch đẹp, giá mềm",
        "Tự check-in 24/7 có quản gia hỗ trợ",
        "Ô tô đón trả đầu hẻm (~30m)",
        "Gửi xe máy miễn phí trong sảnh",
      ],
      premierTagline: "Studio 35–40 m² riêng tư, có bếp và máy chiếu 100 inch.",
      premierPillars: [
        "Co-Living & Digital Nomad · Wi-Fi riêng từng phòng",
        'Studio 35–40 m² bếp riêng · Máy chiếu 100" Full HD',
        "Thuê tuần & tháng trọn gói (bao điện nước, giặt sấy, dọn phòng mỗi tuần)",
      ],
      premierCommonTitle: "Mọi studio Premier đều có",
      premierCommon: [
        { icon: "projector", label: 'Máy chiếu 100" Full HD' },
        { icon: "microwave", label: "Lò vi sóng" },
        { icon: "hood", label: "Máy hút mùi" },
        { icon: "wifi", label: "Wifi riêng từng phòng" },
        { icon: "wardrobe", label: "Tủ quần áo" },
        { icon: "table", label: "Bàn ghế cao" },
        { icon: "mirror", label: "Gương toàn thân" },
        { icon: "street", label: "View đường phố" },
      ],
      premierHighlights: [
        { icon: "car", label: "Ô tô đón tận cửa" },
        { icon: "parking", label: "Bãi đỗ ô tô sát nhà (có phí)" },
        { icon: "kitchen", label: "Phòng rộng thoáng, có bếp" },
      ],
      premierPerk: {
        title: "Đặc quyền Premier khi đặt theo ngày",
        text: "Check-in sớm hoặc check-out muộn tối đa 2 giờ, miễn phí.",
        note: "Báo Home trước ít nhất 1 đêm · tuỳ phòng trống · không áp dụng combo giờ và qua đêm.",
      },
      premierLocation: [
        { icon: "pin", label: "5 phút Tân Định (Quận 1)" },
        { icon: "street", label: "~10 phút ga Metro Ba Son" },
        { icon: "plane", label: "~15 phút sân bay Tân Sơn Nhất" },
        { icon: "car", label: "Ô tô đón tận cửa" },
      ],
      branchAddresses: {
        "prop-01": {
          name: "Every Inn Nguyễn Công Hoan",
          short: "Nguyễn Công Hoan",
          street: "69/24L1 Nguyễn Công Hoan",
          address: "69/24L1 Nguyễn Công Hoan, Phường Cầu Kiệu (Quận Phú Nhuận cũ), Thành phố Hồ Chí Minh.",
        },
        "prop-02": {
          name: "Every Inn Cầm Bá Thước",
          short: "Cầm Bá Thước",
          street: "34 Cầm Bá Thước",
          address: "34 Cầm Bá Thước, Phường Cầu Kiệu (Quận Phú Nhuận cũ), Thành phố Hồ Chí Minh.",
          mapNote:
            "Bản đồ có thể còn hiện tên cũ “Manor Staycation & Home” — Manor đã sáp nhập vào Every Inn, cùng địa chỉ 34 Cầm Bá Thước.",
        },
      },
      floorLabel: (floor) => `Tầng ${floor}`,
      guestsLabel: (n) => `${n} Khách`,
      fromPrefix: "Từ",
      perNightSuffix: "",
      viewRoomCta: "Xem phòng →",
      roomTranslations: {},
      premierTranslations: {},
    },
    perks: {
      sectionAria: "Tiện ích chung và chính sách đặt phòng trực tiếp",
      cards: [
        {
          title: "📍 Vị trí trung tâm chuẩn xác",
          bullets: [
            "5 phút tới Nhà thờ & Chợ Tân Định (Quận 1)",
            "~10 phút tới ga Metro Ba Son",
            "~15 phút tới sân bay Tân Sơn Nhất (SGN)",
            "Ngay khu phố ẩm thực Phan Xích Long",
          ],
        },
        {
          title: "✨ Tiện ích chung miễn phí (2 cơ sở)",
          bullets: [
            "Gửi xe máy miễn phí, an toàn trong sảnh nhà",
            "Tự check-in 24/7, luôn có quản gia hỗ trợ",
            "Giặt sấy tự phục vụ miễn phí (có sẵn nước giặt & xả)",
            "Gói tuần & tháng: bao điện nước, Wi-Fi tốc độ cao & dọn phòng hằng tuần",
          ],
        },
        {
          title: "💎 Chính sách đặt trực tiếp",
          bullets: [
            "Đặt trực tiếp luôn có chiết khấu tốt nhất trên giá niêm yết",
            "Giảm thêm 10% – 15% khi đặt nhiều đêm",
            "Ưu đãi công tác doanh nghiệp từ 20% (có xuất hoá đơn doanh nghiệp)",
            "Nhận phòng 15:00 · Trả phòng 12:00 (linh hoạt theo giờ / qua đêm)",
          ],
        },
      ],
      directCtaLead: "Liên hệ trực tiếp để kiểm tra phòng trống & nhận báo giá tuần/tháng hoặc nhiều đêm:",
      callButton: (hotline) => `Gọi ${hotline}`,
    },
    detail: {
      breadcrumbAria: "Đường dẫn trang",
      breadcrumbHome: "Trang chủ",
      roomDescription: "Mô tả phòng",
      roomAmenities: "Tiện nghi phòng",
      roomHighlights: (roomNumber) => `Điểm nổi bật của ${roomNumber}`,
      premierCommonAmenities: "Tiện nghi mọi studio Premier",
      whereYouStay: "Nơi bạn sẽ ở",
      relatedClassRooms: (cls) => `Phòng cùng hạng ${cls}`,
      otherPremierStudios: "Phòng Premier khác",
      getDirections: "Chỉ đường",
    },
    pricePanel: {
      dailyStayBadge: "Nhận phòng 15:00 · Trả phòng 12:00",
      nightUnit: "đêm",
      totalUnit: "tổng",
      checkinLabel: "Nhận phòng",
      checkoutLabel: "Trả phòng",
      guestsLabel: "Khách",
      guestCount: (n) => `${n} khách`,
      selectDatesHint: "Chọn thời gian để xem giá.",
      contactForQuoteHint: "Nhắn Home để được báo giá hình thức này.",
      holidayIncluded: "Đã gồm phụ thu lễ",
      extraGuestsLine: (count) => `Phụ thu ${count} khách thêm`,
      nightsLine: (nights, rateText) => `${rateText} × ${nights} đêm`,
      appliedNightsSub: (applied, total) => `Áp dụng ${applied}/${total} đêm`,
      totalAfterPromo: "Tổng sau ưu đãi",
      estimatedTotal: "Tổng tạm tính",
      promoKicker: "Ưu đãi",
      viewDetails: "Xem chi tiết",
      bookPromoLead: "Nhắn tin đặt ngay để giữ phòng với giá ưu đãi!",
      bookTitle: "Nhắn tin đặt phòng",
      systemPriceNote: "Giá hệ thống tự tính theo ưu đãi, hãy liên hệ Home để kiểm tra lịch trống và giá chính xác nhé.",
      quoteFallbackNote: "Hiện đang hiển thị giá niêm yết — hãy liên hệ Home để kiểm tra lịch trống và giá chính xác nhé.",
      primaryWhatsappCta: "Nhắn WhatsApp giữ phòng",
      directCallPrefix: "Gọi trực tiếp:",
      extraGuestRule: (fromGuest, feeText) => `Từ khách thứ ${fromGuest}: +${feeText}/khách`,
      selfCheckinNote: "Tự nhận phòng 24/7",
      mobileViewPriceCta: "Xem giá & ưu đãi",
      mobilePromoChip: "🎁 Có ưu đãi",
      priceNotesAsk:
        "*Đặt trực tiếp giá tốt nhất: giảm thêm 10% – 15% khi đặt nhiều đêm, ưu đãi gói dài hạn (tuần/tháng) & doanh nghiệp từ 20%",
      priceNotesInvoice: "Có xuất hoá đơn doanh nghiệp hoàn chỉnh",
      coverageAll: "Đủ điều kiện cho lịch đang chọn.",
      coveragePartial: (applied, total) => `Áp dụng cho ${applied}/${total} đêm trong lịch đang chọn.`,
    },
    reviews: {
      kicker: "Đánh giá từ Google",
      homeHeading: "Khách đã nói gì về Every Inn",
      branchHeading: (branchName) => `Khách nói gì về ${branchName}`,
      basedOn: (count) => `trên ${count} đánh giá`,
      viewOnMaps: "Xem trên Google Maps",
    },
    location: {
      twoBranchesHeading: "Hai chi nhánh ở trung tâm",
      oneBranchHeading: "Vị trí của chúng tôi",
      selectBranchAria: "Chọn chi nhánh",
    },
    faq: {
      heading: "Câu hỏi thường gặp",
      subheading: "Thông tin nhanh về nhận phòng, vị trí, chỗ gửi xe và chính sách lưu trú tại Every Inn.",
      items: [
        {
          question: "Every Inn có hỗ trợ tự nhận phòng 24/7 (Self Check-in) không?",
          answer:
            "Có. Cả hai cơ sở Every Inn đều dùng khóa thông minh (smart lock) để khách tự nhận phòng 24/7 và luôn có quản gia hỗ trợ trực tuyến. Khung giờ tiêu chuẩn Phòng Ngày là nhận phòng 15:00 – trả phòng 12:00 hôm sau.",
        },
        {
          question: "Từ Every Inn đi Quận 1, ga Metro Ba Son và sân bay Tân Sơn Nhất (SGN) mất bao lâu?",
          answer:
            "Every Inn nằm ngay khu phố ẩm thực Phan Xích Long: chỉ 5 phút tới Nhà thờ & Chợ Tân Định (Quận 1), khoảng 10 phút tới ga Metro Ba Son và khoảng 15 phút ra sân bay Tân Sơn Nhất (SGN).",
        },
        {
          question: "Chỗ gửi xe máy và đón trả ô tô tại 2 chi nhánh như thế nào?",
          answer:
            "Cả hai chi nhánh đều có chỗ gửi xe máy miễn phí, an toàn ngay trong sảnh nhà. Với ô tô: cơ sở Cầm Bá Thước (hạng Premier) ô tô đón tận cửa và có bãi đỗ ô tô sát nhà (có phí); cơ sở Nguyễn Công Hoan (hạng Signature & Haven) ô tô đón trả ngay đầu hẻm (~30m).",
        },
        {
          question: "Thuê theo nhiều đêm, theo tuần/tháng hoặc công tác doanh nghiệp có ưu đãi gì?",
          answer:
            "Đặt trực tiếp qua Zalo / WhatsApp / Hotline 0985 845 514 luôn hưởng chiết khấu tốt nhất: giảm thêm 10% – 15% khi ở nhiều đêm, gói tuần & tháng trọn gói (bao điện nước, Wi-Fi tốc độ cao, giặt sấy tự phục vụ miễn phí có sẵn nước giặt xả, dọn phòng hằng tuần) và ưu đãi doanh nghiệp từ 20% kèm xuất hoá đơn doanh nghiệp hoàn chỉnh.",
        },
        {
          question: "Chính sách thanh toán, đặt cọc và đổi ngày lưu trú ra sao?",
          answer:
            "Khách thanh toán 100% khi xác nhận giữ phòng (hoặc đặt cọc 50% đối với đơn đặt trước từ 5 ngày trở lên). Ngày thường được hỗ trợ đổi lịch miễn phí 1 lần khi báo trước tối thiểu 48 giờ (tuỳ tình trạng phòng trống).",
        },
      ],
    },
    policy: {
      heading: "Chính sách lưu trú, thanh toán & bảo mật",
      subheading: "Áp dụng tại hệ thống Every Inn Nguyễn Công Hoan & Every Inn Cầm Bá Thước (TP. Hồ Chí Minh).",
      backHome: "← Quay lại trang chủ",
      sections: [
        {
          title: "1. Giờ nhận phòng & trả phòng tiêu chuẩn",
          items: [
            "Phòng Ngày tiêu chuẩn: Nhận phòng từ 15:00 · Trả phòng trước 12:00 trưa hôm sau.",
            "Tự nhận phòng 24/7 qua hệ thống khóa mã số thông minh (mã cửa riêng cho từng đơn được gửi trước giờ nhận phòng) và luôn có quản gia hỗ trợ.",
            "Nhận phòng sớm hoặc trả phòng muộn tuỳ thuộc tình trạng phòng trống thực tế và áp dụng phụ thu theo biểu phí niêm yết của từng hạng phòng (riêng hạng Premier đặt theo ngày được ưu tiên hỗ trợ sớm/muộn tối đa 2 giờ miễn phí khi báo trước ít nhất 1 đêm và phòng trống).",
          ],
        },
        {
          title: "2. Thanh toán, đặt cọc & xuất hoá đơn",
          items: [
            "Phương thức thanh toán: Chuyển khoản ngân hàng (VietQR) hoặc tiền mặt.",
            "Để giữ phòng chắc chắn, quý khách thanh toán 100% giá trị đơn (hoặc đặt cọc 50% với các đơn đặt trước từ 5 ngày trở lên và hoàn tất phần còn lại trước khi nhận mã phòng).",
            "Every Inn hỗ trợ xuất hoá đơn doanh nghiệp (VAT) hoàn chỉnh theo yêu cầu công tác và lưu trú dài hạn.",
          ],
        },
        {
          title: "3. Chính sách đổi lịch & hoàn huỷ",
          items: [
            "Ngày thường: Hỗ trợ đổi ngày lưu trú miễn phí 01 lần khi thông báo trước giờ nhận phòng tối thiểu 48 giờ (áp dụng theo giá và lịch phòng trống tại thời điểm đổi).",
            "Báo huỷ hoặc thay đổi trong vòng 48 giờ trước giờ nhận phòng, hoặc không đến nhận phòng (No-show): khoản thanh toán/đặt cọc không hoàn lại do phòng đã được khoá lịch giữ riêng.",
            "Các giai đoạn Lễ, Tết và cao điểm: Đơn đặt phòng không áp dụng hoàn huỷ.",
          ],
        },
        {
          title: "4. Nội quy lưu trú & đăng ký tạm trú",
          items: [
            "Theo quy định pháp luật Việt Nam, tất cả khách lưu trú bắt buộc cung cấp ảnh CCCD / VNeID (khách Việt Nam) hoặc Hộ chiếu & thị thực hợp lệ (khách quốc tế) để Every Inn thực hiện khai báo tạm trú trực tuyến.",
            "Không hút thuốc lá trong phòng kín, không sử dụng chất cấm, không mang vật nuôi và giữ yên tĩnh chung sau 22:00.",
            "Số lượng khách lưu trú đúng theo tiêu chuẩn từng phòng (phát sinh khách thêm cần báo trước để sắp xếp và tính phụ thu theo quy định).",
          ],
        },
        {
          title: "5. Bảo mật thông tin & Cookie đo lường",
          items: [
            "Thông tin cá nhân và giấy tờ tùy thân của quý khách chỉ được sử dụng duy nhất cho mục đích xác nhận đặt phòng, cấp mã cửa bảo mật và khai báo lưu trú theo quy định pháp luật — tuyệt đối không chia sẻ cho bên thứ ba thương mại.",
            "Website sử dụng cookie kỹ thuật và thẻ đo lường chuyển đổi của Google (Google Ads / Google Analytics) trên các trang giới thiệu công khai nhằm cải thiện trải nghiệm và đo lường hiệu quả chiến dịch quảng cáo, không thu thập dữ liệu nhạy cảm của khách hàng.",
          ],
        },
      ],
    },
    footer: {
      tapToCall: "Bấm để gọi",
      policyLink: "Chính sách & Bảo mật",
    },
  },

  en: {
    meta: {
      homeTitle: "Every Inn Saigon | Serviced Studios, Boutique Hotel & Co-Living near District 1 (15 min SGN Airport)",
      homeDescription:
        "Boutique rooms & 35–40 m² private-kitchen studios in Phan Xich Long, Ho Chi Minh City — 5 mins to Tan Dinh (District 1), ~10 mins to Ba Son Metro, ~15 mins to Tan Son Nhat Airport (SGN). 24/7 self check-in, free laundry & motorbike parking.",
      homeOgTitle: "Every Inn Saigon | Boutique Studios, Hotel & Co-Living near District 1",
      homeOgDescription:
        "Central Saigon boutique rooms & serviced studios: 5 mins to District 1 (Tan Dinh), ~10 mins to Ba Son Metro, ~15 mins to SGN Airport. 24/7 smart-lock check-in, free laundry, weekly & monthly all-inclusive stays.",
      notFoundTitle: "Room Not Found | Every Inn Saigon",
      policyTitle: "Stay Policies, Booking Terms & Privacy | Every Inn Saigon",
      policyDescription:
        "Standard check-in (15:00) and check-out (12:00), deposit & rescheduling rules, passport temporary residence registration, and privacy policy at Every Inn Ho Chi Minh City.",
    },
    nav: {
      rooms: "Rooms",
      location: "Locations",
      pricing: "Rates",
      policy: "Policies",
      homeAria: "Every Inn – Home",
      openMenu: "Open menu",
      closeMenu: "Close menu",
      callAria: "Call Every Inn",
      langButtonAria: "Switch language",
      mobileClassBarLabel: "Rooms",
      mobileClassBarAria: "Quick room class navigation",
    },
    hero: {
      tagline: "Boutique Hotel · Serviced Studios · Co-Living",
      srSubtitle: " – Serviced Studios & Boutique Hotel in Phan Xich Long, 5 mins to District 1, Ho Chi Minh City",
      subtitle: "Your calm, private base in the heart of Saigon — steps from Phan Xich Long food street and 5 minutes to District 1.",
      viewRoomsAndRates: "Explore Rooms & Daily Rates",
      viewLocation: "View Locations",
      viewPricing: "View Daily Rates",
      exploreRooms: "Explore Rooms",
      imgAlt: "Every Inn Saigon – Signature 102 Room, Nguyen Cong Hoan",
    },
    promos: {
      sectionHeading: "Current Direct-Booking Offers",
      fromDate: "from",
      untilDate: "valid through",
      upcoming: "Upcoming",
      lastDay: "Ends today",
      daysLeft: (n) => `${n} days left`,
      viewTerms: "View terms",
      noteWebOn: "Direct discounts are automatically applied to daily room rates when checking dates.",
      noteWebOff: "Discounts are automatically calculated on daily room rates — message us on WhatsApp to confirm availability and exact total.",
      defaultCardTitle: "Direct Daily Stay Offer",
      termsClose: "Close",
      termsFooter: "Exact total is calculated automatically by our booking system when quoting your dates.",
    },
    rooms: {
      sectionHeading: "Choose Your Room Class",
      brandPitch:
        "Central boutique hotel & serviced studios in the Phan Xich Long dining district — 5 mins to Tan Dinh (District 1), ~10 mins to Ba Son Metro, and ~15 mins to Tan Son Nhat Airport (SGN).",
      threeClasses: "Three room classes across two central Saigon branches for nightly, weekly, and monthly stays.",
      twoClasses: "Two room classes in central Saigon for nightly and extended stays.",
      popularBadge: "Most Popular",
      newBranchBadge: "New Branch",
      signatureTagline:
        "Sunlit 24 m² boutique rooms with large windows or balcony — ideal for couples, weekend getaways, and multi-night stays.",
      signaturePillars: [
        "24 m² Boutique Stay · Large Windows",
        '80" Full HD Projector (102, 302) / Smart TV (202)',
        "Car drop-off at alley entrance (~30m)",
        "Free indoor motorbike parking",
      ],
      havenTagline: "Clean, quiet 16 m² private en-suite rooms — smart comfort for solo travelers, couples, and business trips.",
      havenPillars: [
        "16 m² Private En-Suite · Best Value",
        "24/7 Smart-Lock Check-in + Host Support",
        "Car drop-off at alley entrance (~30m)",
        "Free indoor motorbike parking",
      ],
      premierTagline: 'Spacious 35–40 m² serviced studios with private kitchen and 100" Full HD cinema projector.',
      premierPillars: [
        "Co-Living & Digital Nomad · Dedicated in-room Wi-Fi",
        '35–40 m² Private Kitchen Studio · 100" Full HD Projector',
        "All-inclusive Weekly & Monthly packages (utilities, free laundry & weekly cleaning)",
      ],
      premierCommonTitle: "Included in every Premier Studio",
      premierCommon: [
        { icon: "projector", label: '100" Full HD Projector' },
        { icon: "microwave", label: "Microwave" },
        { icon: "hood", label: "Kitchen Range Hood" },
        { icon: "wifi", label: "Dedicated In-Room Wi-Fi" },
        { icon: "wardrobe", label: "Full Wardrobe" },
        { icon: "table", label: "Dining / Work Table" },
        { icon: "mirror", label: "Full-Length Mirror" },
        { icon: "street", label: "Open Street View" },
      ],
      premierHighlights: [
        { icon: "car", label: "Doorstep car drop-off" },
        { icon: "parking", label: "Paid car lot right next door" },
        { icon: "kitchen", label: "Spacious studio with kitchen" },
      ],
      premierPerk: {
        title: "Premier Daily-Stay Privilege",
        text: "Complimentary early check-in or late check-out up to 2 hours.",
        note: "Request at least 1 night in advance · subject to room availability on daily stays (15:00 – 12:00).",
      },
      premierLocation: [
        { icon: "pin", label: "5 mins to Tan Dinh (District 1)" },
        { icon: "street", label: "~10 mins to Ba Son Metro" },
        { icon: "plane", label: "~15 mins to Tan Son Nhat Airport (SGN)" },
        { icon: "car", label: "Doorstep car pick-up & drop-off" },
      ],
      branchAddresses: {
        "prop-01": {
          name: "Every Inn Nguyễn Công Hoan",
          short: "Nguyễn Công Hoan",
          street: "69/24L1 Nguyen Cong Hoan",
          address: "69/24L1 Nguyen Cong Hoan, Cau Kieu Ward (former Phu Nhuan District), Ho Chi Minh City.",
        },
        "prop-02": {
          name: "Every Inn Cầm Bá Thước",
          short: "Cầm Bá Thước",
          street: "34 Cam Ba Thuoc",
          address: "34 Cam Ba Thuoc, Cau Kieu Ward (former Phu Nhuan District), Ho Chi Minh City.",
          mapNote:
            'Google Maps may still display our former name "Manor Staycation & Home" — Manor is now officially part of Every Inn at 34 Cam Ba Thuoc.',
        },
      },
      floorLabel: (floor) => `Floor ${floor}`,
      guestsLabel: (n) => `${n} Guests`,
      fromPrefix: "From",
      perNightSuffix: " / night",
      viewRoomCta: "View room →",
      roomTranslations: {
        "signature-102": {
          bedType: "Queen Bed",
          shortDesc: "1st-floor corner room with balcony & full-height windows bathed in morning light.",
          description: [
            "Signature 102 is a bright 1st-floor corner room featuring full-height windows welcoming natural daylight from two sides. Tucked inside a quiet lane off Nguyen Cong Hoan, it offers rare tranquility right in central Saigon.",
            'Thoughtfully designed with a plush Queen mattress, warm ambient lighting, and an 80" Full HD projector so you can genuinely unwind after exploring Ho Chi Minh City.',
          ],
          amenities: [
            EN_AMENITIES_COMMON.projector80,
            EN_AMENITIES_COMMON.wifi,
            EN_AMENITIES_COMMON.ac,
            EN_AMENITIES_COMMON.fridge,
            EN_AMENITIES_COMMON.microwave,
            EN_AMENITIES_COMMON.kettle,
            EN_AMENITIES_COMMON.dryer,
            EN_AMENITIES_COMMON.bath,
            EN_AMENITIES_COMMON.toiletries,
            EN_AMENITIES_COMMON.checkin,
          ],
        },
        "signature-202": {
          bedType: "Queen Bed",
          shortDesc: "2nd-floor airy front-facing room with wide window views — our most requested Signature stay.",
          description: [
            "Signature 202 sits on the 2nd floor with an expansive front-facing window catching morning sun and afternoon breezes. It is one of Every Inn's most sought-after rooms for its open feel and complete privacy.",
            "Every detail — from mattress firmness to warm reading lights — is tuned for restful sleep, whether you are staying a couple of nights or a full week.",
          ],
          amenities: [
            EN_AMENITIES_COMMON.smartTv,
            EN_AMENITIES_COMMON.wifi,
            EN_AMENITIES_COMMON.ac,
            EN_AMENITIES_COMMON.fridge,
            EN_AMENITIES_COMMON.microwave,
            EN_AMENITIES_COMMON.kettle,
            EN_AMENITIES_COMMON.dryer,
            EN_AMENITIES_COMMON.bath,
            EN_AMENITIES_COMMON.toiletries,
            EN_AMENITIES_COMMON.checkin,
          ],
        },
        "signature-302": {
          bedType: "Queen Bed",
          shortDesc: "Top-floor sanctuary with maximum quietness, sunlit window & 80\" Full HD projector.",
          description: [
            "Perched on the top (3rd) floor, Signature 302 delivers complete peace and quiet away from street noise — just natural morning light streaming across a calm, minimalist space.",
            "An ideal choice after a late-night arrival from Tan Son Nhat Airport (SGN) or for remote workers who value uninterrupted focus.",
          ],
          amenities: [
            EN_AMENITIES_COMMON.projector80,
            EN_AMENITIES_COMMON.wifi,
            EN_AMENITIES_COMMON.ac,
            EN_AMENITIES_COMMON.fridge,
            EN_AMENITIES_COMMON.microwave,
            EN_AMENITIES_COMMON.kettle,
            EN_AMENITIES_COMMON.dryer,
            EN_AMENITIES_COMMON.bath,
            EN_AMENITIES_COMMON.toiletries,
            EN_AMENITIES_COMMON.checkin,
          ],
        },
        "haven-101": {
          bedType: "Queen Bed",
          shortDesc: "Cozy, spotless 1st-floor private room — effortless access and great daily value.",
          description: [
            "Haven 101 is a smart, compact 16 m² private room on the 1st floor with everything you need and nothing superfluous — perfect when you want a spotless base 15 minutes from SGN Airport and 5 minutes from District 1.",
            "Deep-cleaned with 100% fresh linens between every stay, plus 24/7 smart-lock self check-in for late-night or early-morning flights.",
          ],
          amenities: [
            EN_AMENITIES_COMMON.smartTv,
            EN_AMENITIES_COMMON.wifi,
            EN_AMENITIES_COMMON.ac,
            EN_AMENITIES_COMMON.kettle,
            EN_AMENITIES_COMMON.dryer,
            EN_AMENITIES_COMMON.bath,
            EN_AMENITIES_COMMON.toiletries,
            EN_AMENITIES_COMMON.towels,
            EN_AMENITIES_COMMON.checkin,
          ],
        },
        "haven-201": {
          bedType: "Queen Bed",
          shortDesc: 'Quiet 2nd-floor room with soft daylight & 80" Full HD projector — ideal to recharge.',
          description: [
            "Located on the peaceful 2nd floor, Haven 201 pairs gentle natural light with an 80\" Full HD projector for cosy movie evenings.",
            "A favourite among returning Every Inn guests for its consistent calm and reliable Wi-Fi for remote work or city breaks.",
          ],
          amenities: [
            EN_AMENITIES_COMMON.projector80,
            EN_AMENITIES_COMMON.wifi,
            EN_AMENITIES_COMMON.ac,
            EN_AMENITIES_COMMON.kettle,
            EN_AMENITIES_COMMON.dryer,
            EN_AMENITIES_COMMON.bath,
            EN_AMENITIES_COMMON.toiletries,
            EN_AMENITIES_COMMON.towels,
            EN_AMENITIES_COMMON.checkin,
          ],
        },
        "haven-301": {
          bedType: "Queen Bed",
          shortDesc: 'Top-floor Haven room — quietest acoustic comfort, airy view & 55" Smart TV.',
          description: [
            "Haven 301 combines top-floor quietness and open views with Haven's approachable nightly rate — especially popular for stays of 3 nights or longer.",
            "Just ~15 minutes from Tan Son Nhat Airport, yet remarkably peaceful once you close the door.",
          ],
          amenities: [
            EN_AMENITIES_COMMON.smartTv55,
            EN_AMENITIES_COMMON.wifi,
            EN_AMENITIES_COMMON.ac,
            EN_AMENITIES_COMMON.kettle,
            EN_AMENITIES_COMMON.dryer,
            EN_AMENITIES_COMMON.bath,
            EN_AMENITIES_COMMON.toiletries,
            EN_AMENITIES_COMMON.towels,
            EN_AMENITIES_COMMON.checkin,
          ],
        },
      },
      premierTranslations: {
        s00: {
          guestsLabel: "2 guests",
          kitchen: "Private kitchen",
          signature: [
            { label: "1st Floor", note: "Easy step-free access" },
            { label: "Full-height window", note: "Sunlit window lounge seat" },
          ],
          shortDesc: '35 m² studio with sunlit full-height window, private kitchen & 100" Full HD projector.',
          description: [
            "Premier S00 is a bright 35 m² studio featuring a full-height window flooded with daylight, a plush bed, round dining/work table, and a fully equipped private kitchen.",
            'Draw the blackout curtains in the evening and switch on the 100" Full HD projector for your own private cinema.',
          ],
        },
        s01: {
          guestsLabel: "2 guests",
          kitchen: "Private kitchen",
          signature: [{ label: "Private balcony", note: "Breezy balcony for fresh air" }],
          shortDesc: '35 m² studio with private balcony, soothing sage palette, private kitchen & 100" projector.',
          description: [
            "Premier S01 offers 35 m² of calm living space with a private balcony, soft sage walls, and a bright windowside sofa.",
            'Equipped with a private kitchen, 100" Full HD projector, and dedicated in-room Wi-Fi — tailored for both city breaks and remote work stays.',
          ],
        },
        s02: {
          guestsLabel: "2 guests",
          kitchen: "Private kitchen",
          signature: [{ label: "Private balcony", note: "Upper-floor private balcony" }],
          shortDesc: "Bright 35 m² upper-floor studio with private balcony, dining table & full kitchen.",
          description: [
            "Premier S02 is a crisp, light-filled 35 m² studio featuring a private balcony, dining/work table, generous wardrobe, and private kitchen.",
            'Complete with a 100" Full HD projector and dedicated router for seamless video calls and extended weekly/monthly stays.',
          ],
        },
        s03: {
          guestsLabel: "2 guests",
          kitchen: "Separate kitchen",
          signature: [
            { label: "Air-conditioned glass conservatory", note: "Sunlit indoor greenery lounge" },
            { label: "1-Bedroom + separate kitchen", note: "Distinct sleeping & cooking zones" },
            { label: "City landmark view", note: "Open skyline outlook" },
          ],
          shortDesc: "40 m² 1-bedroom suite with separate kitchen, A/C glass garden lounge & skyline landmark view.",
          description: [
            "Our flagship 40 m² top-floor suite (S03) features a 1-bedroom layout with a separate kitchen, cosy lounge, and an air-conditioned glass garden conservatory filled with greenery and natural light.",
            "Enjoy open city landmark views — an unforgettable base for longer stays, digital nomads, or special occasions in Saigon.",
          ],
        },
      },
    },
    perks: {
      sectionAria: "Complimentary amenities and direct-booking benefits",
      cards: [
        {
          title: "📍 Verified Central Saigon Location",
          bullets: [
            "5 mins to Tan Dinh Church & Market (District 1)",
            "~10 mins to Ba Son Metro Station",
            "~15 mins to Tan Son Nhat International Airport (SGN)",
            "Right in the Phan Xich Long culinary & cafe neighbourhood",
          ],
        },
        {
          title: "✨ Free Shared Amenities (Both Branches)",
          bullets: [
            "Free secure indoor motorbike parking",
            "24/7 smart-lock self check-in with responsive English host support",
            "Free self-service washer & dryer (detergent & softener included)",
            "Weekly & monthly packages: electricity, water, dedicated Wi-Fi & weekly housekeeping included",
          ],
        },
        {
          title: "💎 Direct Daily-Stay Benefits",
          bullets: [
            "Best direct daily rate guaranteed (Check-in 15:00 · Check-out 12:00)",
            "Extra 10% – 15% off multi-night stays",
            "20%+ off weekly, monthly & corporate stays (official VAT company invoice available)",
            "Fast availability check & instant quote via WhatsApp",
          ],
        },
      ],
      directCtaLead: "Message us directly on WhatsApp to check room availability or request a multi-night / weekly / monthly quote:",
      callButton: (hotline) => `Call ${hotline}`,
    },
    detail: {
      breadcrumbAria: "Breadcrumb",
      breadcrumbHome: "Home",
      roomDescription: "About this room",
      roomAmenities: "Room amenities",
      roomHighlights: (roomNumber) => `${roomNumber} Highlights`,
      premierCommonAmenities: "Included in every Premier Studio",
      whereYouStay: "Where you'll stay",
      relatedClassRooms: (cls) => `Other ${cls} rooms`,
      otherPremierStudios: "Other Premier studios",
      getDirections: "Directions",
    },
    pricePanel: {
      dailyStayBadge: "Daily Stay · Check-in 15:00 – Check-out 12:00",
      nightUnit: "night",
      totalUnit: "total",
      checkinLabel: "Check-in",
      checkoutLabel: "Check-out",
      guestsLabel: "Guests",
      guestCount: (n) => (n === 1 ? "1 guest" : `${n} guests`),
      selectDatesHint: "Select check-in & check-out dates to see your rate.",
      contactForQuoteHint: "Message us on WhatsApp for a tailored quote.",
      holidayIncluded: "Includes holiday rate",
      extraGuestsLine: (count) => `Extra guest fee (+${count})`,
      nightsLine: (nights, rateText) => `${rateText} × ${nights} ${nights === 1 ? "night" : "nights"}`,
      appliedNightsSub: (applied, total) => `Applied to ${applied} of ${total} nights`,
      totalAfterPromo: "Total after discount",
      estimatedTotal: "Estimated total",
      promoKicker: "Direct Offer",
      viewDetails: "View details",
      bookPromoLead: "Message us on WhatsApp to lock in this discounted daily rate!",
      bookTitle: "Book Direct via Message",
      systemPriceNote: "Rates & direct discounts are calculated live by our system — message us on WhatsApp to confirm room availability.",
      quoteFallbackNote: "Showing standard daily list rate — message us on WhatsApp to check availability and active multi-night discounts.",
      primaryWhatsappCta: "Chat on WhatsApp to Book",
      directCallPrefix: "Call direct:",
      extraGuestRule: (fromGuest, feeText) => `From guest #${fromGuest}: +${feeText}/guest/night`,
      selfCheckinNote: "24/7 Smart-Lock Self Check-in (15:00 – 12:00)",
      mobileViewPriceCta: "Check dates & rates",
      mobilePromoChip: "🎁 Special offer",
      priceNotesAsk:
        "*Best direct rate: extra 10% – 15% off multi-night stays, and 20%+ off weekly/monthly & corporate stays",
      priceNotesInvoice: "Official company VAT tax invoice available",
      coverageAll: "Eligible for your selected stay dates.",
      coveragePartial: (applied, total) => `Applies to ${applied} of ${total} selected nights.`,
    },
    reviews: {
      kicker: "Google Reviews",
      homeHeading: "What Guests Say About Every Inn",
      branchHeading: (branchName) => `Guest Reviews for ${branchName}`,
      basedOn: (count) => `based on ${count} reviews`,
      viewOnMaps: "View on Google Maps",
    },
    location: {
      twoBranchesHeading: "Two Central Saigon Locations",
      oneBranchHeading: "Our Location",
      selectBranchAria: "Select branch",
    },
    faq: {
      heading: "Frequently Asked Questions",
      subheading: "Everything international travelers, digital nomads, and business guests ask before booking.",
      items: [
        {
          question: "How does 24/7 self check-in work for late-night flights from SGN Airport?",
          answer:
            "Both Every Inn branches use private smart-lock access codes so you can check in smoothly 24/7 — even after a midnight landing at Tan Son Nhat Airport (~15 minutes away by Grab/taxi). Standard daily stay hours are 15:00 check-in and 12:00 noon check-out, with English-speaking host support always available on WhatsApp.",
        },
        {
          question: "How far is Every Inn from District 1, Ba Son Metro, and Tan Son Nhat Airport (SGN)?",
          answer:
            "We are right in the vibrant Phan Xich Long dining & cafe neighbourhood: 5 minutes to Tan Dinh Church & Market (District 1), ~10 minutes to Ba Son Metro Station, and ~15 minutes to Tan Son Nhat International Airport (SGN).",
        },
        {
          question: "What is included in your weekly & monthly Co-Living / Digital Nomad stays?",
          answer:
            "Weekly and monthly packages (especially our 35–40 m² Premier Studios with private kitchens and dedicated in-room Wi-Fi routers) include electricity, water, high-speed Wi-Fi, free self-service laundry (washer, dryer & detergent provided), free indoor motorbike parking, and weekly housekeeping.",
        },
        {
          question: "Is car drop-off or parking available at the two branches?",
          answer:
            "Both branches offer free secure indoor motorbike parking. At Every Inn Cam Ba Thuoc (Premier Studios), cars/taxis drop off right at the front door with a paid car parking lot next door. At Every Inn Nguyen Cong Hoan (Signature & Haven), cars drop off at the quiet lane entrance (~30m walk).",
        },
        {
          question: "How do I book, pay, or request a company VAT invoice?",
          answer:
            "Message us on WhatsApp (+84 985 845 514) with your check-in and check-out dates for instant confirmation. Multi-night bookings save an extra 10–15%, corporate/extended stays save 20%+, and full company VAT invoices are available on request.",
        },
      ],
    },
    policy: {
      heading: "Stay Policies, Booking Terms & Privacy",
      subheading: "Applicable to Every Inn Nguyen Cong Hoan & Every Inn Cam Ba Thuoc (Ho Chi Minh City, Vietnam).",
      backHome: "← Back to Home",
      sections: [
        {
          title: "1. Check-in & Check-out Hours",
          items: [
            "Standard Daily Stay: Check-in from 15:00 · Check-out by 12:00 noon.",
            "24/7 Smart-Lock Self Check-in: Your private door access code and step-by-step arrival guide are sent prior to arrival, backed by responsive WhatsApp host support.",
            "Early check-in or late check-out is subject to availability and standard hourly add-on fees (Premier Studio daily guests enjoy up to 2 hours complimentary early check-in or late check-out when requested at least 1 night ahead, subject to availability).",
          ],
        },
        {
          title: "2. Payment, Deposits & Corporate Invoices",
          items: [
            "Reservations are confirmed upon 100% payment (or a 50% deposit for bookings made 5+ days in advance, with the remaining balance settled prior to check-in code release).",
            "Accepted payment methods: Bank transfer (VietQR) or cash; contact our team on WhatsApp for international payment assistance.",
            "Official Vietnamese corporate VAT invoices are available upon request.",
          ],
        },
        {
          title: "3. Rescheduling & Cancellation Policy",
          items: [
            "Regular days: Complimentary one-time date change when requested at least 48 hours before 15:00 check-in (subject to room availability and prevailing daily rates).",
            "Cancellations or changes within 48 hours of check-in, or no-shows, are non-refundable as the room has been exclusively held for your dates.",
            "Public Holidays & Lunar New Year (Tet) bookings are non-refundable.",
          ],
        },
        {
          title: "4. House Rules & Passport Registration",
          items: [
            "In accordance with Vietnamese hospitality law, all guests must provide a photo of a valid Passport & active Vietnam visa/entry stamp (or Vietnamese National ID) for mandatory online temporary residence registration.",
            "Strictly non-smoking indoors, no illegal substances, no pets, and quiet hours observed after 22:00.",
            "Registered occupancy must match your booking (additional guests require prior notice and applicable extra-guest fees where supported).",
          ],
        },
        {
          title: "5. Privacy & Measurement Cookies",
          items: [
            "Guest identity documents and contact details are used strictly for reservation confirmation, secure door-code delivery, and statutory residence registration — never sold or shared with third-party marketers.",
            "Our public marketing pages use essential cookies and Google measurement tags (Google Ads / Google Analytics) to measure campaign performance and improve user experience without collecting sensitive personal data.",
          ],
        },
      ],
    },
    footer: {
      tapToCall: "Tap to call",
      policyLink: "Stay Policies & Privacy",
    },
  },
};

export function getDictionary(locale: string): LocaleDictionary {
  return (DICTIONARIES as Record<string, LocaleDictionary>)[locale] ?? DICTIONARIES.vi;
}
