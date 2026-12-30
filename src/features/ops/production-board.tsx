"use client";

import { useState, type DragEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { formatNaira } from "@/features/stays/dates";
import { useTeamRole } from "@/features/settings/use-team-role";

import { assignBoardItem, getBoard, moveBoardItem, opsError } from "./api";
import { BoardSettings } from "./board-settings";
import { InvoiceNeeded } from "./invoice-needed";
import { BUCKETS, BUCKET_LABEL, PAYMENT_LABEL, STAGES, STAGE_LABEL, dueText } from "./labels";
import type { Board, BoardItem, BoardPerson, BoardStage } from "./types";

type View = "due" | "stage";

export function ProductionBoard() {
  const { isAdmin } = useTeamRole();
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>("due");
  const [assignee, setAssignee] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const key = ["ops-board", assignee];
  const board = useQuery({ queryKey: key, queryFn: () => getBoard(assignee) });

  const move = useMutation({
    mutationFn: ({ item, stage }: { item: BoardItem; stage: BoardStage }) => moveBoardItem(item.kind, item.id, stage),
    onMutate: () => setError(null),
    onError: (err) => setError(opsError(err, "Couldn't move this job. Refresh and try again.")),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["ops-board"] }),
  });
  const assign = useMutation({
    mutationFn: ({ item, userId }: { item: BoardItem; userId: number | null }) => assignBoardItem(item.kind, item.id, userId),
    onMutate: () => setError(null),
    onError: (err) => setError(opsError(err, "Couldn't change who is on this job.")),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["ops-board"] }),
  });

  const data = board.data;
  const actions: CardActions = {
    busy: move.isPending || assign.isPending,
    onMove: (item, stage) => move.mutate({ item, stage }),
    onAssign: isAdmin ? (item, userId) => assign.mutate({ item, userId }) : undefined,
    people: data?.people ?? [],
    canInvoice: isAdmin,
  };

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Group jobs by" className="inline-flex rounded-xl border border-slate-300 p-1">
        {(["due", "stage"] as const).map(option => <button key={option} type="button" aria-pressed={view === option}
          onClick={() => setView(option)}
          className="min-h-10 rounded-lg px-3 text-sm font-medium aria-pressed:bg-brand-evergreen aria-pressed:text-white">
          {option === "due" ? "By due date" : "By step"}
        </button>)}
      </div>
      <label className="text-sm">
        <span className="sr-only">Show jobs for</span>
        <select value={assignee} onChange={event => setAssignee(event.target.value)}
          className="min-h-11 rounded-xl border border-slate-300 bg-white px-3">
          <option value="all">Everyone&apos;s jobs</option>
          <option value="me">My jobs</option>
          {isAdmin && <option value="unassigned">Not assigned</option>}
          {isAdmin && (data?.people ?? []).map(person => <option key={person.id} value={String(person.id)}>{person.name}</option>)}
        </select>
      </label>
    </div>

    {data && <Summary board={data} />}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
    {board.isLoading && <p className="text-sm text-brand-textMuted">Loading your jobs…</p>}
    {board.isError && <p role="alert" className="text-sm text-rose-900">{opsError(board.error, "Couldn't load the board.")}</p>}
    {data && data.items.length === 0 && <EmptyBoard filtered={assignee !== "all"} />}
    {data && data.items.length > 0 && (view === "due"
      ? <DueView items={data.items} actions={actions} />
      : <StageView items={data.items} actions={actions} />)}

    {isAdmin && data && <BoardSettings settings={data.settings} />}
  </div>;
}

function Summary({ board }: { board: Board }) {
  const overdue = board.counts.overdue ?? 0;
  const today = board.counts.today ?? 0;
  return <ul className="grid grid-cols-3 gap-2 text-center text-sm" aria-label="Summary">
    <li className={`rounded-xl p-3 ${overdue ? "bg-rose-50 text-rose-900" : "bg-slate-50"}`}>
      <span className="block text-xl font-bold">{overdue}</span>Overdue
    </li>
    <li className="rounded-xl bg-slate-50 p-3"><span className="block text-xl font-bold">{today}</span>Due today</li>
    <li className={`rounded-xl p-3 ${board.at_risk ? "bg-amber-50 text-amber-900" : "bg-slate-50"}`}>
      <span className="block text-xl font-bold">{board.at_risk}</span>At risk
    </li>
  </ul>;
}

function EmptyBoard({ filtered }: { filtered: boolean }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm">
    <p className="font-semibold">{filtered ? "No jobs here." : "No jobs on the board yet."}</p>
    {!filtered && <p className="mt-1 text-brand-textMuted">
      Orders you accept show up here by their due date. <Link className="font-semibold text-brand-jadeText underline"
        href="/dashboard/storefront/orders">Log an order</Link>
    </p>}
  </div>;
}

interface CardActions {
  busy: boolean;
  onMove: (item: BoardItem, stage: BoardStage) => void;
  onAssign?: (item: BoardItem, userId: number | null) => void;
  people: BoardPerson[];
  canInvoice?: boolean;
}

function DueView({ items, actions }: { items: BoardItem[]; actions: CardActions }) {
  return <div className="space-y-5">
    {BUCKETS.map(bucket => {
      const inBucket = items.filter(item => item.due_bucket === bucket);
      if (!inBucket.length) return null;
      return <section key={bucket} aria-labelledby={`bucket-${bucket}`} className="space-y-2">
        <h2 id={`bucket-${bucket}`} className={`text-sm font-bold uppercase tracking-wide ${bucket === "overdue" ? "text-rose-800" : "text-brand-textMuted"}`}>
          {BUCKET_LABEL[bucket]} ({inBucket.length})
        </h2>
        {inBucket.map(item => <JobCard key={item.key} item={item} actions={actions} />)}
      </section>;
    })}
  </div>;
}

