"use client";

import Link from "next/link";
import { BedDouble, Bike, CalendarCheck, ClipboardList, ListChecks, type LucideIcon } from "lucide-react";

import { lagosToday } from "@/features/stays/dates";

import { isBookingBusiness, ORDERS_HREF } from "./niche-shortcut";
import { useBoard, useDeliveries, useHomeTools, useOrderSchedule, useReadyJobs, useStaysToday } from "./use-home-data";

interface Tile {
  key: string;
  Icon: LucideIcon;
  title: string;
  lines: string[];
  href: string;
}

const plural = (count: number, word: string, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;

/** Today at a glance for the tools this business uses. Renders nothing when there is nothing to show. */
export function NicheToday() {
  const { usage, tools } = useHomeTools();
  const booking = isBookingBusiness(usage.data);
  const schedule = useOrderSchedule();
  const jobs = useReadyJobs(Boolean(tools?.job_cards));
  const stays = useStaysToday(Boolean(tools?.stays));
  const board = useBoard(Boolean(tools?.board));
  const deliveries = useDeliveries(Boolean(tools?.deliveries));

  if (!tools) return null;
  const tiles: Tile[] = [];
  const today = lagosToday();

  const dueToday = schedule.data?.find((day) => day.date === today)?.orders ?? 0;
  if (!tools.board && dueToday > 0) tiles.push({
    key: "schedule", Icon: CalendarCheck, href: ORDERS_HREF,
    title: booking ? "Bookings today" : "Orders due today",
    lines: [booking ? plural(dueToday, "booking") : plural(dueToday, "order")],
  });

  if (jobs.data) {
    const c = jobs.data.counts;
    const lines = [
      c.received + c.diagnosing > 0 && `${c.received + c.diagnosing} checking in`,
      c.awaiting_approval > 0 && `${c.awaiting_approval} awaiting approval`,
      c.in_progress > 0 && `${c.in_progress} in progress`,
      c.ready > 0 && `${c.ready} ready`,
    ].filter(Boolean) as string[];
    if (lines.length) tiles.push({ key: "jobs", Icon: ClipboardList, title: "Job cards", lines, href: "/dashboard/jobs" });
  }

  if (stays.data && (stays.data.arrivals.length || stays.data.departures.length)) tiles.push({
    key: "stays", Icon: BedDouble, title: "Stays today",
    lines: [plural(stays.data.arrivals.length, "arrival"), plural(stays.data.departures.length, "departure")],
    href: usage.data?.business_niche === "hotel" ? "/dashboard/stays/front-desk" : "/dashboard/stays",
  });

  if (board.data) {
    const { counts, at_risk: atRisk } = board.data;
    const lines = [
      counts.today > 0 && `${plural(counts.today, "order")} due today`,
      counts.overdue > 0 && `${counts.overdue} overdue`,
      atRisk > 0 && `${atRisk} at risk`,
    ].filter(Boolean) as string[];
    if (lines.length) tiles.push({ key: "board", Icon: ListChecks, title: "Production", lines, href: "/dashboard/board" });
  }

  if (deliveries.data) {
    const out = deliveries.data.filter((row) => row.stage === "out_for_delivery").length;
    if (out > 0) tiles.push({ key: "deliveries", Icon: Bike, title: "Deliveries", lines: [`${out} out now`], href: "/dashboard/deliveries" });
  }

  if (!tiles.length) return null;
  return (
    <section aria-labelledby="today-title">
      <h2 id="today-title" className="mb-2 text-base font-bold text-brand-text">Today</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] sm:gap-3">
        {tiles.map(({ key, Icon, title, lines, href }) => (
          <Link key={key} href={href} className="min-w-0 rounded-xl border border-brand-border bg-white p-3 transition hover:border-brand-jade/60">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-brand-textMuted">
              <Icon aria-hidden className="h-4 w-4 shrink-0 text-brand-jadeText" />{title}
            </span>
            {lines.map((line) => <span key={line} className="mt-1 block text-sm font-semibold text-brand-text">{line}</span>)}
          </Link>
        ))}
      </div>
    </section>
  );
}
