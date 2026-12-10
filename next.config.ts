import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	turbopack: {
		root: path.resolve(__dirname),
	},
	// PTN-P: private surfaces — never indexed, never cached (pages also carry robots noindex metadata)
	async headers() {
		const priv = [
			{ key: "X-Robots-Tag", value: "noindex, nofollow" },
			{ key: "Cache-Control", value: "private, no-store" },
			{ key: "Referrer-Policy", value: "no-referrer" },
		];
		return [
			{ source: "/partner", headers: priv },
			{ source: "/partner/:path*", headers: priv },
			{ source: "/nhan-phong/:path*", headers: priv },
			{ source: "/api/partner/:path*", headers: priv },
			{ source: "/api/checkin-key/:path*", headers: priv },
		];
	},
	images: {
		remotePatterns: [
			{
				protocol: 'https',
				hostname: 'res.cloudinary.com',
				pathname: '/everyinn/**',
			},
		],
	},
};

export default nextConfig;

// added by create cloudflare to enable calling `getCloudflareContext()` in `next dev`
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
