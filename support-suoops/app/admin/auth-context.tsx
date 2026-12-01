"use client";

import { createContext, useContext } from "react";

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: string;
  is_super_admin: boolean;
}

interface AdminAuthContextType {
  user: AdminUser | null;
  token: string | null;
  requestOtp: (email: string) => Promise<{ ok: boolean; message: string }>;
  verifyOtp: (email: string, otp: string) => Promise<boolean>;
  logout: () => void;
  isLoading: boolean;
  authFetch: (url: string, options?: RequestInit) => Promise<Response>;
}

export const AdminAuthContext = createContext<AdminAuthContextType | null>(null);

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error("useAdminAuth must be used within AdminAuthProvider");
  }
  return context;
}