function StageView({ items, actions }: { items: BoardItem[]; actions: CardActions }) {
  const [over, setOver] = useState<BoardStage | null>(null);
  const drop = (stage: BoardStage) => (event: DragEvent) => {
    event.preventDefault();
    setOver(null);
    const item = items.find(entry => entry.key === event.dataTransfer.getData("text/plain"));
    if (item && item.moves.includes(stage)) actions.onMove(item, stage);
  };
  return <div className="grid gap-4 md:grid-cols-4">
    {STAGES.map(stage => {
      const inStage = items.filter(item => item.stage === stage);
      return <section key={stage} aria-labelledby={`stage-${stage}`}
        onDragOver={event => { event.preventDefault(); setOver(stage); }} onDragLeave={() => setOver(null)} onDrop={drop(stage)}
        className={`space-y-2 rounded-2xl p-2 ${over === stage ? "bg-emerald-50 ring-2 ring-emerald-600" : "bg-slate-50"}`}>
        <h2 id={`stage-${stage}`} className="px-1 text-sm font-bold">{STAGE_LABEL[stage]} ({inStage.length})</h2>
        {inStage.map(item => <JobCard key={item.key} item={item} actions={actions} draggable />)}
      </section>;
    })}
  </div>;
}

export function JobCard({ item, actions, draggable = false }: { item: BoardItem; actions: CardActions; draggable?: boolean }) {
  const payment = PAYMENT_LABEL[item.payment];
  const href = item.kind === "group" ? `/dashboard/storefront/groups/${item.id}` : "/dashboard/storefront/orders#active-orders-title";
  return <article aria-label={item.title} draggable={draggable && item.moves.length > 0}
    onDragStart={event => event.dataTransfer.setData("text/plain", item.key)}
    className={`space-y-2 rounded-2xl border bg-white p-3 shadow-sm ${item.overdue ? "border-rose-300" : item.at_risk ? "border-amber-300" : "border-slate-200"}`}>
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <Link href={href} className="font-semibold text-brand-text underline-offset-2 hover:underline">{item.title}</Link>
        {item.summary && <p className="truncate text-sm text-brand-textMuted">{item.summary}</p>}
      </div>
      {item.amount && <span className="shrink-0 text-sm font-semibold">{formatNaira(item.amount)}</span>}
    </div>
    <div className="flex flex-wrap gap-1.5 text-xs font-medium">
      <span className={`rounded-full px-2 py-1 ${item.overdue ? "bg-rose-100 text-rose-900" : "bg-slate-100 text-slate-700"}`}>
        {dueText(item.days_left)}
      </span>
      {item.at_risk && <span className="rounded-full bg-amber-100 px-2 py-1 text-amber-900">At risk: not started</span>}
      <span className={`rounded-full px-2 py-1 ${payment.tone}`}>{payment.text}</span>
      {item.cod && <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-900">Cash on delivery</span>}
      {item.kind === "group" && <span className="rounded-full bg-indigo-50 px-2 py-1 text-indigo-900">Group order</span>}
      <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700">{STAGE_LABEL[item.stage]}</span>
    </div>
    {item.members && item.members.joined > 0 && <details className="text-sm">
      <summary className="min-h-10 cursor-pointer py-2">{item.members.paid} of {item.members.joined} paid · {item.members.quantity} items</summary>
      <ul className="space-y-1 pl-2">
        {item.members.list.map((member, index) => <li key={`${member.name}-${index}`}>
          {member.name}{member.option ? ` — ${member.option}` : ""} × {member.quantity} <span className="text-brand-textMuted">({member.status})</span>
        </li>)}
      </ul>
    </details>}
    <InvoiceNeeded item={item} canInvoice={Boolean(actions.canInvoice)} />
    {item.blocked_reason && <p className="text-sm text-brand-textMuted">{item.blocked_reason}</p>}
    <div className="flex flex-wrap items-center gap-2">
      {item.moves.map(stage => <button key={stage} type="button" disabled={actions.busy} onClick={() => actions.onMove(item, stage)}
        className={`min-h-11 rounded-xl px-3 text-sm font-semibold disabled:opacity-50 ${
          STAGES.indexOf(stage) > STAGES.indexOf(item.stage) ? "bg-brand-evergreen text-white" : "border border-slate-300"}`}>
        {STAGES.indexOf(stage) > STAGES.indexOf(item.stage) ? `Move to ${STAGE_LABEL[stage]}` : `Back to ${STAGE_LABEL[stage]}`}
      </button>)}
    </div>
    {actions.onAssign
      ? <label className="flex items-center gap-2 text-sm">
        <span className="text-brand-textMuted">Who&apos;s on it</span>
        <select value={item.assignee?.id ?? ""} disabled={actions.busy}
          onChange={event => actions.onAssign?.(item, event.target.value ? Number(event.target.value) : null)}
          className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-2">
          <option value="">Nobody yet</option>
          {actions.people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
        </select>
      </label>
      : item.assignee && <p className="text-sm text-brand-textMuted">On it: {item.assignee.name}</p>}
  </article>;
}
