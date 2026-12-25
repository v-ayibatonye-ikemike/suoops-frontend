import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ get: vi.fn(), track: vi.fn() }));

vi.mock("@/api/client", () => ({ apiClient: { get: mocks.get } }));
vi.mock("@/lib/gtag-events", () => ({ trackFirstInvoiceCreated: mocks.track }));

import { trackIfFirstInvoice } from "../track-first-invoice";

describe("trackIfFirstInvoice", () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.track.mockReset();
  });

  it("fires the conversion when the business has exactly one revenue invoice", async () => {
    mocks.get.mockResolvedValue({ data: { invoice_count: 1 } });
    await trackIfFirstInvoice("INV-1");
    expect(mocks.track).toHaveBeenCalledWith("INV-1");
  });

  it("does not fire for later invoices", async () => {
    mocks.get.mockResolvedValue({ data: { invoice_count: 2 } });
    await trackIfFirstInvoice("INV-2");
    expect(mocks.track).not.toHaveBeenCalled();
  });

  it("never throws when the activation lookup fails", async () => {
    mocks.get.mockRejectedValue(new Error("network"));
    await expect(trackIfFirstInvoice("INV-1")).resolves.toBeUndefined();
    expect(mocks.track).not.toHaveBeenCalled();
  });
});
