"use client";

import { useParams } from "next/navigation";
import { EventCheckIn } from "@/features/tickets/event-check-in";

export default function EventCheckInPage() {
  const params = useParams();
  return <EventCheckIn productId={Number(params.productId)} />;
}
