import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";
import "./booking.css";
import "./season-christmas.css"; // SEASON: inert unless <html data-season="christmas">
import HotelSchema from "../components/HotelSchema";
import ScrollToTop from "../components/ScrollToTop";
import SeasonLayer from "../components/season/SeasonLayer"; // SEASON
import { activeSeason } from "../data/season"; // SEASON

const beVietnamPro = Be_Vietnam_Pro({
	variable: "--font",
	subsets: ["vietnamese", "latin"],
	weight: ["300", "400", "500", "600", "700"],
	display: "swap",
});

export const metadata: Metadata = {
	metadataBase: new URL("https://everyinn.vn"),
	alternates: {
		canonical: "/",
	},
	title: "Every Inn | Khách sạn & căn hộ trung tâm – Phan Xích Long, sát Quận 1, sân bay 15 phút",
	description: "Every Inn – khách sạn và căn hộ trung tâm, ngay khu Phan Xích Long, sát Quận 1 – Tân Định, đi sân bay chỉ 15 phút. Every Inn Nguyễn Công Hoan, tự nhận phòng 24/7. Combo 3H, Qua đêm, Phòng ngày.",
	keywords: "every inn, khách sạn phan xích long, căn hộ phan xích long, khách sạn trung tâm phú nhuận, khách sạn gần quận 1, khách sạn gần tân định, gần sân bay tân sơn nhất, every inn nguyễn công hoan, căn hộ ngắn hạn sài gòn, tự nhận phòng 24/7, combo 3h qua đêm phòng ngày, haven signature",
	icons: {
		icon: [
			{ url: "/favicon.ico" },
			{ url: "/icon.png", type: "image/png" },
		],
		shortcut: "/favicon.ico",
		apple: "/apple-touch-icon.png",
	},
	robots: {
		index: true,
		follow: true,
		googleBot: {
			index: true,
			follow: true,
			"max-video-preview": -1,
			"max-image-preview": "large",
			"max-snippet": -1,
		},
	},
	openGraph: {
		type: "website",
		title: "Every Inn | Hotels, Homes and Everything In",
		description: "Khách sạn và căn hộ trung tâm, ngay khu Phan Xích Long, sát Quận 1 – Tân Định, đi sân bay chỉ 15 phút. Tự nhận phòng 24/7. Combo 3H, Qua đêm, Phòng ngày.",
		url: "https://everyinn.vn/",
		images: [
			{
				url: "https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1200,h_630,q_80,f_auto/v1785586726/20_sc3x5z.jpg",
				width: 1200,
				height: 630,
				alt: "Every Inn – Phòng Signature 102, Nguyễn Công Hoan",
			},
		],
		locale: "vi_VN",
		siteName: "Every Inn",
	},
	twitter: {
		card: "summary_large_image",
		title: "Every Inn | Khách sạn & căn hộ trung tâm – Phan Xích Long, TP.HCM",
		description: "Khách sạn và căn hộ trung tâm, ngay khu Phan Xích Long, sát Quận 1 – Tân Định, đi sân bay chỉ 15 phút. Tự nhận phòng 24/7.",
		images: ["https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1200,h_630,q_80,f_auto/v1785586726/20_sc3x5z.jpg"],
	},
	other: {
		"geo.region": "VN-SG",
		"geo.placename": "Ho Chi Minh City",
		"geo.position": "10.7998889;106.6863418",
		ICBM: "10.7998889, 106.6863418",
	},
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="vi" data-season={activeSeason() ?? undefined}>
			<head>
				<link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
				<link rel="dns-prefetch" href="https://res.cloudinary.com" />
				<link
					rel="preload"
					as="image"
					href="https://res.cloudinary.com/everyinn/image/upload/c_fill,w_1200,h_800,q_80,f_auto/v1785586463/36_iwxmar.jpg"
					fetchPriority="high"
				/>
				<HotelSchema />
			</head>
			<body
				className={`${beVietnamPro.variable} antialiased`}
			>
				{children}
				<ScrollToTop />
				<SeasonLayer /> {/* SEASON */}
			</body>
		</html>
	);
}
