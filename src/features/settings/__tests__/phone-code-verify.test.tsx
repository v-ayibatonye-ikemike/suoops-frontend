import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { PhoneCodeVerify } from "../phone-code-verify";

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("@/api/client", () => ({ apiClient: { post } }));

beforeEach(() => vi.clearAllMocks());

it("sends a code, then verifies the pending number with it", async () => {
  post.mockResolvedValueOnce({ data: { detail: "We sent a code to your WhatsApp." } });
  post.mockResolvedValueOnce({ data: { detail: "Phone verified", phone: "+2348012345678" } });
  const onVerified = vi.fn();
  render(<PhoneCodeVerify phone="+2348012345678" onVerified={onVerified} />);

  fireEvent.click(screen.getByRole("button", { name: "Get a code instead" }));
  fireEvent.change(await screen.findByLabelText("Verification code"), { target: { value: "12 34 56" } });
  fireEvent.click(screen.getByRole("button", { name: "Verify" }));

  await waitFor(() => expect(onVerified).toHaveBeenCalled());
  expect(post).toHaveBeenNthCalledWith(1, "/users/me/phone/send-otp");
  expect(post).toHaveBeenNthCalledWith(2, "/users/me/phone/verify", { phone: "+2348012345678", otp: "123456" });
});

it("shows the server's reason when the code is rejected", async () => {
  post.mockResolvedValueOnce({ data: { detail: "sent" } });
  post.mockRejectedValueOnce({ response: { data: { detail: "Invalid or expired code." } } });
  const onVerified = vi.fn();
  render(<PhoneCodeVerify phone="+2348012345678" onVerified={onVerified} />);

  fireEvent.click(screen.getByRole("button", { name: "Get a code instead" }));
  fireEvent.change(await screen.findByLabelText("Verification code"), { target: { value: "000000" } });
  fireEvent.click(screen.getByRole("button", { name: "Verify" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid or expired code.");
  expect(onVerified).not.toHaveBeenCalled();
});
