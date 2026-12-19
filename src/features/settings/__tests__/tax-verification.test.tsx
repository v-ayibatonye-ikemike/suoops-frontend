import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TaxProfilePage from "../../../../app/(dashboard)/dashboard/tax/profile/page";
import TaxPage from "../../../../app/(dashboard)/dashboard/tax/page";
import { apiClient } from "@/api/client";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock("@/hooks/use-currency", () => ({ useCurrency: () => ({ formatWhole: (n: number) => `₦${n}` }) }));

const registration = {
  tin: "1234567890123", tin_verified: true, vat_registered: false, business_type: "mixed",
  withholding_vat_applies: false, cac_verified: true, cac_registered_name: "Market Ltd", rc_number: "RC123",
};
const report = {
  regime: "PIT", cit_mode: "review", pit_band_info: "Legacy band",
  id: 42, period_type: "month", period_label: "November", pit_amount: null, is_cit_eligible: false, cit_amount: 567,
  start_date: "2026-11-01", end_date: "2026-11-30", total_expenses: 15,
};
const identity = {
  regime: "PIT", cit_mode: "review", source: "declared", entity: "individual", size: "micro",
  turnover: "1100", recorded_turnover: "1000", external_turnover: "100", fixed_assets: null,
  professional_services: null, declared_turnover: "2000", alerts: ["Check your annual total"],
};
let profile = { ...identity };

function setup(page = <TaxProfilePage />) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
  return userEvent.setup();
}

beforeEach(() => {
  vi.resetAllMocks();
  profile = { ...identity };
  vi.mocked(apiClient.get).mockImplementation(async (url, config) => {
    if (url === "/tax/identity") return { data: { ...profile, year: (config?.params as { year: number }).year } };
    if (url === "/tax/profile") return { data: { registration } };
    if (url === "/tax/compliance") return { data: { business_size: "small", compliance_score: 100 } };
    if (url === "/expenses/") return { data: [] };
    if (url === "/tax/reports/42/download") return { data: { pdf_url: "https://example.com/tax.pdf" } };
    throw new Error("Unexpected request");
  });
  vi.mocked(apiClient.post).mockResolvedValue({ data: report });
});
afterEach(() => { vi.restoreAllMocks(); });

describe("Shared tax profile", () => {
  it("shows saved CAC details and sends verification to Settings without a new lookup", async () => {
    setup();
    expect(await screen.findByText(/Market Ltd · RC123/)).toBeVisible();
    expect(screen.getByRole("link", { name: /verification in Payments/ })).toHaveAttribute("href", "/dashboard/settings#verification");
    expect(apiClient.get).toHaveBeenCalledTimes(2);
    expect(apiClient.post).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Save/ })).toBeDisabled();
  });

  it("does not infer VAT or retain a verification badge for an edited legacy TIN", async () => {
    const user = setup();
    const input = await screen.findByLabelText("Tax ID or legacy TIN");
    expect(screen.getByText(/Previously verified/)).toBeVisible();
    await user.clear(input);
    await user.type(input, "12345678-0001");
    expect(screen.queryByText(/Previously verified/)).toBeNull();
    expect(screen.getByText(/A valid Tax ID alone/)).toBeVisible();
    expect(screen.getByRole("link", { name: /Validate separately/ })).toHaveAttribute("href", "https://www.nrs.gov.ng/taxpayer-services/taxpayer-validation");
    await user.click(screen.getByRole("button", { name: /Save/ }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/tax/profile", expect.objectContaining({
      tin: "12345678-0001", vat_registered: false,
    })));
  });

  it("saves VAT rules separately and retains edits after a failed save", async () => {
    vi.mocked(apiClient.post).mockRejectedValueOnce(new Error("Offline"));
    const user = setup();
    await user.selectOptions(await screen.findByLabelText("VAT status"), "registered");
    await user.selectOptions(screen.getByLabelText("Apply VAT to"), "selected");
    await user.click(screen.getByLabelText("Withholding VAT applies"));
    await user.type(screen.getByLabelText("VAT registration number"), "ABC123");
    await user.click(screen.getByRole("button", { name: /Save/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Could not save/);
    expect(screen.getByLabelText("VAT registration number")).toHaveValue("ABC123");
    expect(apiClient.post).toHaveBeenCalledWith("/tax/profile", expect.objectContaining({
      vat_registered: true, vat_registration_number: "ABC123", withholding_vat_applies: true, vat_apply_to: "selected",
    }));
  });

  it("retries missing profile data without presenting a guessed status", async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error("Offline"));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "Retry tax profile" }));
    expect(await screen.findByLabelText("VAT status")).toHaveValue("not_registered");
  });
});

