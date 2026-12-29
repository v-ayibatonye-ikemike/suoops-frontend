"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { apiClient } from "@/api/client";
import { getApiErrorMessage } from "@/api/errors";
import {
  createGroupOrder, groupKeys, listGroupOrders, naira, type GroupOrder, type GroupOrderInput,
} from "@/api/group-orders";
import { fromLagosInput } from "@/api/tickets";
import type { ProductListResponse } from "@/features/inventory/types";

export const GROUP_STATE_LABEL = { open: "Open", closed: "Closed", ended: "Deadline passed" } as const;

type Draft = {
  title: string; description: string; productId: string; unitPrice: string; options: string;
  deadline: string; organiserName: string; organiserPhone: string;
};
const EMPTY: Draft = {
  title: "", description: "", productId: "", unitPrice: "", options: "", deadline: "", organiserName: "", organiserPhone: "",
};

/** "S, M, L" or one per line → ["S", "M", "L"]. */
export const parseOptions = (text: string) => text.split(/[,\n]/).map(option => option.trim()).filter(Boolean);

export function toInput(draft: Draft): GroupOrderInput {
  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    product_id: draft.productId ? Number(draft.productId) : null,
    unit_price: draft.unitPrice || null,
    options: parseOptions(draft.options),
    deadline: fromLagosInput(draft.deadline),
    organiser_name: draft.organiserName.trim() || null,
    organiser_phone: draft.organiserPhone.trim() || null,
  };
}

export function GroupOrders() {
  const client = useQueryClient();
  const { completed } = useNextStep();
  const [draft, setDraft] = useState<Draft | null>(null);
  const groups = useQuery({ queryKey: groupKeys.all, queryFn: listGroupOrders });
  const products = useQuery({
    queryKey: ["group-orders", "products"],
    queryFn: async () => (await apiClient.get<ProductListResponse>("/inventory/products?page_size=100")).data.products,
    enabled: draft !== null,
  });
  const create = useMutation({
    mutationFn: (value: Draft) => createGroupOrder(toInput(value)),
    onSuccess: (group) => {
      setDraft(null);
      void client.invalidateQueries({ queryKey: groupKeys.all });
      completed("group_order_created", { groupOrderId: group?.id });
    },
  });
  const set = (key: keyof Draft) => (event: { target: { value: string } }) =>
    setDraft(current => current && { ...current, [key]: event.target.value });
  const field = "min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal";

  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/storefront">← My Storefront</Link>
    <h1 className="text-2xl font-bold">Group orders</h1>
    <p className="text-sm">For asoebi, souvenirs, uniforms and club orders. Share one link: each person picks their option and gets their own invoice to pay. You see who has paid.</p>
    {!draft && <button type="button" onClick={() => { create.reset(); setDraft(EMPTY); }}
      className="min-h-12 rounded-xl bg-brand-evergreen px-4 font-semibold text-white">Start a group order</button>}

    {draft && <form className="space-y-3 rounded-2xl bg-white p-4" onSubmit={event => { event.preventDefault(); create.mutate(draft); }}>
      <h2 className="text-lg font-semibold">New group order</h2>
      <label className="block text-sm font-medium">Title
        <input required maxLength={120} value={draft.title} onChange={set("title")} className={field} placeholder="e.g. Tolu & Femi wedding asoebi" />
      </label>
      <label className="block text-sm font-medium">Details (optional)
        <textarea maxLength={1000} rows={3} value={draft.description} onChange={set("description")} className={`${field} py-2`}
          placeholder="Fabric, gele, delivery or pickup details" />
      </label>
      <label className="block text-sm font-medium">Product (optional)
        <select value={draft.productId} onChange={set("productId")} className={field}>
          <option value="">{products.isPending ? "Loading products…" : "Not linked to a product"}</option>
          {products.data?.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
        </select>
        <span className="block text-xs font-normal text-slate-600">Link a product to use its price and stock (or event ticket seats).</span>
      </label>
      <label className="block text-sm font-medium">Price per item (₦)
        <input type="number" min={100} step="0.01" inputMode="decimal" required={!draft.productId} value={draft.unitPrice}
          onChange={set("unitPrice")} className={field} placeholder={draft.productId ? "Leave blank to use the product price" : "e.g. 15000"} />
      </label>
      <label className="block text-sm font-medium">Options (optional)
        <input value={draft.options} onChange={set("options")} className={field} placeholder="e.g. S, M, L, XL or Gold, Wine" />
        <span className="block text-xs font-normal text-slate-600">Separate with commas. Each person must pick one.</span>
      </label>
      <label className="block text-sm font-medium">Deadline to join (Lagos time, optional)
        <input type="datetime-local" value={draft.deadline} onChange={set("deadline")} className={field} />
      </label>
      <label className="block text-sm font-medium">Organiser name (optional)
        <input maxLength={100} value={draft.organiserName} onChange={set("organiserName")} className={field} />
      </label>
      <label className="block text-sm font-medium">Organiser phone (optional)
        <input type="tel" maxLength={24} value={draft.organiserPhone} onChange={set("organiserPhone")} className={field} />
      </label>
      {create.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(create.error, "Unable to create the group order.")}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={create.isPending} className="min-h-12 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">
          {create.isPending ? "Creating…" : "Create group order"}
        </button>
        <button type="button" onClick={() => setDraft(null)} className="min-h-12 rounded-xl px-4">Cancel</button>
      </div>
    </form>}

    {groups.isPending && <p role="status">Loading group orders…</p>}
    {groups.isError && <p role="alert">Unable to load group orders. <button type="button" className="underline" onClick={() => void groups.refetch()}>Retry</button></p>}
    {groups.isSuccess && !groups.data.length && <p>No group orders yet.</p>}
    <ul className="space-y-3">
      {groups.data?.map(group => <GroupRow key={group.id} group={group} />)}
    </ul>
  </main>;
}

function GroupRow({ group }: { group: GroupOrder }) {
  return <li className="space-y-2 rounded-2xl bg-white p-4">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-lg font-semibold break-words">{group.title}</h2>
      <span className="text-sm font-semibold">{GROUP_STATE_LABEL[group.state]}</span>
    </div>
    <p className="text-sm">{naira(group.unit_price)} each{group.deadline_label ? ` · join by ${group.deadline_label}` : ""}</p>
    <p className="text-sm">
      {group.joined} joined · {group.paid} paid · {group.unpaid + group.awaiting_confirmation} not yet paid
    </p>
    <p className="text-sm">Collected {naira(group.collected)} · outstanding {naira(group.outstanding)}</p>
    <Link href={`/dashboard/storefront/groups/${group.id}`}
      className="inline-flex min-h-11 items-center rounded-xl bg-brand-evergreen px-4 font-semibold text-white">Members & payments</Link>
  </li>;
}
