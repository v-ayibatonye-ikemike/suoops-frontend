import type { Metadata } from "next";

import { RiderView } from "./rider-view";

type RouteProps = { params: Promise<{ token: string }> };

export const metadata: Metadata = { title: "Delivery", robots: { index: false, follow: false } };

export default async function RidePage({ params }: RouteProps) {
  const { token } = await params;
  return <RiderView token={token} />;
}
