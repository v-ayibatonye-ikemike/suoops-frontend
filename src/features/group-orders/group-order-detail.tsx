"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/api/errors";
import {
  downloadGroupMembersCsv, getGroupOrder, getGroupReminders, groupKeys, MEMBER_STATUS_LABEL, naira, updateGroupOrder,
  type GroupMember,
} from "@/api/group-orders";
import { GROUP_STATE_LABEL } from "./group-orders";

const BADGE: Record<GroupMember["status"], string> = {
  paid: "bg-emerald-100 text-emerald-900",
  awaiting_confirmation: "bg-amber-100 text-amber-900",
  unpaid: "bg-rose-100 text-rose-900",
  cancelled: "bg-slate-100 text-slate-700",
  removed: "bg-slate-100 text-slate-700",
};

export function GroupOrderDetail({ groupId }: { groupId: number }) {
  const client = useQueryClient();
  const [copied, setCopied] = useState<string | null>(null);
  const [showReminders, setShowReminders] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);
  const group = useQuery({ queryKey: groupKeys.detail(groupId), queryFn: () => getGroupOrder(groupId) });
  const reminders = useQuery({
    queryKey: groupKeys.reminders(groupId), queryFn: () => getGroupReminders(groupId), enabled: showReminders,
  });
  const toggle = useMutation({
    mutationFn: (status: "open" | "closed") => updateGroupOrder(groupId, { status }),
    onSuccess: data => {
      client.setQueryData(groupKeys.detail(groupId), data);
      void client.invalidateQueries({ queryKey: groupKeys.all, exact: true });
    },
  });

  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
    } catch {
      setCopied(null);
    }
  };

  const downloadCsv = async () => {
    setCsvError(null);
    try {
      const blob = await downloadGroupMembersCsv(groupId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `group-order-${groupId}-members.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setCsvError(getApiErrorMessage(error, "Unable to download the member list."));
    }
  };

  const back = <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/storefront/groups">← Group orders</Link>;
  if (group.isPending) return <main className="mx-auto max-w-3xl px-4 py-6">{back}<p role="status">Loading group order…</p></main>;
  if (group.isError) {
    return <main className="mx-auto max-w-3xl px-4 py-6">{back}
      <p role="alert">{getApiErrorMessage(group.error, "Unable to load this group order.")}</p>
    </main>;
  }
  const data = group.data;
  const button = "inline-flex min-h-11 items-center rounded-xl px-4 font-semibold";
  const active = data.members.filter(member => member.status !== "cancelled" && member.status !== "removed");
  const notPaid = data.unpaid + data.awaiting_confirmation;

  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    {back}
    <header className="space-y-1">
      <h1 className="text-2xl font-bold break-words">{data.title}</h1>
      <p className="text-sm">
        {GROUP_STATE_LABEL[data.state]} · {naira(data.unit_price)} each
        {data.product_name ? ` · ${data.product_name}` : ""}
        {data.deadline_label ? ` · join by ${data.deadline_label}` : ""}
      </p>
      {data.options.length > 0 && <p className="text-sm">Options: {data.options.join(", ")}</p>}
    </header>

    <section aria-label="Totals" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {[["Joined", data.joined], ["Paid", data.paid], ["Not yet paid", notPaid], ["Items", data.quantity]].map(([label, value]) =>
        <div key={label} className="rounded-2xl bg-white p-3 text-center"><p className="text-xl font-bold">{value}</p><p className="text-sm">{label}</p></div>)}
    </section>
    <p className="text-sm">Collected <strong>{naira(data.collected)}</strong> · outstanding <strong>{naira(data.outstanding)}</strong></p>
    {Object.keys(data.by_option).length > 0 && <p className="text-sm">
      By option: {Object.entries(data.by_option).map(([option, count]) => `${option || "—"} × ${count}`).join(" · ")}
    </p>}

    <section aria-label="Share" className="space-y-2 rounded-2xl bg-white p-4">
      <p className="text-sm">Join link: <span className="break-all font-mono text-xs">{data.join_url}</span></p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${button} bg-brand-evergreen text-white`} onClick={() => void copy("join", data.join_url)}>
          {copied === "join" ? "Link copied" : "Copy join link"}
        </button>
        <a className={`${button} border`} href={data.share_url} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
        <button type="button" className={`${button} border`} onClick={() => void copy("organiser", data.organiser_url)}>
          {copied === "organiser" ? "Organiser link copied" : "Copy organiser link"}
        </button>
      </div>
      <p className="text-xs text-slate-600">The organiser link shows names and who has paid (no phone numbers or amounts). Share it only with the organiser.</p>
    </section>

    <div className="flex flex-wrap gap-2">
      <button type="button" className={`${button} border`} disabled={!notPaid} onClick={() => setShowReminders(value => !value)}>
        {showReminders ? "Hide reminders" : `Remind unpaid (${notPaid})`}
      </button>
      <button type="button" className={`${button} border`} onClick={() => void downloadCsv()}>Download CSV</button>
      <button type="button" className={`${button} border`} disabled={toggle.isPending}
        onClick={() => toggle.mutate(data.status === "open" ? "closed" : "open")}>
        {data.status === "open" ? "Close group order" : "Reopen group order"}
      </button>
    </div>
    {csvError && <p role="alert" className="text-sm text-red-700">{csvError}</p>}
    {toggle.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(toggle.error, "Unable to update the group order.")}</p>}

    {showReminders && <section aria-label="Reminders" className="space-y-2 rounded-2xl bg-white p-4">
      <h2 className="font-semibold">Send reminders on WhatsApp</h2>
      <p className="text-xs text-slate-600">Each button opens WhatsApp with a message and that person’s pay link. Tap send yourself.</p>
      {reminders.isPending && <p role="status">Loading…</p>}
      {reminders.isError && <p role="alert">{getApiErrorMessage(reminders.error, "Unable to load reminders.")}</p>}
      {reminders.data?.length === 0 && <p className="text-sm">Everyone has paid or is awaiting confirmation.</p>}
      <ul className="divide-y">
        {reminders.data?.map(reminder => <li key={reminder.member_id} className="flex items-center justify-between gap-3 py-2 text-sm">
          <span className="min-w-0 break-words">{reminder.name} · {naira(reminder.amount)}</span>
          <a className={`${button} shrink-0 bg-brand-evergreen text-white`} href={reminder.whatsapp_url} target="_blank" rel="noopener noreferrer">Remind</a>
        </li>)}
      </ul>
    </section>}

    <section aria-label="Members" className="space-y-2">
      <h2 className="text-lg font-semibold">Members ({active.length})</h2>
      {data.members.length === 0 ? <p className="text-sm">No one has joined yet. Share the join link in your group chat.</p>
        : <div className="overflow-x-auto rounded-2xl bg-white">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b">
              <th className="p-3">Name</th><th className="p-3">Option</th><th className="p-3">Qty</th>
              <th className="p-3">Amount</th><th className="p-3">Status</th>
            </tr></thead>
            <tbody>
              {data.members.map(member => <tr key={member.id} className="border-b last:border-0">
                <td className="p-3"><span className="break-words">{member.name}</span><span className="block text-xs text-slate-600">{member.phone}</span></td>
                <td className="p-3">{member.option ?? "—"}</td>
                <td className="p-3">{member.quantity}</td>
                <td className="p-3">{member.amount ? naira(member.amount) : "—"}</td>
                <td className="p-3">
                  <span className={`rounded-full px-2 py-1 text-xs font-semibold ${BADGE[member.status]}`}>{MEMBER_STATUS_LABEL[member.status]}</span>
                  {member.invoice_id && <Link className="mt-1 block text-xs text-brand-jadeText underline" href={`/dashboard/invoices/${member.invoice_id}`}>Invoice</Link>}
                </td>
              </tr>)}
            </tbody>
          </table>
        </div>}
    </section>
  </main>;
}
