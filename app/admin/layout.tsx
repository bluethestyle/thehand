import { redirect } from "next/navigation";
import { isAdminAuthed } from "@/lib/auth";
import { adminConfigured, serverAnonClient, supabaseConfigured } from "@/lib/supabase";
import { AdminBrandProvider } from "@/components/admin/AdminBrand";

export const dynamic = "force-dynamic";

/** 업로드 로고 URL만 읽는다(getMenuData 와 같은 thehand_settings.branding 값). 실패하면 기본 마크. */
async function readLogoUrl(): Promise<string | null> {
  if (!supabaseConfigured) return null;
  try {
    const { data, error } = await serverAnonClient()
      .from("thehand_settings")
      .select("value")
      .eq("key", "branding")
      .maybeSingle();
    if (error || !data) return null;
    const value = (data as { value?: unknown }).value as { logoUrl?: unknown } | null | undefined;
    const url = value?.logoUrl;
    return typeof url === "string" && url.length > 0 ? url : null;
  } catch {
    return null;
  }
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Supabase가 설정된 경우엔 반드시 인증 필요(쿠키). 미설정이면 데모(읽기전용) 미리보기 허용.
  if (adminConfigured && !(await isAdminAuthed())) {
    redirect("/");
  }
  const logoUrl = await readLogoUrl();
  return <AdminBrandProvider logoUrl={logoUrl}>{children}</AdminBrandProvider>;
}
