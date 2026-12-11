import { notFound } from "next/navigation";
import { getMenuData } from "@/lib/data";
import { ItemEditForm, type MapPeer } from "@/components/admin/ItemEditForm";

export const dynamic = "force-dynamic";

export default async function AdminItemEdit({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const data = await getMenuData();
  const item = data.items.find((it) => it.id === id);
  if (!item) notFound();

  // 취향 지도에서 자리를 잡을 때 참고할 다른 메뉴들 (손님 화면과 같은 기준: 좌표 있음 + 숨김 아님)
  const mapPeers: MapPeer[] = data.items
    .filter((it) => it.id !== id && it.mapX != null && it.mapY != null && it.status !== "closed")
    .map((it) => ({
      id: it.id,
      name: it.name,
      mapX: it.mapX as number,
      mapY: it.mapY as number,
      style: it.style ?? null,
    }));

  return (
    <ItemEditForm
      key={item.id}
      item={item}
      bands={data.bands}
      mapPeers={mapPeers}
      isNew={sp.new === "1"}
    />
  );
}
