import type { Metadata } from "next";

import { RepeatManage } from "./repeat-manage";

type RouteProps = { params: Promise<{ token: string }> };

export const metadata: Metadata = {
  title: "Repeat order",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function RepeatOrderPage({ params }: RouteProps) {
  const { token } = await params;
  return <RepeatManage token={token} />;
}