describe("Tax overview", () => {
  it("refreshes the report after changing a declared entity and removes the old download", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.spyOn(window, "open").mockReturnValue(null);
    const user = setup(<TaxPage />);
    await screen.findByRole("button", { name: "View annual estimate" });
    await user.click(screen.getByText("Download report"));
    await screen.findByText(/Open PDF/);
    await user.click(screen.getByText("Edit income tax profile"));
    await user.selectOptions(screen.getByLabelText("Entity type"), "ltd");
    vi.mocked(apiClient.put).mockImplementationOnce(async () => {
      profile = { ...profile, entity: "ltd", regime: "CIT", cit_mode: "standard" };
      vi.mocked(apiClient.post).mockResolvedValue({ data: {
        ...report, regime: "CIT", cit_mode: "standard", is_cit_eligible: true, cit_amount: null,
      } });
      return { data: profile };
    });
    await user.click(screen.getByRole("button", { name: /Save \d+ profile/ }));
    expect(await screen.findByText(/Estimated company income tax/)).toBeVisible();
    expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Legacy band|₦120|Open PDF/)).toBeNull();
    expect(apiClient.put).toHaveBeenCalledWith("/tax/identity", expect.objectContaining({
      entity: "ltd", professional_services: null,
    }), expect.anything());
  });

  it("edits a prior year's verified profile without sending entity or derived figures", async () => {
    profile = { ...identity, source: "verified", entity: "ltd", regime: "CIT", cit_mode: "scenarios" };
    const user = setup();
    const year = new Date().getFullYear() - 1;
    await user.selectOptions(screen.getByLabelText("Income tax year"), String(year));
    expect(await screen.findByText("Check your annual total")).toBeVisible();
    await user.click(screen.getByText("Annual figures and business size"));
    expect(screen.getByText("₦1,000")).toBeVisible();
    expect(screen.getByText("₦2,000")).toBeVisible();
    await user.click(screen.getByText("Edit income tax profile"));
    expect(screen.getByLabelText("Entity type")).toBeDisabled();
    await user.type(screen.getByLabelText("Outside sales"), ".75");
    await user.clear(screen.getByLabelText(/Total annual sales/));
    await user.selectOptions(screen.getByLabelText(/Provide professional/), "no");
    vi.mocked(apiClient.put).mockRejectedValueOnce(new Error("Offline")).mockImplementationOnce(async () => {
      profile.alerts = ["Updated annual total"];
      return { data: profile };
    });
    await user.click(screen.getByText(`Save ${year} profile`));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Could not save/);
    await user.click(screen.getByText(`Save ${year} profile`));
    expect(apiClient.put).toHaveBeenCalledWith("/tax/identity", {
      external_turnover: "100.75", declared_turnover: null, fixed_assets: null, professional_services: false,
    }, { params: { year } });
    expect(await screen.findByText("Updated annual total")).toBeVisible();
  });

  it.each(["standard", "scenarios"])("shows only company estimates for %s", async cit_mode => {
    profile = { ...identity, regime: "CIT", entity: "ltd", cit_mode };
    vi.mocked(apiClient.post).mockResolvedValue({ data: { ...report, regime: "CIT", cit_mode, is_cit_eligible: true } });
    setup(<TaxPage />);
    await screen.findByText(/not a tax bill/);
    expect(screen.getByText("₦567")).toBeVisible();
    expect(screen.queryByText(/PIT|Legacy band|₦120/)).toBeNull();
    if (cit_mode === "scenarios") {
      expect(screen.getByText("0% scenario")).toBeVisible();
      expect(screen.getByText("30% scenario")).toBeVisible();
      expect(screen.getByText(/These scenarios do not confirm an exemption/)).toBeVisible();
    } else expect(screen.queryByText("0% scenario")).toBeNull();
  });

  it.each(["review", "CIT", undefined])("does not fall back to PIT or export unmatched regime %s", async regime => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { ...report, regime } });
    setup(<TaxPage />);
    await screen.findByText(/not a tax bill/);
    expect(screen.queryByText(/Legacy band|₦120|₦567|Estimated PIT/)).toBeNull();
    expect(screen.getByRole("button", { name: "Download report" })).toBeDisabled();
  });

  it("distinguishes readiness from compliance and respects report eligibility and dates", async () => {
    const user = setup(<TaxPage />);
    expect(await screen.findByText(/not a tax bill/)).toBeVisible();
    expect(screen.getByText(/do not confirm tax compliance/)).not.toBeVisible();
    await user.click(screen.getByText("Registration and VAT status"));
    expect(screen.getByText(/do not confirm tax compliance/)).toBeVisible();
    expect(screen.queryByText(/100%|₦567/)).toBeNull();
    expect(screen.queryByText("Legacy band")).toBeNull();
    expect(screen.getByRole("link", { name: "Edit tax profile" })).toHaveAttribute("href", "/dashboard/tax/profile");
    expect(screen.getByRole("link", { name: "Manage expenses" })).toHaveAttribute("href", "/dashboard/expenses");
    await user.click(screen.getByText("View individual expenses"));
    expect(await screen.findByText(/No expenses recorded/)).toBeVisible();
    expect(apiClient.get).toHaveBeenCalledWith("/expenses/", { params: {
      start_date: report.start_date, end_date: report.end_date, limit: 200, paid_only: true,
    } });
  });

  it("opens an annual personal tax estimate for the selected year and invoice basis", async () => {
    vi.mocked(apiClient.post).mockImplementation(async (_url, _body, config) => {
      const params = config?.params;
      const annual = params != null && typeof params === "object" && "period_type" in params &&
        params.period_type === "year";
      return { data: annual ? { ...report, period_type: "year", pit_amount: 120 } : report };
    });
    const user = setup(<TaxPage />);
    const year = Number((screen.getByLabelText("Tax report year") as HTMLSelectElement).value);
    await user.click(screen.getByRole("button", { name: "All invoices" }));
    await user.click(await screen.findByRole("button", { name: "View annual estimate" }));
    expect(await screen.findByText("₦120")).toBeVisible();
    expect(apiClient.post).toHaveBeenLastCalledWith("/tax/reports/generate", null, {
      params: { basis: "all", period_type: "year", force: true, year },
    });
    expect(screen.queryByRole("button", { name: "View annual estimate" })).not.toBeInTheDocument();
  });

  it("regenerates prior months while retaining basis and dropping weekly parameters", async () => {
    const user = setup(<TaxPage />);
    await user.selectOptions(screen.getByLabelText("Tax report period"), "week");
    await user.click(screen.getByRole("button", { name: "All invoices" }));
    await user.click(screen.getByText("Report history"));
    const now = new Date();
    const past = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    await user.click(screen.getByRole("button", { name: past.toLocaleString("en", { month: "short", year: "numeric" }) }));
    expect(apiClient.post).toHaveBeenLastCalledWith("/tax/reports/generate", null, { params: {
      basis: "all", period_type: "month", force: true, year: past.getFullYear(), month: past.getMonth() + 1,
    } });
  });

  it("requires confirmation and offers a fallback PDF link", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const user = setup(<TaxPage />);
    await screen.findByText(/not a tax bill/);
    const button = screen.getByRole("button", { name: "Download report" });
    await user.click(button);
    expect(apiClient.get).not.toHaveBeenCalledWith("/tax/reports/42/download");
    await user.click(button);
    expect(await screen.findByRole("link", { name: /Open PDF/ })).toHaveAttribute("href", "https://example.com/tax.pdf");
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenCalledOnce();
    const year = Number((screen.getByLabelText("Tax report year") as HTMLSelectElement).value) - 1;
    await user.selectOptions(screen.getByLabelText("Tax report year"), String(year));
    expect(apiClient.get).toHaveBeenCalledWith("/tax/identity", { params: { year } });
    expect(screen.queryByRole("link", { name: /Open PDF/ })).toBeNull();
  });
});
