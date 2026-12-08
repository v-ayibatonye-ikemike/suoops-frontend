import { apiClient } from "./client";

export interface SupportTicket {
  id: number;
  reference: string;
  subject: string;
  message: string;
  status: string;
  response: string | null;
  created_at: string;
}

export const getSupportTickets = async () =>
  (await apiClient.get<SupportTicket[]>("/support/tickets", { timeout: 15000 })).data;

export const createSupportTicket = async (input: { subject: string; message: string }) =>
  (await apiClient.post<SupportTicket>("/support/tickets", input, { timeout: 15000 })).data;

export const reportWebIncident = async (location: string) =>
  (await apiClient.post<{ reference: string }>("/support/incidents", { location, source: "web_error" }, { timeout: 8000 })).data;

export const addSupportDetails = async (id: number, message: string) =>
  (await apiClient.post<SupportTicket>(`/support/tickets/${id}/details`, { message }, { timeout: 15000 })).data;
