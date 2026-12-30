import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { RiderView } from "../rider-view";

const ride = {
  store: { name: "Swift Dispatch", phone: null }, stage: "invoice_sent", stage_label: "Invoice sent", confirmed: true,
  actions: ["out_for_delivery", "completed"], sharing: false, location_updated_at: null,
  customer_name: "Ada", customer_phone: "+2348031234567", pickup_address: "3 Allen Avenue, Ikeja",
  dropoff_address: "7 Akin Adesola, VI", is_job: true, needed_by: null,
  lines: [{ description: "Delivery: documents", quantity: 1 }], suoops_whatsapp: "2348106865807",
};

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("lets the rider start, share location at most every 15 seconds, and see the WhatsApp option", async () => {
  let current = { ...ride };
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/status")) {
      current = { ...current, stage: "out_for_delivery", stage_label: "Out for delivery", sharing: true, actions: ["completed"] };
      return Response.json({ stage: "out_for_delivery", sharing: true });
    }
    if (url.endsWith("/location")) return Response.json({ saved: true, updated_at: new Date().toISOString(), init });
    return Response.json(current);
  });
  vi.stubGlobal("fetch", fetchMock);
  let onPosition: ((p: { coords: { latitude: number; longitude: number } }) => void) | undefined;
  vi.stubGlobal("navigator", { ...navigator, geolocation: {
    watchPosition: vi.fn(success => { onPosition = success; return 1; }), clearWatch: vi.fn(),
  } });

  render(<RiderView token={"t".repeat(32)} />);
  expect(await screen.findByText("3 Allen Avenue, Ikeja")).toBeVisible();
  expect(screen.getByRole("link", { name: "Call customer" })).toHaveAttribute("href", "tel:+2348031234567");
  expect(screen.getByText(/send your current location to SuoOps on WhatsApp/)).toBeVisible();
  expect(screen.getByRole("link", { name: "+234 810 686 5807" })).toHaveAttribute("href", "https://wa.me/2348106865807");

  fireEvent.click(screen.getByRole("button", { name: "Start delivery" }));
  fireEvent.click(await screen.findByRole("button", { name: "Share my location" }));
  await act(async () => {
    onPosition!({ coords: { latitude: 6.43, longitude: 3.42 } });
    onPosition!({ coords: { latitude: 6.44, longitude: 3.43 } });
  });
  const posts = fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/location"));
  expect(posts).toHaveLength(1);
  expect(JSON.parse(String(posts[0][1]!.body))).toEqual({ lat: 6.43, lng: 3.42 });
  await waitFor(() => expect(screen.getByText(/Sharing your location · last sent just now/)).toBeVisible());
  expect(screen.getByRole("button", { name: "Stop sharing location" })).toBeVisible();
});

it("explains a replaced link", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
  render(<RiderView token="gone" />);
  expect(await screen.findByText("Delivery link not found")).toBeVisible();
});

it("asks for the delivery code and cash at drop-off and shows a wrong code", async () => {
  const codRide = { ...ride, stage: "out_for_delivery", stage_label: "Out for delivery", actions: ["completed"],
    cod_amount: "15000.00", cod_collected: null, code_required: true, code_locked: false };
  let attempts = 0;
  const fetchMock = vi.fn(async (url: string) => {
    if (url.endsWith("/deliver")) {
      attempts += 1;
      return attempts === 1
        ? Response.json({ detail: "That code is wrong. 4 tries left." }, { status: 403 })
        : Response.json({ stage: "completed" });
    }
    return Response.json(attempts > 1 ? { ...codRide, stage: "completed", actions: [], cod_collected: "14000.00" } : codRide);
  });
  vi.stubGlobal("fetch", fetchMock);

  render(<RiderView token={"t".repeat(32)} />);
  expect(await screen.findByText(/Collect ₦15,000/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Delivered" })).toBeNull();
  fireEvent.change(screen.getByLabelText("Delivery code from the customer"), { target: { value: "12a34" } });
  fireEvent.change(screen.getByLabelText(/Amount collected/), { target: { value: "14000" } });
  fireEvent.click(screen.getByLabelText("Transfer"));
  fireEvent.click(screen.getByRole("button", { name: "Confirm delivered" }));
  expect(await screen.findByText("That code is wrong. 4 tries left.")).toBeVisible();
  const body = JSON.parse(String((fetchMock.mock.calls as unknown as [string, RequestInit][]).find(([url]) => url.endsWith("/deliver"))![1].body));
  expect(body).toEqual({ code: "1234", collected_amount: "14000", method: "transfer" });

  fireEvent.click(screen.getByRole("button", { name: "Confirm delivered" }));
  expect(await screen.findByText(/You confirmed ₦14,000 collected/)).toBeVisible();
});
