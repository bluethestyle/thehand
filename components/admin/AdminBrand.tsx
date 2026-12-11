"use client";
import { createContext, useContext } from "react";

/** 관리자 화면 상단바에 쓸 업로드 로고 URL. app/admin/layout.tsx 에서 내려 준다. */
const AdminLogoContext = createContext<string | null>(null);

export function AdminBrandProvider({
  logoUrl,
  children,
}: {
  logoUrl: string | null;
  children: React.ReactNode;
}) {
  return <AdminLogoContext.Provider value={logoUrl}>{children}</AdminLogoContext.Provider>;
}

export function useAdminLogoUrl(): string | null {
  return useContext(AdminLogoContext);
}
