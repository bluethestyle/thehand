"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { MenuPage, PageType } from "@/lib/types";
import { AdminFrame, useToast } from "./AdminFrame";
import {
  EyeIcon,
  EyeOffIcon,
  GripIcon,
  ImageIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from "./icons";
import { Sheet } from "./Sheet";
import { LogoMark } from "@/components/brand/Logo";
import s from "./admin.module.css";

/** 사장님이 추가하는 이미지·이벤트 페이지만 삭제 가능. 표지·메뉴(카테고리)·지도·원산지 표기는 삭제 불가. */
function isDeletablePage(page: MenuPage): boolean {
  return (page.type === "image" || page.type === "event") && !page.isFixed;
}

function badgeFor(page: MenuPage): { label: string; cls: string } {
  if (page.isHidden) return { label: "숨김", cls: s.badgeHidden };
  switch (page.type) {
    case "cover":
    case "notice":
      return { label: "고정", cls: s.badgeFixed };
    case "menu":
      return { label: "메뉴", cls: s.badgeMenu };
    case "image":
      return { label: "이미지", cls: s.badgeImage };
    case "event":
      return { label: "이벤트", cls: s.badgeEvent };
    case "map":
      return { label: "지도", cls: s.badgeMap };
  }
}

const CATEGORY_BAR: Record<string, string | undefined> = {
  nihonshu: s.barNihonshu,
  shochu: s.barShochu,
  yori: s.barYori,
  drinks: s.barDrinks,
};

function Thumb({ page }: { page: MenuPage }) {
  if (page.type === "cover") {
    return (
      <div className={`${s.pageThumb} ${s.thumbCover}`}>
        <LogoMark size={26} title="" />
      </div>
    );
  }
  if (page.type === "image" || page.type === "event") {
    const tone = page.type === "event" ? s.thumbEvent : s.thumbImage;
    return (
      <div className={`${s.pageThumb} ${s.thumbPhoto} ${tone}`}>
        {page.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={s.thumbImg} src={page.imageUrl} alt="" />
        ) : (
          <ImageIcon size={20} />
        )}
      </div>
    );
  }
  if (page.type === "map") {
    return (
      <div className={`${s.pageThumb} ${page.mapKind === "taste" ? s.thumbTaste : s.thumbRegion}`}>
        <svg width="34" height="48" viewBox="0 0 34 48" aria-hidden="true">
          <line className={s.thumbAxis} x1="17" y1="6" x2="17" y2="42" />
          <line className={s.thumbAxis} x1="4" y1="24" x2="30" y2="24" />
          <circle className={s.thumbDot} cx="22" cy="16" r="3" />
          <circle className={s.thumbDot} cx="12" cy="30" r="3" />
        </svg>
      </div>
    );
  }
  const bar =
    page.type === "notice" ? s.barNotice : (CATEGORY_BAR[page.categoryKey ?? ""] ?? s.barNotice);
  return (
    <div className={s.pageThumb}>
      <span className={`${s.pageThumbBar} ${bar}`} />
      <svg className={s.thumbLines} width="34" height="48" viewBox="0 0 34 48" aria-hidden="true">
        {[8, 16, 24, 32, 40].map((y) => (
          <rect key={y} x="6" y={y} width={y % 16 === 0 ? 16 : 22} height="3" rx="1.5" />
        ))}
      </svg>
    </div>
  );
}

