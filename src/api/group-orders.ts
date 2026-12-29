import { getConfig } from "@/lib/config";
import { getResponseErrorMessage } from "./errors";
import { apiClient } from "./client";

export type GroupState = "open" | "closed" | "ended";
export type MemberStatus = "paid" | "awaiting_confirmation" | "unpaid" | "cancelled" | "removed";

export interface GroupStats {
  joined: number;
  paid: number;
  awaiting_confirmation: number;
  unpaid: number;
  quantity: number;
  collected: string;
  outstanding: string;
  by_option: Record<string, number>;
}

export interface GroupOrder extends GroupStats {
  id: number;
  title: string;
  description: string | null;
  product_id: number | null;
  product_name: string | null;
  unit_price: string;
  options: string[];
  deadline: string | null;
  deadline_label: string | null;
  organiser_name: string | null;
  organiser_phone: string | null;
  status: "open" | "closed";
  state: GroupState;
  join_url: string;
  organiser_url: string;
  share_url: string;
  created_at: string | null;
}

export interface GroupMember {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  option: string | null;
  quantity: number;
  amount: string | null;
  status: MemberStatus;
  invoice_id: string | null;
  pay_url: string | null;
  joined_at: string | null;
}

export interface GroupOrderDetail extends GroupOrder {
  members: GroupMember[];
}

export interface GroupOrderInput {
  title?: string;
  description?: string | null;
  product_id?: number | null;
  unit_price?: string | null;
  options?: string[];
  deadline?: string | null;
  organiser_name?: string | null;
  organiser_phone?: string | null;
  status?: "open" | "closed";
}

export interface GroupReminder {
  member_id: number;
  name: string;
  phone: string;
  amount: string;
  pay_url: string;
  whatsapp_url: string;
}

export const groupKeys = {
  all: ["group-orders"] as const,
  detail: (id: number) => ["group-orders", id] as const,
  reminders: (id: number) => ["group-orders", id, "reminders"] as const,
};

export async function listGroupOrders() {
  const { data } = await apiClient.get<{ items: GroupOrder[] }>("/group-orders");
  return data.items;
}

export async function createGroupOrder(body: GroupOrderInput) {
  const { data } = await apiClient.post<GroupOrder>("/group-orders", body);
  return data;
}

export async function getGroupOrder(id: number) {
  const { data } = await apiClient.get<GroupOrderDetail>(`/group-orders/${id}`);
  return data;
}

export async function updateGroupOrder(id: number, body: GroupOrderInput) {
  const { data } = await apiClient.patch<GroupOrderDetail>(`/group-orders/${id}`, body);
  return data;
}

export async function getGroupReminders(id: number) {
  const { data } = await apiClient.get<{ items: GroupReminder[] }>(`/group-orders/${id}/reminders`);
  return data.items;
}

export async function downloadGroupMembersCsv(id: number) {
  const { data } = await apiClient.get<Blob>(`/group-orders/${id}/members.csv`, { responseType: "blob" });
  return data;
}

// ── Public (no login) ────────────────────────────────────────────────────────

export interface PublicGroup {
  title: string;
  description: string | null;
  unit_price: string;
  options: string[];
  deadline: string | null;
  deadline_label: string | null;
  state: GroupState;
  organiser_name: string | null;
  store: { name: string; slug: string | null };
  joined: number;
  available: number | null;
}

export interface JoinInput {
  name: string;
  phone: string;
  email?: string | null;
  option?: string | null;
  quantity: number;
}

export interface JoinResult {
  member_id: number;
  invoice_id: string;
  pay_url: string;
  amount: string;
  quantity: number;
  option: string | null;
  status: MemberStatus;
  already_joined: boolean;
}

export interface OrganiserView extends GroupStats {
  title: string;
  unit_price: string;
  deadline: string | null;
  deadline_label: string | null;
  state: GroupState;
  store: { name: string };
  join_url: string;
  members: { name: string; option: string | null; quantity: number; status: MemberStatus }[];
}

export class PublicGroupError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const publicBase = (token: string) => `${getConfig().apiBaseUrl}/public/group/${encodeURIComponent(token)}`;

/** The group a member is joining, or ``null`` when the link doesn't exist. */
export async function getPublicGroup(token: string): Promise<PublicGroup | null> {
  const res = await fetch(publicBase(token), { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new PublicGroupError("Unable to load this group order right now.", res.status);
  return (await res.json()) as PublicGroup;
}

export async function joinGroup(token: string, body: JoinInput): Promise<JoinResult> {
  const res = await fetch(`${publicBase(token)}/join`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const payload: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const fallback = res.status === 429 ? "Too many tries. Wait a minute and try again." : "Couldn't join. Try again.";
    throw new PublicGroupError(getResponseErrorMessage(payload, fallback), res.status);
  }
  return payload as JoinResult;
}

export async function getOrganiserView(token: string): Promise<OrganiserView | null> {
  const res = await fetch(`${getConfig().apiBaseUrl}/public/group/organiser/${encodeURIComponent(token)}`, {
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new PublicGroupError("Unable to load this group order right now.", res.status);
  return (await res.json()) as OrganiserView;
}

export const naira = (value: string | number) =>
  `₦${Number(value).toLocaleString("en-NG", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const MEMBER_STATUS_LABEL: Record<MemberStatus, string> = {
  paid: "Paid",
  awaiting_confirmation: "Awaiting confirmation",
  unpaid: "Not paid",
  cancelled: "Cancelled",
  removed: "Removed",
};
