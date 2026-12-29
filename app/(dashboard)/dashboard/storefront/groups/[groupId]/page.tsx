"use client";

import { useParams } from "next/navigation";
import { GroupOrderDetail } from "@/features/group-orders/group-order-detail";

export default function GroupOrderDetailPage() {
  const params = useParams();
  return <GroupOrderDetail groupId={Number(params.groupId)} />;
}
