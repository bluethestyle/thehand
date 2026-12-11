import { randomUUID } from "node:crypto";
import { adminClient } from "@/lib/supabase";
import { fail, guard, ok } from "@/lib/admin-api";
import type { Sticker, StickerKind, StickerLine } from "@/lib/types";

export const dynamic = "force-dynamic";

const KINDS: StickerKind[] = ["ribbon", "circle", "pill", "badge", "priceCard", "image", "text"];

function num(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function cleanLines(v: unknown): StickerLine[] | null {
  if (!Array.isArray(v)) return null;
  const lines = v
    .filter((ln): ln is { label?: unknown; value?: unknown } => !!ln && typeof ln === "object")
    .map((ln) => ({
      label: typeof ln.label === "string" ? ln.label : "",
      value: typeof ln.value === "string" ? ln.value : "",
    }))
    .filter((ln) => ln.label.trim() !== "" || ln.value.trim() !== "");
  return lines.length ? lines : null;
}

/**
 * 한 페이지의 스티커 배치를 저장.
 * 예전에는 전부 지우고 다시 넣어서, 넣기가 실패하면 스티커가 모두 사라졌다.
 * 지금은 ① id 기준 upsert(있으면 갱신, 없으면 추가) → ② 이번 목록에 없는 것만 삭제 순서라,
 * ①이 실패하면 기존 배치가 그대로 남는다. (id 는 text 기본키, 클라이언트에서 만든 값을 그대로 씀)
 */
export async function PUT(req: Request) {
  const g = await guard();
  if (g) return g;
  const { pageId, stickers } = (await req.json().catch(() => ({}))) as {
    pageId?: string;
    stickers?: Sticker[];
  };
  if (!pageId || !Array.isArray(stickers)) return fail("pageId와 stickers가 필요합니다.");
  if (stickers.some((st) => !st || !KINDS.includes(st.kind)))
    return fail("알 수 없는 스티커 종류가 있습니다.");

  const sb = adminClient();

  // 이 페이지에 지금 저장된 스티커 id
  const { data: current, error: curErr } = await sb
    .from("thehand_stickers")
    .select("id")
    .eq("page_id", pageId);
  if (curErr) return fail(curErr.message, 500);
  const currentIds = new Set<string>(((current ?? []) as { id: string }[]).map((r) => r.id));

  // 다른 페이지 스티커와 id가 겹치면(드묾) 새 id를 붙여 남의 스티커를 덮어쓰지 않게 함
  const outside = stickers
    .map((st) => st.id)
    .filter((id): id is string => typeof id === "string" && id !== "" && !currentIds.has(id));
  const foreign = new Set<string>();
  if (outside.length > 0) {
    const { data: taken, error: takenErr } = await sb
      .from("thehand_stickers")
      .select("id, page_id")
      .in("id", outside);
    if (takenErr) return fail(takenErr.message, 500);
    for (const r of (taken ?? []) as { id: string; page_id: string }[]) {
      if (r.page_id !== pageId) foreign.add(r.id);
    }
  }

  const seen = new Set<string>();
  const rows = stickers.map((st) => {
    let id = typeof st.id === "string" ? st.id : "";
    if (!id || seen.has(id) || foreign.has(id)) id = `st-${randomUUID().slice(0, 8)}`;
    seen.add(id);
    return {
      id,
      page_id: pageId,
      kind: st.kind,
      text: typeof st.text === "string" ? st.text : "",
      sub_text: typeof st.subText === "string" && st.subText.trim() !== "" ? st.subText : null,
      lines: cleanLines(st.lines),
      color: st.color ?? null,
      x_pct: num(st.xPct, 50),
      y_pct: num(st.yPct, 50),
      rotation: num(st.rotation, 0),
      scale: num(st.scale, 1),
      z: Math.round(num(st.z, 1)),
    };
  });

  if (rows.length > 0) {
    const { error } = await sb.from("thehand_stickers").upsert(rows, { onConflict: "id" });
    if (error) return fail(`저장하지 못했습니다. 기존 배치는 그대로입니다. (${error.message})`, 500);
  }

  const stale = [...currentIds].filter((id) => !seen.has(id));
  if (stale.length > 0) {
    const { error } = await sb
      .from("thehand_stickers")
      .delete()
      .eq("page_id", pageId)
      .in("id", stale);
    if (error)
      return fail(
        `변경은 저장했지만 지운 스티커 ${stale.length}개가 아직 남아 있습니다. 다시 저장해 주세요. (${error.message})`,
        500
      );
  }
  return ok();
}
