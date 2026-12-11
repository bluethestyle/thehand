import { notFound } from "next/navigation";
import { getMenuData } from "@/lib/data";
import { StickerEditor } from "@/components/admin/StickerEditor";

export const dynamic = "force-dynamic";

export default async function AdminStickerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { id } = await params;
  const { from } = await searchParams;
  const data = await getMenuData();
  const page = data.pages.find((p) => p.id === id);
  if (!page || (page.type !== "image" && page.type !== "event")) notFound();
  // 페이지·순서 화면에서 들어왔으면 그리로, 아니면 공지·이벤트 목록으로 돌아감
  const fromPages = from === "pages";
  return (
    <StickerEditor
      key={page.id}
      page={page}
      backHref={fromPages ? "/admin" : "/admin/notices"}
      backLabel={fromPages ? "페이지·순서" : "공지·이벤트"}
    />
  );
}
