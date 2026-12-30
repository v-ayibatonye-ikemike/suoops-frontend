import { describe, expect, it } from "vitest";

import { parseRoomNames } from "../unit-settings";

describe("parseRoomNames", () => {
  it("expands ranges and keeps single names", () => {
    expect(parseRoomNames("101-103, 201\nPenthouse")).toEqual(["101", "102", "103", "201", "Penthouse"]);
  });

  it("drops duplicates and blanks, keeps reversed ranges as typed", () => {
    expect(parseRoomNames("101, 101, ,105-103")).toEqual(["101", "105-103"]);
  });
});
