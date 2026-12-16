import { expect, it, vi } from "vitest";
import { apiClient } from "../client";
import { initializeWalletTopup } from "../subscription";
import { WALLET_TOPUP_TIERS } from "@/constants/pricing";

vi.mock("../client", () => ({ apiClient: { post: vi.fn() } }));

it.each(WALLET_TOPUP_TIERS)("initializes ₦%i at face value without processing fees", async amount => {
  vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { amount } });
  await initializeWalletTopup(amount);
  expect(apiClient.post).toHaveBeenLastCalledWith("/invoices/purchase-pack", null, { params: { amount } });
});
