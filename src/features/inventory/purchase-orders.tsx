"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getApiErrorMessage } from "@/api/errors";
import {
  useAssignPurchaseSupplier, useCreatePurchaseOrder, useCreateSupplier,
  useProducts, usePurchaseOrderAction, usePurchaseOrders, useRecordPurchaseExpense, useSuppliers, useLinkPurchaseExpense,
} from "./use-inventory";
import type { Product, PurchaseOrder } from "./types";

const money = (amount: number | string | null | undefined) => amount == null
  ? "Cost not set"
  : `₦${Number(amount).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function PurchaseCard({ order, canEdit }: { order: PurchaseOrder; canEdit: boolean }) {
  const suppliers = useSuppliers();
  const assign = useAssignPurchaseSupplier();
  const action = usePurchaseOrderAction();
  const expense = useRecordPurchaseExpense();
  const linkExpense = useLinkPurchaseExpense();
  const [existingExpenseId, setExistingExpenseId] = useState("");
  const [confirmReceive, setConfirmReceive] = useState(false);
  const [recordPayment, setRecordPayment] = useState(false);
  const [paid, setPaid] = useState(false);
  const [amount, setAmount] = useState(order.total_amount == null ? "" : String(order.total_amount));
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const expenseId = order.expense_id;
  const busy = action.isPending || assign.isPending || expense.isPending || linkExpense.isPending;
  const editable = canEdit && !["received", "cancelled"].includes(order.status);

  async function saveExpense(event: React.FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    const value = Number(amount);
    if (!paid || !Number.isFinite(value) || value <= 0 || !date) {
      setError("Enter the amount and date, and confirm the supplier has already been paid.");
      return;
    }
    submitting.current = true;
    setError(null);
    try {
      await expense.mutateAsync({ id: order.id, expense: {
        amount: value, expense_date: date, category: "supplies",
        description: `Stock purchase ${order.order_number}`,
        merchant: order.supplier_name ?? "Stock supplier",
      } });
      setRecordPayment(false);
    } catch (failure) {
      setError(getApiErrorMessage(failure, "Could not confirm the purchase expense. Retry with the same details or refresh purchases to check the saved record."));
    } finally { submitting.current = false; }
  }

  return (
    <article className="space-y-3 rounded-xl border border-brand-border p-4">
      <header className="flex flex-wrap justify-between gap-2">
        <h3 className="break-all font-semibold">{order.order_number}</h3>
        <p className="text-sm capitalize">{order.status} · {money(order.total_amount)}</p>
      </header>
      <ul className="space-y-1 text-sm">
        {order.lines.map((line) => <li key={line.product_id}>
          {line.product_name}: {line.quantity} ordered · {line.quantity_received} received · {money(line.unit_cost)} each
        </li>)}
      </ul>
      {editable ? <label className="block text-sm">Supplier
        <select aria-label={`Supplier for ${order.order_number}`} value={order.supplier_id ?? ""}
          disabled={busy || suppliers.isLoading || suppliers.isError}
          onChange={async (event) => {
            setError(null);
            try { await assign.mutateAsync({ id: order.id, supplierId: event.target.value ? Number(event.target.value) : null }); }
            catch (failure) { setError(getApiErrorMessage(failure, "Could not save this supplier.")); }
          }} className="mt-1 block min-h-11 w-full rounded border p-2">
          <option value="">No supplier assigned</option>
          {suppliers.data?.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
        </select>
      </label> : <p className="text-sm">Supplier: {order.supplier_name ?? "Not assigned"}</p>}
      {suppliers.isError && <p role="alert" className="text-sm text-rose-700">Could not load suppliers. <button type="button" className="underline" onClick={() => void suppliers.refetch()}>Retry suppliers</button></p>}
      {editable && <div className="flex flex-wrap gap-3 text-sm">
        {confirmReceive ? <>
          <p>Confirm all outstanding goods have arrived. This updates stock, not supplier payments.</p>
          <button type="button" disabled={busy} className="min-h-11 font-semibold underline" onClick={async () => {
            setError(null);
            try { await action.mutateAsync({ id: order.id, action: "receive" }); setConfirmReceive(false); }
            catch (failure) { setError(getApiErrorMessage(failure, "Could not confirm receipt. Refresh purchases or retry; the order will not be received twice.")); }
          }}>Confirm goods received</button>
          <button type="button" disabled={busy} onClick={() => setConfirmReceive(false)}>Keep order open</button>
        </> : <button type="button" disabled={busy} className="min-h-11 font-semibold underline" onClick={() => setConfirmReceive(true)}>Receive all goods</button>}
        {!confirmReceive && <button type="button" disabled={busy} className="min-h-11 underline" onClick={async () => {
          setError(null);
          try { await action.mutateAsync({ id: order.id, action: "cancel" }); }
          catch (failure) { setError(getApiErrorMessage(failure, "Could not cancel this order.")); }
        }}>Cancel order</button>}
      </div>}
      {order.status === "received" && (expenseId
        ? <p role="status" className="text-sm">Purchase expense #{expenseId} saved. <Link className="font-semibold underline" href={`/dashboard/expenses?expense_id=${expenseId}`}>View expenses</Link></p>
        : canEdit && <div className="text-sm">
          <p>Goods received. No linked supplier payment has been recorded here.</p>
          <details className="mt-2">
            <summary className="cursor-pointer py-2 font-semibold">Already recorded? Link an existing expense</summary>
            <form className="space-y-2" onSubmit={async (event) => {
              event.preventDefault(); setError(null);
              const id = Number(existingExpenseId);
              if (!Number.isSafeInteger(id) || id <= 0) { setError("Enter the expense ID shown in Expenses."); return; }
              try {
                await linkExpense.mutateAsync({ id: order.id, expenseId: id });
              } catch (failure) { setError(getApiErrorMessage(failure, "Could not link this expense. No new spending was recorded.")); }
            }}>
              <p>Find its ID in <Link href="/dashboard/expenses" className="underline">Expenses</Link>. Linking will not add spending again.</p>
              <label className="block">Existing expense ID<input type="number" min="1" step="1" required value={existingExpenseId} disabled={busy}
                onChange={(event) => setExistingExpenseId(event.target.value)} className="mt-1 block min-h-11 w-full rounded border p-2" /></label>
              <button type="submit" disabled={busy} className="min-h-11 font-semibold underline">Link saved expense</button>
            </form>
          </details>
          {!recordPayment ? <button type="button" className="min-h-11 font-semibold underline" onClick={() => setRecordPayment(true)}>Record supplier payment</button>
            : <form onSubmit={saveExpense} className="mt-3 space-y-3">
              <p>Only record money already paid. If you recorded this purchase elsewhere in Expenses, do not add it again.</p>
              <label className="block">Amount paid (₦)<input type="number" min="0.01" step="0.01" required value={amount} disabled={busy}
                onChange={(event) => setAmount(event.target.value)} className="mt-1 block min-h-11 w-full rounded border p-2" /></label>
              <label className="block">Payment date<input type="date" required value={date} disabled={busy}
                onChange={(event) => setDate(event.target.value)} className="mt-1 block min-h-11 w-full rounded border p-2" /></label>
              <label className="flex items-start gap-2"><input type="checkbox" checked={paid} disabled={busy}
                onChange={(event) => setPaid(event.target.checked)} />The supplier has already been paid and this expense has not been recorded elsewhere.</label>
              <button type="submit" disabled={!paid || busy} className="min-h-11 rounded bg-brand-evergreen px-3 text-white disabled:opacity-40">Save purchase expense</button>
              <button type="button" disabled={busy} onClick={() => setRecordPayment(false)} className="ml-3 min-h-11 underline">Cancel</button>
            </form>}
        </div>)}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </article>
  );
}

function PurchasePreparation() {
  const [search, setSearch] = useState("");
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [supplierName, setSupplierName] = useState("");
  const [supplierPhone, setSupplierPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const products = useProducts({ search, page_size: 20 });
  const draft = useCreatePurchaseOrder();
  const supplier = useCreateSupplier();
  return <div className="space-y-4 rounded-xl bg-brand-background p-4 text-sm">
    <p>Prepare a draft from saved catalogue costs. Nothing is sent to suppliers and no money is recorded.</p>
    <label className="block">Find a product to reorder<input value={search} onChange={(event) => setSearch(event.target.value)}
      className="mt-1 block min-h-11 w-full rounded border p-2" /></label>
    {products.isLoading && <p role="status">Loading products...</p>}
    {products.isError && <p role="alert">Could not load catalogue. <button type="button" className="underline" onClick={() => void products.refetch()}>Retry catalogue</button></p>}
    {!products.isLoading && !products.isError && products.data?.products.length === 0 && <p>No matching products.</p>}
    <ul className="max-h-40 overflow-auto">
      {products.data?.products.filter((item) => item.track_stock).map((item) =>
        <li key={item.id}><button type="button" className="min-h-11 text-left underline" onClick={() => {
          setProduct(item); setQuantity(Math.max(1, item.reorder_quantity));
        }}>Reorder {item.name} · {item.quantity_in_stock} in stock</button></li>)}
    </ul>
    {product && <form className="space-y-2" onSubmit={async (event) => {
      event.preventDefault(); setError(null); setNotice(null);
      if (!Number.isSafeInteger(quantity) || quantity <= 0) { setError("Enter a positive whole quantity."); return; }
      try {
        const order = await draft.mutateAsync({ productId: product.id, quantity });
        setNotice(`Draft ${order.order_number} saved. Assign a supplier below.`);
        setProduct(null);
      } catch (failure) { setError(getApiErrorMessage(failure, "Could not confirm the draft. Refresh purchases before creating another.")); }
    }}>
      <p>{product.name} · saved unit cost {money(product.cost_price)}</p>
      <label className="block">Order quantity<input type="number" min="1" step="1" required value={quantity}
        onChange={(event) => setQuantity(Number(event.target.value))} className="mt-1 block min-h-11 w-full rounded border p-2" /></label>
      <button type="submit" disabled={draft.isPending} className="min-h-11 font-semibold underline">Save purchase draft</button>
    </form>}
    <details><summary className="cursor-pointer py-2 font-semibold">Add a supplier</summary>
      <form className="mt-2 space-y-2" onSubmit={async (event) => {
        event.preventDefault(); setError(null); setNotice(null);
        if (!supplierName.trim()) { setError("Enter the supplier name."); return; }
        try {
          await supplier.mutateAsync({ name: supplierName.trim(), phone: supplierPhone.trim() || undefined });
          setSupplierName(""); setSupplierPhone(""); setNotice("Supplier saved. You can now assign them to a purchase order.");
        } catch (failure) { setError(getApiErrorMessage(failure, "Could not save this supplier.")); }
      }}>
        <label className="block">Supplier name<input required maxLength={200} value={supplierName}
          onChange={(event) => setSupplierName(event.target.value)} className="mt-1 block min-h-11 w-full rounded border p-2" /></label>
        <label className="block">Supplier phone (optional)<input type="tel" maxLength={32} value={supplierPhone}
          onChange={(event) => setSupplierPhone(event.target.value)} className="mt-1 block min-h-11 w-full rounded border p-2" /></label>
        <button type="submit" disabled={supplier.isPending} className="min-h-11 font-semibold underline">Save supplier</button>
      </form>
    </details>
    {error && <p role="alert" className="text-rose-700">{error}</p>}
    {notice && <p role="status">{notice}</p>}
  </div>;
}

export function PurchaseOrders({ canEdit, initiallyOpen = false }: { canEdit: boolean; initiallyOpen?: boolean }) {
  const [expanded, setExpanded] = useState(initiallyOpen);
  const [page, setPage] = useState(1);
  useEffect(() => { if (initiallyOpen) setExpanded(true); }, [initiallyOpen]);
  const query = usePurchaseOrders(page, expanded);
  return <details id="purchase-orders" open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}
    className="rounded-xl border border-brand-border bg-white p-4 sm:p-5">
    <summary className="cursor-pointer font-semibold">Suppliers, purchase orders & receiving</summary>
    {expanded && <div className="mt-4 space-y-4">
      <p className="text-sm text-brand-textMuted">Plan a purchase, assign a supplier, receive goods into stock, then record supplier payments in Expenses when paid.</p>
      <p className="flex flex-wrap gap-3 text-sm">
        <Link href="/dashboard/expenses" className="underline">Purchase expenses</Link>
        <Link href="/dashboard/analytics" className="underline">Business reports</Link>
        <Link href="/dashboard/tax" className="underline">Tax reports & exports</Link>
      </p>
      {canEdit && <PurchasePreparation />}
      {query.isLoading ? <p role="status">Loading purchase orders...</p> : query.error || !query.data
        ? <p role="alert">Could not load purchase orders. <button type="button" className="underline" onClick={() => void query.refetch()}>Retry purchases</button></p>
        : <>
          {query.data.orders.length === 0 && <p>No purchase orders on this page.</p>}
          {query.data.orders.map((order) => <PurchaseCard key={order.id} order={order} canEdit={canEdit} />)}
          <nav aria-label="Purchase order pages" className="flex flex-wrap items-center gap-3 text-sm">
            <button type="button" disabled={page === 1 || query.isFetching} className="min-h-11 underline disabled:opacity-40" onClick={() => setPage((value) => value - 1)}>Previous orders</button>
            <span>Page {page} · {query.data.total} orders</span>
            <button type="button" disabled={page * 20 >= query.data.total || query.isFetching} className="min-h-11 underline disabled:opacity-40" onClick={() => setPage((value) => value + 1)}>Next orders</button>
          </nav>
          <button type="button" disabled={query.isFetching} onClick={() => void query.refetch()} className="min-h-11 text-sm underline">Refresh purchases</button>
        </>}
    </div>}
  </details>;
}
