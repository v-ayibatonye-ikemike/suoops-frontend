"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { StayBookingDetail } from "@/features/stays/stay-booking-detail";

export default function StayBookingPage() {
  const params = useParams<{ id: string }>();
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/stays">← Stays</Link>
    <h1 className="text-2xl font-bold">Booking</h1>
    <StayBookingDetail id={Number(params?.id)} />
  </main>;
}
