"use client";

import { StaysNav } from "@/features/stays/stays-nav";
import { RoomBoard } from "@/features/stays/room-board";

export default function StayRoomsPage() {
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <StaysNav />
    <div>
      <h1 className="text-2xl font-bold">Rooms</h1>
      <p className="text-sm text-brand-textMuted">Tap a room to update it: dirty, cleaning, clean, ready or out of order.</p>
    </div>
    <RoomBoard />
  </main>;
}
