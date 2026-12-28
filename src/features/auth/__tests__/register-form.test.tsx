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

import { RegisterForm } from "../register-form";
import { NIGERIAN_BANKS } from "@/features/settings/bank-details-form.constants";

function enterDetails() {
  fireEvent.change(screen.getByRole("textbox", { name: /business name/i }), { target: { value: "Sample Cakes" } });
  fireEvent.change(screen.getByRole("textbox", { name: /WhatsApp number/i }), { target: { value: "08012345678" } });
  fireEvent.change(screen.getByRole("textbox", { name: /your name/i }), { target: { value: "Sample Owner" } });
  fireEvent.change(screen.getByRole("textbox", { name: /email address/i }), { target: { value: "sample@example.com" } });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to bank details" }));
}

function enterBankDetails() {
  fireEvent.change(screen.getByRole("combobox", { name: /bank name/i }), { target: { value: NIGERIAN_BANKS[0] } });
  fireEvent.change(screen.getByRole("textbox", { name: "Account number" }), { target: { value: "0123456789" } });
  fireEvent.change(screen.getByRole("textbox", { name: /account name/i }), { target: { value: "Sample Owner" } });
}

async function requestCode() {
  enterDetails();
  enterBankDetails();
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
    mocks.search = "";
    mocks.request.mockResolvedValue({ detail: "OTP sent to email" });
    mocks.verify.mockResolvedValue({ access_token: "test-token", access_expires_at: "2030-01-01" });
    mocks.validateReferral.mockResolvedValue({ data: { valid: true, referrer_name: "SimCard" } });
  });

  afterEach(() => vi.restoreAllMocks());

  it("explains all required steps and keeps signup optional fields collapsed", () => {
    render(<RegisterForm />);
    expect(screen.getByText(/Business details, bank details \(optional\), then a verification code/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.getByText("Have a referral code?").closest("details")).not.toHaveAttribute("open");
    expect(screen.getByRole("button", { name: "Continue to bank details" })).toBeDisabled();
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it("collects bank details before sending a code and verifies only on the verification screen", async () => {
    render(<RegisterForm />);
    enterDetails();
    expect(screen.getByRole("heading", { name: "Add your bank details" })).toBeVisible();
    expect(mocks.request).not.toHaveBeenCalled();
    enterBankDetails();
    fireEvent.click(screen.getByRole("button", { name: "Send verification code" }));
    await screen.findByRole("heading", { name: "Verify your email" });
    expect(mocks.request).toHaveBeenCalledWith(expect.objectContaining({
      phone: "+2348012345678", email: "sample@example.com", accept_terms: true,
    }));
    expect(mocks.verify).not.toHaveBeenCalled();
    expect(screen.queryByText(/verify your WhatsApp number next/i)).not.toBeInTheDocument();
    enterCode();
    fireEvent.click(screen.getByRole("button", { name: "Verify & create account" }));
    await waitFor(() => expect(mocks.verify).toHaveBeenCalledWith({
      phone: "+2348012345678", otp: "123456",
      bank_name: NIGERIAN_BANKS[0], account_number: "0123456789", account_name: "Sample Owner",
    }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
    expect(mocks.setTokens).toHaveBeenCalledWith({ accessToken: "test-token", accessExpiresAt: "2030-01-01" });
    expect(mocks.conversion).toHaveBeenCalledOnce();
  });

  it("lets a business skip bank details and verify without them", async () => {
    render(<RegisterForm />);
    enterDetails();
    fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    await screen.findByRole("heading", { name: "Verify your email" });
    enterCode();
    fireEvent.click(screen.getByRole("button", { name: "Verify & create account" }));
    await waitFor(() => expect(mocks.verify).toHaveBeenCalledWith({ phone: "+2348012345678", otp: "123456" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
    expect(mocks.conversion).toHaveBeenCalledOnce();
  });

  it("preserves business and bank details when going back", async () => {
    render(<RegisterForm />);
    enterDetails();
    enterBankDetails();
    fireEvent.click(screen.getByRole("button", { name: "Back to business details" }));
    expect(screen.getByRole("textbox", { name: /business name/i })).toHaveValue("Sample Cakes");
    expect(screen.getByRole("textbox", { name: /email address/i })).toHaveValue("sample@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Continue to bank details" }));
    expect(screen.getByRole("textbox", { name: "Account number" })).toHaveValue("0123456789");
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it("opens and retains referral attribution from a creator link", async () => {
    mocks.search = "ref=SIMCARD&utm_source=instagram";
    render(<RegisterForm />);
    await screen.findByText("Referred by SimCard");
    expect(screen.getByText("Have a referral code?").closest("details")).toHaveAttribute("open");
    await requestCode();
    expect(mocks.request).toHaveBeenCalledWith(expect.objectContaining({
      referral_code: "SIMCARD", signup_source: "instagram",
    }));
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

  it("surfaces request failures without advancing or discarding bank details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.request.mockRejectedValue({ response: { status: 503, data: { detail: "Please try again shortly." } } });
    render(<RegisterForm />);
    enterDetails();
    enterBankDetails();
    fireEvent.click(screen.getByRole("button", { name: "Send verification code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please try again shortly.");
    expect(screen.getByRole("textbox", { name: "Account number" })).toHaveValue("0123456789");
    expect(mocks.verify).not.toHaveBeenCalled();
  });
});
