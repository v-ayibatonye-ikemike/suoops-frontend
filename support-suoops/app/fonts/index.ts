import localFont from "next/font/local";

// Self-hosted (OFL) so builds never depend on fetching Google Fonts.
export const inter = localFont({
  src: "./inter-variable.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
});

export const poppins = localFont({
  src: [
    { path: "./poppins-600.woff2", weight: "600", style: "normal" },
    { path: "./poppins-700.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
});
