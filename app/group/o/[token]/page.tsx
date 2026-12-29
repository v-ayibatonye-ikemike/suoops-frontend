import type { Metadata } from "next";

import { getOrganiserView, MEMBER_STATUS_LABEL, naira, type OrganiserView } from "@/api/group-orders";

type RouteProps = { params: Promise<{ token: string }> };

export const metadata: Metadata = {
  title: "Group order progress",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const TONE = {
  paid: "bg-emerald-100 text-emerald-900",
  awaiting_confirmation: "bg-amber-100 text-amber-900",
  unpaid: "bg-rose-100 text-rose-900",
  cancelled: "bg-slate-100 text-slate-700",
  removed: "bg-slate-100 text-slate-700",
} as const;

export default async function OrganiserPage({ params }: RouteProps) {
  const { token } = await params;
  let group: OrganiserView | null = null;
  let errored = false;
  try {
    group = await getOrganiserView(token);
  } catch {
    errored = true;
  }
  if (!group) {
    return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 text-center">
      <h1 className="text-xl font-bold text-slate-900">{errored ? "Couldn’t load this group order" : "Group order not found"}</h1>
      <p className="mt-2 text-sm text-slate-600">
        {errored ? "Check your connection and refresh this page." : "Check that you opened the full organiser link."}
      </p>
    </main>;
  }
  return <main className="mx-auto min-h-screen max-w-md space-y-5 px-4 py-8 text-slate-900">
    <header>
      <p className="text-sm text-slate-500">Group order with {group.store.name} · organiser view</p>
      <h1 className="text-2xl font-bold break-words">{group.title}</h1>
      <p className="mt-1 text-sm text-slate-600">
        {naira(group.unit_price)} each{group.deadline_label ? ` · join by ${group.deadline_label}` : ""}
        {group.state !== "open" ? ` · ${group.state === "closed" ? "closed" : "deadline passed"}` : ""}
      </p>
    </header>
    <section aria-label="Totals" className="grid grid-cols-3 gap-2 text-center text-sm">
      <div className="rounded-xl border p-3"><p className="text-xl font-bold">{group.joined}</p><p>Joined</p></div>
      <div className="rounded-xl border p-3"><p className="text-xl font-bold">{group.paid}</p><p>Paid</p></div>
      <div className="rounded-xl border p-3"><p className="text-xl font-bold">{group.unpaid + group.awaiting_confirmation}</p><p>Not yet</p></div>
    </section>
    <p className="text-sm">Collected {naira(group.collected)} · outstanding {naira(group.outstanding)}</p>
    {group.members.length === 0 ? <p className="text-sm">No one has joined yet. Share the join link in your group chat.</p>
      : <ul className="divide-y rounded-2xl border" aria-label="Members">
        {group.members.map((member, index) => <li key={index} className="flex items-center justify-between gap-3 p-3 text-sm">
          <span className="min-w-0 break-words">{member.name}<span className="block text-xs text-slate-500">{member.quantity} ×{member.option ? ` ${member.option}` : ""}</span></span>
          <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${TONE[member.status]}`}>{MEMBER_STATUS_LABEL[member.status]}</span>
        </li>)}
      </ul>}
    <p className="text-xs text-slate-500">Keep this link private. Members join with: <span className="break-all">{group.join_url}</span></p>
  </main>;
}
