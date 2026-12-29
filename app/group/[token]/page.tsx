import type { Metadata } from "next";

import { GroupJoin } from "./group-join";

type RouteProps = { params: Promise<{ token: string }> };

export const metadata: Metadata = {
  title: "Group order",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function GroupOrderPage({ params }: RouteProps) {
  const { token } = await params;
  return <GroupJoin token={token} />;
}