function SortableCard({
  page,
  index,
  busy,
  subtext,
  editable,
  onToggleHide,
  onEdit,
  onDelete,
}: {
  page: MenuPage;
  index: number;
  busy: boolean;
  subtext: string;
  editable: boolean;
  onToggleHide: () => void;
  onEdit: () => void;
  onDelete: (() => void) | null;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: page.id,
    disabled: page.isFixed,
  });
  const badge = badgeFor(page);
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${s.pageCard} ${page.isHidden ? s.pageCardHidden : ""} ${isDragging ? s.pageCardDragging : ""}`}
    >
      {page.isFixed ? (
        <span className={`${s.handle} ${s.handleLocked}`} title="고정 페이지라 순서를 바꿀 수 없습니다">
          <LockIcon size={18} />
          <span className={s.srOnly}>고정 페이지</span>
        </span>
      ) : (
        <button
          type="button"
          className={s.handle}
          {...attributes}
          {...listeners}
          aria-label={`${page.title || "페이지"} 순서 바꾸기`}
          title="끌어서 순서 바꾸기"
        >
          <GripIcon size={20} />
        </button>
      )}
      <span className={s.numBadge}>{index + 1}</span>
      <Thumb page={page} />
      <div className={s.pageMeta}>
        <div className={s.pageTitleRow}>
          <span className={s.pageTitleText}>{page.title || "이름 없음"}</span>
          <span className={`${s.typeBadge} ${badge.cls}`}>{badge.label}</span>
        </div>
        <div className={s.pageSub}>{subtext}</div>
      </div>
      <div className={s.cardActions}>
        <button
          type="button"
          className={`${s.iconBtn} ${page.isHidden ? s.iconBtnOff : ""}`}
          onClick={onToggleHide}
          disabled={busy}
          aria-label={page.isHidden ? "손님 화면에 보이기" : "손님 화면에서 숨기기"}
          title={page.isHidden ? "보이기" : "숨기기"}
        >
          {page.isHidden ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
        </button>
        <button
          type="button"
          className={`${s.iconBtn} ${editable ? "" : s.iconBtnInert}`}
          onClick={onEdit}
          aria-disabled={!editable}
          aria-label={editable ? "편집" : "자동으로 구성되는 페이지"}
          title={editable ? "편집" : "메뉴 항목 정보로 자동 구성"}
        >
          <PencilIcon size={18} />
        </button>
        {onDelete && (
          <button
            type="button"
            className={`${s.iconBtn} ${s.iconBtnDanger}`}
            onClick={onDelete}
            disabled={busy}
            aria-label="페이지 삭제"
            title="삭제"
          >
            <TrashIcon size={18} />
          </button>
        )}
      </div>
    </div>
  );
}

function normalizeFixed(arr: MenuPage[]): MenuPage[] {
  const cover = arr.find((p) => p.type === "cover");
  const notice = arr.find((p) => p.type === "notice");
  const mid = arr.filter((p) => p.type !== "cover" && p.type !== "notice");
  return [cover, ...mid, notice].filter(Boolean) as MenuPage[];
}

async function errorText(res: Response | null, fallback: string): Promise<string> {
  if (!res) return fallback;
  try {
    const data = (await res.json()) as { error?: string };
    return data.error || fallback;
  } catch {
    return fallback;
  }
}

const INSERT_KINDS: { type: PageType; label: string; desc: string }[] = [
  { type: "image", label: "이미지 페이지", desc: "한정주·추천 메뉴 사진에 가격과 문구를 붙입니다" },
  { type: "event", label: "이벤트 페이지", desc: "행사·공지 이미지에 기간과 혜택을 붙입니다" },
];

export function PageBoard({
  pages,
  itemCounts,
  soldoutCounts,
  visibleCount,
}: {
  pages: MenuPage[];
  itemCounts: Record<string, number>;
  soldoutCounts: Record<string, number>;
  visibleCount: number;
}) {
  const router = useRouter();
  const { show, flash, node } = useToast();
  const [busy, setBusy] = useState(false);
  /** 이 페이지 바로 뒤에 새 페이지를 넣는다 */
  const [insertAfter, setInsertAfter] = useState<MenuPage | null>(null);
  const [deleting, setDeleting] = useState<MenuPage | null>(null);
  const [order, setOrder] = useState<MenuPage[]>(pages);

  useEffect(() => {
    setOrder(pages);
    setBusy(false);
  }, [pages]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function subtext(page: MenuPage): string {
    switch (page.type) {
      case "cover":
        return "로고 표지";
      case "notice":
        return "원산지 표기 · 법정 표기";
      case "menu": {
        const n = itemCounts[page.categoryKey ?? ""] ?? 0;
        const so = soldoutCounts[page.categoryKey ?? ""] ?? 0;
        return so > 0 ? `${n}종 · 품절 ${so}` : `${n}종`;
      }
      case "image":
      case "event":
        return `스티커 ${page.stickers?.length ?? 0}개${page.imageUrl ? "" : " · 배경 이미지 없음"}`;
      case "map":
        return "메뉴 항목 정보로 자동 구성";
    }
  }

  function editHref(page: MenuPage): string | null {
    switch (page.type) {
      case "menu":
        return "/admin/items";
      case "image":
      case "event":
        return `/admin/page/${page.id}/stickers?from=pages`;
      case "notice":
        return "/admin/origins";
      case "cover":
        return "/admin/branding";
      case "map":
        return null;
    }
  }

  async function reorder(ids: string[], prev: MenuPage[]) {
    setBusy(true);
    const res = await fetch("/api/admin/pages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reorder", orderedIds: ids }),
    }).catch(() => null);
    if (!res || !res.ok) {
      setOrder(prev);
      setBusy(false);
      show(await errorText(res, "순서를 바꾸지 못했습니다"), { tone: "error" });
      return;
    }
    show("순서를 바꿨어요");
    router.refresh();
  }

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldI = order.findIndex((p) => p.id === active.id);
    const newI = order.findIndex((p) => p.id === over.id);
    if (oldI < 0 || newI < 0) return;
    const prev = order;
    const moved = normalizeFixed(arrayMove(order, oldI, newI));
    if (moved.every((p, i) => p.id === prev[i]?.id)) return;
    setOrder(moved); // 낙관적
    void reorder(
      moved.map((p) => p.id),
      prev
    );
  }

  async function toggleHide(page: MenuPage) {
    setBusy(true);
    const res = await fetch("/api/admin/pages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "visibility", id: page.id, isHidden: !page.isHidden }),
    }).catch(() => null);
    if (!res || !res.ok) {
      setBusy(false);
      show(await errorText(res, "바꾸지 못했습니다"), { tone: "error" });
      return;
    }
    show(page.isHidden ? "손님 화면에 다시 보입니다" : "손님 화면에서 숨겼습니다");
    router.refresh();
  }

  async function doInsert(type: PageType) {
    const after = insertAfter;
    setBusy(true);
    const res = await fetch("/api/admin/pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, afterSortOrder: after?.sortOrder }),
    }).catch(() => null);
    if (!res || !res.ok) {
      setBusy(false);
      show(await errorText(res, "페이지를 추가하지 못했습니다"), { tone: "error" });
      return;
    }
    setInsertAfter(null);
    const data = (await res.json().catch(() => ({}))) as { id?: string };
    if (data.id) {
      flash("새 페이지를 추가했어요");
      router.push(`/admin/page/${data.id}/stickers?from=pages`);
    } else {
      show("새 페이지를 추가했어요");
      router.refresh();
    }
  }

  async function doDelete() {
    const page = deleting;
    if (!page) return;
    setBusy(true);
    const res = await fetch("/api/admin/pages", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: page.id }),
    }).catch(() => null);
    if (!res || !res.ok) {
      setBusy(false);
      show(await errorText(res, "삭제하지 못했습니다"), { tone: "error" });
      return;
    }
    setDeleting(null);
    setOrder((prev) => prev.filter((p) => p.id !== page.id));
    show(`‘${page.title || "이름 없음"}’ 페이지를 지웠어요`);
    router.refresh();
  }

  const lastNonFixed = [...order].reverse().find((p) => !p.isFixed) ?? null;
  const ids = order.map((p) => p.id);

  return (
    <AdminFrame tab="pages">
      <div className={s.toolbar}>
        <div className={s.toolbarText}>
          <span className={s.toolbarMain}>
            페이지 {order.length}개 · 손님 화면 {visibleCount}장
          </span>
          <span className={s.toolbarSub}>
            손잡이를 끌어 순서를 바꿉니다. 숨긴 페이지는 손님 화면에 나오지 않습니다.
          </span>
        </div>
        <button
          type="button"
          className={s.insertBtn}
          disabled={busy || order.length === 0}
          onClick={() => setInsertAfter(lastNonFixed ?? order[0] ?? null)}
        >
          <PlusIcon size={18} />
          페이지 추가
        </button>
      </div>

      <DndContext id="dnd-pages" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {order.map((page, i) => {
            const href = editHref(page);
            return (
              <div key={page.id}>
                <SortableCard
                  page={page}
                  index={i}
                  busy={busy}
                  subtext={subtext(page)}
                  editable={!!href}
                  onToggleHide={() => toggleHide(page)}
                  onEdit={() => {
                    if (href) router.push(href);
                    else show("지도는 메뉴의 맛 정보로 자동으로 채워져요");
                  }}
                  onDelete={isDeletablePage(page) ? () => setDeleting(page) : null}
                />
                {i < order.length - 1 && (
                  <div className={s.insertDivider}>
                    <span className={s.insertLine} />
                    <button
                      type="button"
                      className={s.insertPlus}
                      onClick={() => setInsertAfter(page)}
                      aria-label={`‘${page.title || "페이지"}’ 다음에 페이지 추가`}
                      disabled={busy}
                    >
                      <span className={s.insertPlusDot}>
                        <PlusIcon size={16} />
                      </span>
                    </button>
                    <span className={s.insertLine} />
                  </div>
                )}
              </div>
            );
          })}
        </SortableContext>
      </DndContext>

      <Sheet
        open={insertAfter !== null}
        title="새 페이지 추가"
        description={insertAfter ? `‘${insertAfter.title || "이름 없음"}’ 다음에 들어갑니다.` : undefined}
        onClose={() => setInsertAfter(null)}
        closeDisabled={busy}
      >
        <div className={s.kindList}>
          {INSERT_KINDS.map((k) => (
            <button
              key={k.type}
              type="button"
              className={`${s.kindBtn} ${k.type === "event" ? s.kindEvent : s.kindImage}`}
              onClick={() => void doInsert(k.type)}
              disabled={busy}
            >
              <span className={s.kindIcon}>
                <ImageIcon size={22} />
              </span>
              <span className={s.kindText}>
                <span className={s.kindLabel}>{k.label}</span>
                <span className={s.kindDesc}>{k.desc}</span>
              </span>
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet
        open={deleting !== null}
        title={`‘${deleting?.title || "이름 없음"}’ 페이지를 삭제할까요?`}
        description={`붙여 둔 스티커 ${deleting?.stickers?.length ?? 0}개도 함께 지워지고 되돌릴 수 없습니다. 잠시 내리려면 숨기기를 쓰세요.`}
        onClose={() => setDeleting(null)}
        closeDisabled={busy}
        actions={[
          { label: "취소", onClick: () => setDeleting(null), disabled: busy },
          { label: "삭제", tone: "danger", onClick: () => void doDelete(), disabled: busy },
        ]}
      />
      {node}
    </AdminFrame>
  );
}
