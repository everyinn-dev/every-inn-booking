import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import CheckinKeyPage from "@/components/checkin/CheckinKeyPage";
import { checkinKeyEnabled } from "@/lib/server/channels/partner";

export const dynamic = "force-dynamic";
// the key is a capability: never index, never leak through Referer
export const metadata: Metadata = { title: "Nhận phòng | Every Inn", robots: { index: false, follow: false, nocache: true }, referrer: "no-referrer" };

/** PTN-P /nhan-phong/<key> — the check-in page a partner sends to its guest (guide + codes, never prices). */
export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  if (!(await checkinKeyEnabled())) notFound();
  const { key } = await params;
  if (!/^[A-Za-z0-9_-]{22}$/.test(key)) notFound();
  return (
    <>
      <Header showSelfBooking={false} />
      <CheckinKeyPage checkinKey={key} />
    </>
  );
}
