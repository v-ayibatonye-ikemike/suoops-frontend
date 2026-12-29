import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { updateStorefront } from "@/api/payments-storefront";
import { StoreLinksEditor } from "../store-links-editor";

vi.mock("@/api/payments-storefront", () => ({ updateStorefront: vi.fn() }));

function mount(saved = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><StoreLinksEditor saved={saved} /></QueryClientProvider>);
}

it("checks custom links before saving and sends trimmed links", async () => {
  vi.mocked(updateStorefront).mockResolvedValue({ enabled: true, slug: "s", link: null, description: null });
  mount({ whatsapp: "2348031234567" });
  expect(screen.getByLabelText("WhatsApp number")).toHaveValue("+2348031234567");
  fireEvent.change(screen.getByLabelText("Instagram"), { target: { value: " @ada " } });
  fireEvent.click(screen.getByRole("button", { name: "Add a link" }));
  fireEvent.change(screen.getByLabelText("Label"), { target: { value: "Prices" } });
  fireEvent.change(screen.getByLabelText("Link"), { target: { value: "http://ada.ng" } });
  fireEvent.click(screen.getByRole("button", { name: "Save links" }));
  expect(screen.getByRole("alert")).toHaveTextContent("https://");
  expect(updateStorefront).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("Link"), { target: { value: "https://ada.ng" } });
  fireEvent.click(screen.getByRole("button", { name: "Save links" }));
  await waitFor(() => expect(updateStorefront).toHaveBeenCalledWith({ links: expect.objectContaining({
    instagram: "@ada", whatsapp: "+2348031234567", custom: [{ label: "Prices", url: "https://ada.ng" }],
  }) }));
});

it("shows the server's validation message", async () => {
  vi.mocked(updateStorefront).mockRejectedValueOnce({ response: { data: { detail: "TikTok: enter your handle" } } });
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Save links" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("TikTok: enter your handle");
});
