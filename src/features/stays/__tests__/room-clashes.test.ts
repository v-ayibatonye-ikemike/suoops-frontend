import { describe, expect, it } from "vitest";

import { roomClashes, stayNights } from "../booking-hotel";
import type { RoomBoard } from "../types";

const board = (date: string, rooms: Record<string, unknown>[]) => ({ date, units: [], rooms, counts: {} }) as unknown as RoomBoard;

describe("stayNights", () => {
  it("lists every night of the stay, not the check-out day", () => {
    expect(stayNights("2026-03-30", "2026-04-02")).toEqual(["2026-03-30", "2026-03-31", "2026-04-01"]);
    expect(stayNights("2026-04-02", "2026-04-02")).toEqual([]);
  });
});

describe("roomClashes", () => {
  it("flags a room taken on a later night of the stay", () => {
    const clashes = roomClashes([
      board("2026-04-01", [{ id: 1, status: "ready", occupant: null }, { id: 2, status: "ready", occupant: null }]),
      board("2026-04-02", [{ id: 1, status: "ready", occupant: { booking_id: 9 } }, { id: 2, status: "ready", occupant: { booking_id: 5 } }]),
      board("2026-04-03", [{ id: 1, status: "out_of_order", occupant: null }, { id: 2, status: "ready", occupant: null }]),
    ], 5);
    expect(clashes.get(1)).toEqual({ kind: "taken", night: "2026-04-02" });
    expect(clashes.has(2)).toBe(false);
  });

  it("flags out-of-order only on nights inside the period", () => {
    const clashes = roomClashes([
      board("2026-04-01", [{ id: 3, status: "clean", occupant: null }]),
      board("2026-04-02", [{ id: 3, status: "out_of_order", occupant: null }]),
    ], 5);
    expect(clashes.get(3)).toEqual({ kind: "out_of_order", night: "2026-04-02" });
  });
});
