import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { RecordsExportSection } from "../records-export-section";

const { get, role } = vi.hoisted(() => ({ get: vi.fn(), role: { isAdmin: true, loading: false } }));
vi.mock("@/api/client", () => ({ apiClient: { get } }));
vi.mock("../use-team-role", () => ({ useTeamRole: () => role }));

beforeEach(() => {
  vi.clearAllMocks();
  role.isAdmin = true;
  URL.createObjectURL = vi.fn(() => "blob:records");
  URL.revokeObjectURL = vi.fn();
});

it("downloads the records ZIP for the account owner", async () => {
  get.mockResolvedValue({ data: new Blob(["zip"]) });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(<RecordsExportSection />);
  expect(screen.getByText("Your records are yours. Download them anytime.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Download all my records" }));
  await waitFor(() => expect(click).toHaveBeenCalled());
  expect(get).toHaveBeenCalledWith("/records/export", { responseType: "blob" });
});

it("shows an error when the export fails and hides the button for team members", async () => {
  get.mockRejectedValue(new Error("boom"));
  const { unmount } = render(<RecordsExportSection />);
  fireEvent.click(screen.getByRole("button", { name: "Download all my records" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  unmount();
  role.isAdmin = false;
  render(<RecordsExportSection />);
  expect(screen.queryByRole("button", { name: "Download all my records" })).toBeNull();
  expect(screen.getByText(/Only the account owner/)).toBeInTheDocument();
});

it.each([429, 403])("shows the server's detail message from a %s Blob error body", async (status) => {
  const detail = status === 429 ? "You can download your records again in 10 minutes." : "Only the account owner can export records.";
  get.mockRejectedValue({
    isAxiosError: true,
    response: { status, data: new Blob([JSON.stringify({ detail })], { type: "application/json" }) },
  });
  render(<RecordsExportSection />);
  fireEvent.click(screen.getByRole("button", { name: "Download all my records" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(detail);
});
