import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  verify: vi.fn(),
  resend: vi.fn(),
  replace: vi.fn(),
  setTokens: vi.fn(),
  conversion: vi.fn(),
  validateReferral: vi.fn(),
  search: "",
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock("../auth-api", async (importOriginal) => ({
  ...await importOriginal<typeof import("../auth-api")>(),
  requestSignupOTP: mocks.request,
  verifySignupOTP: mocks.verify,
  resendOTP: mocks.resend,
}));
vi.mock("../auth-store", () => ({
  useAuthStore: (selector: (state: { setTokens: typeof mocks.setTokens }) => unknown) =>
    selector({ setTokens: mocks.setTokens }),
}));
vi.mock("@/lib/device-fingerprint", () => ({ getDeviceFingerprint: vi.fn().mockResolvedValue(null) }));
vi.mock("@/lib/gtag-events", () => ({ trackSignupConversion: mocks.conversion }));
vi.mock("axios", () => ({ default: { post: mocks.validateReferral } }));

import { captureAttribution, readStoredRef } from "@/lib/attribution";
import { RegisterForm } from "../register-form";
function enterDetails() {
  fireEvent.change(screen.getByRole("textbox", { name: /business name/i }), { target: { value: "Sample Cakes" } });
  fireEvent.change(screen.getByRole("textbox", { name: /WhatsApp number/i }), { target: { value: "08012345678" } });
  fireEvent.change(screen.getByRole("textbox", { name: /your name/i }), { target: { value: "Sample Owner" } });
  fireEvent.change(screen.getByRole("textbox", { name: /email address/i }), { target: { value: "sample@example.com" } });
  fireEvent.click(screen.getByRole("checkbox"));
}

async function requestCode() {
  enterDetails();
  fireEvent.click(screen.getByRole("button", { name: "Send verification code" }));
  await screen.findByRole("heading", { name: "Verify your email" });
}

function enterCode(code = "123456") {
  fireEvent.paste(screen.getByRole("textbox", { name: "Digit 1 of 6" }), {
    clipboardData: { getData: () => code },
  });
}

describe("signup clarity and verification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mocks.search = "";
    mocks.request.mockResolvedValue({ detail: "OTP sent to email" });
    mocks.verify.mockResolvedValue({ access_token: "test-token", access_expires_at: "2030-01-01" });
    mocks.validateReferral.mockResolvedValue({ data: { valid: true, referrer_name: "SimCard" } });
  });

  afterEach(() => vi.restoreAllMocks());

  it("explains the two signup steps and keeps optional fields collapsed", () => {
    render(<RegisterForm />);
    expect(screen.getByText("Step 1 of 2")).toBeVisible();
    expect(screen.getByText(/Business details, then a verification code/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.getByText("Have a referral code?").closest("details")).not.toHaveAttribute("open");
    expect(screen.getByRole("button", { name: "Send verification code" })).toBeDisabled();
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it("sends the code straight from business details without asking for bank details", async () => {
    render(<RegisterForm />);
    await requestCode();
    expect(screen.queryByRole("combobox", { name: /bank name/i })).not.toBeInTheDocument();
    expect(screen.getByText("Step 2 of 2")).toBeVisible();
    expect(mocks.request).toHaveBeenCalledWith(expect.objectContaining({
      phone: "+2348012345678", email: "sample@example.com", accept_terms: true,
    }));
    expect(mocks.verify).not.toHaveBeenCalled();
    enterCode();
    fireEvent.click(screen.getByRole("button", { name: "Verify & create account" }));
    await waitFor(() => expect(mocks.verify).toHaveBeenCalledWith({ phone: "+2348012345678", otp: "123456" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard/welcome"));
    expect(mocks.setTokens).toHaveBeenCalledWith({ accessToken: "test-token", accessExpiresAt: "2030-01-01" });
    expect(mocks.conversion).toHaveBeenCalledOnce();
    const { signup_event_id: eventId } = mocks.request.mock.calls[0][0];
    expect(eventId).toMatch(/^[A-Za-z0-9-]{8,64}$/);
    expect(mocks.conversion).toHaveBeenCalledWith(eventId);
  });

  it("preserves business details when changing them from the code screen", async () => {
    render(<RegisterForm />);
    await requestCode();
    fireEvent.click(screen.getByRole("button", { name: "Change signup details" }));
    expect(screen.getByRole("textbox", { name: /business name/i })).toHaveValue("Sample Cakes");
    expect(screen.getByRole("textbox", { name: /email address/i })).toHaveValue("sample@example.com");
  });

  it("opens and retains referral attribution from a creator link", async () => {
    mocks.search = "ref=SIMCARD&utm_source=instagram";
    render(<RegisterForm />);
    await screen.findByText("Referred by SimCard");
    expect(screen.getByText("Have a referral code?").closest("details")).toHaveAttribute("open");
    await requestCode();
    expect(mocks.request).toHaveBeenCalledWith(expect.objectContaining({
      referral_code: "SIMCARD", signup_source: "instagram", utm_source: "instagram",
    }));
  });

  it("prefills a code saved from an earlier creator link once it validates", async () => {
    captureAttribution(new URLSearchParams("ref=simcard"));
    render(<RegisterForm />);
    await screen.findByText("Referred by SimCard");
    expect(screen.getByRole("textbox", { name: /referral code/i })).toHaveValue("SIMCARD");
    expect(screen.getByText("Have a referral code?").closest("details")).toHaveAttribute("open");
    await requestCode();
    expect(mocks.request).toHaveBeenCalledWith(expect.objectContaining({
      referral_code: "SIMCARD", signup_source: "referral",
    }));
  });

  it("silently drops a stored or URL ref that is not a referral code and never blocks signup", async () => {
    mocks.validateReferral.mockResolvedValue({ data: { valid: false } });
    captureAttribution(new URLSearchParams("ref=producthunt"));
    render(<RegisterForm />);
    await waitFor(() => expect(mocks.validateReferral).toHaveBeenCalled());
    await waitFor(() => expect(readStoredRef()).toBeNull());
    expect(screen.getByRole("textbox", { name: /referral code/i })).toHaveValue("");
    expect(screen.queryByText("Invalid referral code")).not.toBeInTheDocument();
    await requestCode();
    const payload = mocks.request.mock.calls[0][0];
    expect(payload.referral_code).toBeUndefined();
    expect(payload.signup_source).toBe("organic");
  });

  it("keeps a failed verification on the code screen without creating a session", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.verify.mockRejectedValue({ response: { status: 401, data: { detail: "Invalid OTP" } } });
    render(<RegisterForm />);
    await requestCode();
    enterCode();
    fireEvent.click(screen.getByRole("button", { name: "Verify & create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That code isn't correct");
    expect(screen.getByRole("heading", { name: "Verify your email" })).toBeVisible();
    expect(mocks.setTokens).not.toHaveBeenCalled();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.conversion).not.toHaveBeenCalled();
  });

  it("surfaces request failures without advancing or discarding business details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.request.mockRejectedValue({ response: { status: 503, data: { detail: "Please try again shortly." } } });
    render(<RegisterForm />);
    enterDetails();
    fireEvent.click(screen.getByRole("button", { name: "Send verification code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please try again shortly.");
    expect(screen.getByRole("textbox", { name: /business name/i })).toHaveValue("Sample Cakes");
    expect(mocks.verify).not.toHaveBeenCalled();
  });
});
