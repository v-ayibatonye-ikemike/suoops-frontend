import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { StoreLinkHub, trackingPath } from "../store-link-hub";

const token = "AbCdEfGhIjKlMnOpQrStUvWxYz012345";

afterEach(() => vi.unstubAllGlobals());

it("accepts tracking links, WhatsApp TRK codes and bare tokens", () => {
  expect(trackingPath(`https://suoops.com/track/${token}`)).toBe(`/track/${token}`);
  expect(trackingPath(`Hi, my order TRK-${token} please`)).toBe(`/track/${token}`);
  expect(trackingPath(` ${token} `)).toBe(`/track/${token}`);
  expect(trackingPath("TRK-short")).toBeNull();
  expect(trackingPath("javascript:alert(1)")).toBeNull();
});

it("shows only relevant actions and safe external links", () => {
  render(<StoreLinkHub storeName="Ada Hair" hasProducts hasServices whatsappUrl="https://wa.me/2348000000000"
    links={{ instagram: "https://www.instagram.com/ada", x: "javascript:alert(1)" as string,
      custom: [{ label: "Price list", url: "https://ada.ng/prices" }, { label: "Bad", url: "http://ada.ng" }] }} />);
  expect(screen.getByRole("link", { name: /Order/ })).toHaveAttribute("href", "#products");
  expect(screen.getByRole("link", { name: /Book/ })).toHaveAttribute("href", "#products");
  const chat = screen.getByRole("link", { name: /Chat on WhatsApp/ });
  expect(chat).toHaveAttribute("rel", "noopener noreferrer");
  const socials = within(screen.getByRole("list", { name: "Social and contact links" })).getAllByRole("link");
  expect(socials.map((a) => a.textContent?.trim())).toEqual(["Instagram", "Price list"]);
  socials.forEach((a) => expect(a).toHaveAttribute("target", "_blank"));
});

it("hides Order, Book and WhatsApp when not relevant and validates tracking input", () => {
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign });
  render(<StoreLinkHub storeName="Shop" hasProducts={false} hasServices={false} />);
  expect(screen.queryByRole("link", { name: /Order|Book|WhatsApp/ })).toBeNull();
  const field = screen.getByLabelText("Tracking link or code");
  fireEvent.change(field, { target: { value: "hello" } });
  fireEvent.click(screen.getByRole("button", { name: "Track" }));
  expect(screen.getByRole("alert")).toHaveTextContent("TRK-");
  fireEvent.change(field, { target: { value: `TRK-${token}` } });
  fireEvent.click(screen.getByRole("button", { name: "Track" }));
  expect(assign).toHaveBeenCalledWith(`/track/${token}`);
});
