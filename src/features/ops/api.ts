import { apiClient } from "@/api/client";
import { errorDetail } from "@/features/stays/api";

import type {
  Board, BoardPerson, BoardStage, BulkResult, Delivery, DeliveryCash, Merchant, OpsSettings, Settlement, Statement,
} from "./types";

/** The message to show for a failed request (FastAPI detail, else the fallback). */
export function opsError(error: unknown, fallback: string): string {
  const data = error && typeof error === "object" && "response" in error
    ? (error as { response?: { data?: unknown } }).response?.data : null;
  return errorDetail(data) ?? fallback;
}

export async function getBoard(assignee: string = "all") {
  return (await apiClient.get<Board>("/ops/board", { params: { assignee } })).data;
}

export async function moveBoardItem(kind: "order" | "group", id: number, stage: BoardStage) {
  return (await apiClient.post<{ stage: BoardStage }>(`/ops/board/items/${kind}/${id}/stage`, { stage })).data;
}

export async function assignBoardItem(kind: "order" | "group", id: number, userId: number | null) {
  return (await apiClient.put<{ assignee: BoardPerson | null }>(`/ops/board/items/${kind}/${id}/assignee`,
    { user_id: userId })).data;
}

export async function setGroupDue(id: number, dueAt: string | null) {
  return (await apiClient.put<{ due_at: string | null }>(`/ops/board/items/group/${id}/due`, { due_at: dueAt })).data;
}

export async function getOpsSettings() {
  return (await apiClient.get<OpsSettings>("/ops/settings")).data;
}

export async function saveOpsSettings(body: Partial<OpsSettings>) {
  return (await apiClient.put<OpsSettings>("/ops/settings", body)).data;
}

export async function getDeliveries() {
  return (await apiClient.get<{ deliveries: Delivery[] }>("/ops/deliveries")).data.deliveries;
}

export async function setCod(id: number, body: { cod: boolean; amount?: string | null; require_code: boolean }) {
  return (await apiClient.put<DeliveryCash & { code_sent_via: string | null }>(`/ops/deliveries/${id}/cod`, body)).data;
}

export async function clearCod(id: number) {
  await apiClient.delete(`/ops/deliveries/${id}/cod`);
}

export async function resendCode(id: number) {
  return (await apiClient.post<DeliveryCash & { code_sent_via: string | null }>(`/ops/deliveries/${id}/code`)).data;
}

export async function getSettlement(date?: string) {
  return (await apiClient.get<Settlement>("/ops/settlement", { params: date ? { date } : {} })).data;
}

export async function recordHandover(body: { rider_key: string; rider_name: string | null; date: string; amount: string;
  method: "cash" | "transfer"; note?: string | null }) {
  return (await apiClient.post<Settlement & { id: number }>("/ops/settlement/handover", body)).data;
}

export async function deleteHandover(id: number) {
  await apiClient.delete(`/ops/settlement/handover/${id}`);
}

export async function getMerchants() {
  return (await apiClient.get<{ merchants: Merchant[] }>("/ops/merchants")).data.merchants;
}

export type MerchantInput = { name: string; phone?: string | null; email?: string | null; pickup_address?: string | null;
  default_fee?: string | null };

export async function createMerchant(body: MerchantInput) {
  return (await apiClient.post<Merchant>("/ops/merchants", body)).data;
}

export async function updateMerchant(id: number, body: Partial<MerchantInput>) {
  return (await apiClient.patch<Merchant>(`/ops/merchants/${id}`, body)).data;
}

export async function getStatement(id: number, start: string, end: string) {
  return (await apiClient.get<Statement>(`/ops/merchants/${id}/statement`, { params: { start, end } })).data;
}

export async function downloadStatementCsv(id: number, start: string, end: string) {
  const response = await apiClient.get<Blob>(`/ops/merchants/${id}/statement`, {
    params: { start, end, format: "csv" }, responseType: "blob",
  });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `statement-${id}-${start}-${end}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function bulkDeliveries(id: number, text: string, dryRun: boolean, neededBy?: string | null) {
  return (await apiClient.post<BulkResult>(`/ops/merchants/${id}/deliveries/bulk`,
    { text, dry_run: dryRun, needed_by: neededBy || null })).data;
}
