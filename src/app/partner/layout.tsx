import type { Metadata } from "next";

// PTN-P: the partner channel is a private link — never indexed, never leaks through Referer
export const metadata: Metadata = { title: "Đối tác | Every Inn", robots: { index: false, follow: false, nocache: true }, referrer: "no-referrer" };

export default function PartnerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
