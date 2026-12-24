import { notFound, redirect } from "next/navigation";
import { ShareResults } from "@/features/share-results/share-results";
import { body, heading } from "../fonts";

/** A path, not a query string, so the year survives signing in. */
export default async function ShareYearPage({ params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  if (!/^20\d{2}$/.test(year)) notFound();
  const now = Number(new Intl.DateTimeFormat("en-GB", { year: "numeric", timeZone: "Africa/Lagos" }).format(new Date()));
  // Only this year and last year are available.
  if (Number(year) !== now && Number(year) !== now - 1) redirect("/dashboard/analytics/share");
  return <ShareResults year={Number(year)} fonts={{ heading: heading.style.fontFamily, body: body.style.fontFamily }} />;
}
