import type { Metadata } from "next";
import HomePage from "./home-page";

// Server wrapper so the client-rendered homepage can declare its canonical URL.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default HomePage;
