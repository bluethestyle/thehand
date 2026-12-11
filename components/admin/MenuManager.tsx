"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState, type CSSProperties } from "react";
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { ItemStatus, MenuItem } from "@/lib/types";
import { formatPrice } from "@/lib/format";
import { AdminFrame, useToast } from "./AdminFrame";
import { CloseIcon, GripIcon, PencilIcon, PlusIcon, SearchIcon } from "./icons";
import f from "./admin-v2.module.css";
import s from "./menu-manager.module.css";

const CATS: { key: string; label: string }[] = [
  { key: "nihonshu", label: "니혼슈" },
  { key: "yori", label: "요리" },
  { key: "shochu", label: "쇼츄" },
  { key: "drinks", label: "음료" },
];

type PriceKey = "priceGlass" | "priceTokkuri" | "priceBottle";
type PricePatch = Partial<Record<PriceKey, number | null>>;
type Unit = { key: PriceKey; vol: string };

function unitsFor(cat: string): Unit[] {
  if (cat === "shochu")
    return [
      { key: "priceGlass", vol: "80㎖" },
      { key: "priceBottle", vol: "720㎖" },
    ];
  if (cat === "nihonshu")
    return [
      { key: "priceGlass", vol: "100㎖" },
      { key: "priceTokkuri", vol: "300㎖" },
      { key: "priceBottle", vol: "720㎖" },
    ];
  return [{ key: "priceGlass", vol: "가격" }]; // 요리·음료: 단일 가격
}

const STATUS_OPTS: { key: ItemStatus; label: string; done: string; cls: string }[] = [
  { key: "selling", label: "판매", done: "판매로 바꿨어요", cls: s.segSelling },
  { key: "soldout", label: "품절", done: "품절로 바꿨어요", cls: s.segSoldout },
  { key: "closed", label: "숨김", done: "숨김으로 바꿨어요", cls: s.segClosed },
];

/** 이름 옆 작은 표시. 품절·숨김은 행의 상태 버튼이 보여 주므로 뺀다. */
function chipsOf(it: MenuItem): string[] {
  const out: string[] = [];
  if (it.badge === "NEW") out.push("NEW");
  if (it.badge === "추천" || it.featured) out.push("추천");
  if (it.badge === "계절한정") out.push("계절한정");
  if (it.heatable) out.push("데움");
  return out;
}

function hasPrice(it: MenuItem): boolean {
  return [it.priceGlass, it.priceTokkuri, it.priceBottle].some((n) => n != null && n > 0);
}

/** 검색 비교용: 소문자 + 공백 제거 */
function norm(v: string | null | undefined): string {
  return (v ?? "").toLowerCase().replace(/\s+/g, "");
}

async function patchItem(id: string, patch: Record<string, unknown>): Promise<boolean> {
  try {
    const res = await fetch("/api/admin/items", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, patch }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** 여러 건을 동시에 보내고 성공 id와 실패 개수를 돌려준다. */
async function patchMany(
  jobs: { id: string; patch: Record<string, unknown> }[]
): Promise<{ okIds: Set<string>; failCount: number }> {
  const results = await Promise.allSettled(jobs.map((j) => patchItem(j.id, j.patch)));
  const okIds = new Set<string>();
  let failCount = 0;
  results.forEach((r, i) => {
    if (r.status === "fulfilled" && r.value) okIds.add(jobs[i].id);
    else failCount += 1;
  });
  return { okIds, failCount };
}

function resultMsg(okCount: number, failCount: number, what: string): string {
  if (failCount === 0) return `${okCount}개 ${what}`;
  return `${okCount}개 바꿈, ${failCount}개 실패`;
}

/* ───────────────────────── 행 ───────────────────────── */

function ItemRow({
  item,
  units,
  syncKey,
  onPrice,
  onStatus,
  onEdit,
  pending,
  dragDisabled,
}: {
  item: MenuItem;
  units: Unit[];
  syncKey: number;
  onPrice: (item: MenuItem, key: PriceKey, val: number | null) => void;
  onStatus: (item: MenuItem, next: ItemStatus) => void;
  onEdit: (id: string) => void;
  pending: boolean;
  dragDisabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: dragDisabled,
  });
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  const chips = chipsOf(item);
  const meta = [item.grade, item.region].filter(Boolean).join(" · ");
  const rowTone =
    item.status === "soldout" ? s.rowSoldout : item.status === "closed" ? s.rowClosed : "";

  return (
    <div ref={setNodeRef} style={style} className={`${s.row} ${rowTone}`}>
      <button
        type="button"
        className={s.handle}
        aria-label={`${item.name} 순서 옮기기`}
        disabled={dragDisabled}
        {...attributes}
        {...listeners}
      >
        <GripIcon size={20} />
      </button>

      <div className={s.main}>
        <div className={s.nameRow}>
          <span className={s.name}>{item.name}</span>
          {chips.map((c) => (
            <span key={c} className={s.chip}>
              {c}
            </span>
          ))}
        </div>
        {meta && <div className={s.meta}>{meta}</div>}
      </div>

      <div className={s.prices}>
        {units.map((u) => (
          <label key={`${u.key}-${syncKey}-${item[u.key] ?? ""}`} className={s.priceCell}>
            <input
              className={s.priceInput}
              defaultValue={item[u.key] != null ? formatPrice(item[u.key]) : ""}
              placeholder="—"
              inputMode="numeric"
              aria-label={`${item.name} ${u.vol} 가격`}
              onBlur={(e) => {
                const raw = e.target.value.replace(/[^\d]/g, "");
                const val = raw === "" ? null : Number(raw);
                if (val !== (item[u.key] ?? null)) onPrice(item, u.key, val);
                else e.target.value = val != null ? formatPrice(val) : "";
              }}
            />
            <span className={s.priceVol}>{u.vol}</span>
          </label>
        ))}
      </div>

      <div className={s.seg} role="group" aria-label={`${item.name} 판매 상태`}>
        {STATUS_OPTS.map((o) => (
          <button
            key={o.key}
            type="button"
            className={`${s.segBtn} ${item.status === o.key ? o.cls : ""}`}
            aria-pressed={item.status === o.key}
            disabled={pending}
            onClick={() => {
              if (item.status !== o.key) onStatus(item, o.key);
            }}
          >
            {o.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        className={s.editBtn}
        onClick={() => onEdit(item.id)}
        aria-label={`${item.name} 수정`}
      >
        <PencilIcon size={16} />
        <span className={s.editLabel}>수정</span>
      </button>
    </div>
  );
}

/* ───────────────────────── 가격 일괄 조정 패널 ───────────────────────── */

type AdjMode = "won" | "pct";

function adjustPrice(n: number, sign: 1 | -1, mode: AdjMode, amt: number): number {
  if (mode === "won") return Math.max(0, n + sign * amt);
  // %는 100원 단위로 반올림
  return Math.max(0, Math.round((n * (100 + sign * amt)) / 100 / 100) * 100);
}

type PreviewRow = {
  item: MenuItem;
  changes: { unit: Unit; from: number; to: number }[];
  patch: PricePatch;
};

function PricePanel({
  rows,
  units,
  catLabel,
  busy,
  onApply,
  onClose,
}: {
  rows: MenuItem[];
  units: Unit[];
  catLabel: string;
  busy: boolean;
  onApply: (jobs: { id: string; patch: PricePatch }[]) => void;
  onClose: () => void;
}) {
  const [sign, setSign] = useState<1 | -1>(1);
  const [mode, setMode] = useState<AdjMode>("won");
  const [amount, setAmount] = useState("");
  const amt = Number(amount) || 0;

  const preview = useMemo<PreviewRow[]>(() => {
    if (amt <= 0) return [];
    const out: PreviewRow[] = [];
    for (const it of rows) {
      const changes: PreviewRow["changes"] = [];
      const patch: PricePatch = {};
      for (const u of units) {
        const from = it[u.key];
        if (from == null) continue;
        const to = adjustPrice(from, sign, mode, amt);
        if (to !== from) {
          changes.push({ unit: u, from, to });
          patch[u.key] = to;
        }
      }
      if (changes.length > 0) out.push({ item: it, changes, patch });
    }
    return out;
  }, [rows, units, sign, mode, amt]);

  const single = units.length === 1;

  return (
    <div className={s.panel}>
      <div className={s.panelHead}>
        <span className={s.panelTitle}>가격 일괄 조정</span>
        <button type="button" className={s.iconBtn} onClick={onClose} aria-label="닫기">
          <CloseIcon size={18} />
        </button>
      </div>

      <div className={s.panelControls}>
        <div className={s.segPlain} role="group" aria-label="올리기 또는 내리기">
          <button
            type="button"
            className={`${s.segBtn} ${sign === 1 ? s.segOn : ""}`}
            aria-pressed={sign === 1}
            onClick={() => setSign(1)}
          >
            올리기
          </button>
          <button
            type="button"
            className={`${s.segBtn} ${sign === -1 ? s.segOn : ""}`}
            aria-pressed={sign === -1}
            onClick={() => setSign(-1)}
          >
            내리기
          </button>
        </div>
        <input
          className={s.amountInput}
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
          inputMode="numeric"
          placeholder={mode === "won" ? "1000" : "5"}
          aria-label="조정 폭"
        />
        <div className={s.segPlain} role="group" aria-label="단위">
          <button
            type="button"
            className={`${s.segBtn} ${mode === "won" ? s.segOn : ""}`}
            aria-pressed={mode === "won"}
            onClick={() => setMode("won")}
          >
            원
          </button>
          <button
            type="button"
            className={`${s.segBtn} ${mode === "pct" ? s.segOn : ""}`}
            aria-pressed={mode === "pct"}
            onClick={() => setMode("pct")}
          >
            %
          </button>
        </div>
      </div>
      <div className={s.panelHint}>
        {catLabel} 전체 메뉴에 적용해요.
        {mode === "pct" ? " %로 조정하면 100원 단위로 반올림해요." : ""}
      </div>

      {amt > 0 && (
        <div className={s.previewBox}>
          {preview.length === 0 ? (
            <div className={s.previewEmpty}>바뀌는 가격이 없어요.</div>
          ) : (
            preview.map((p) => (
              <div key={p.item.id} className={s.previewRow}>
                <span className={s.previewName}>{p.item.name}</span>
                <span className={s.previewChanges}>
                  {p.changes.map((c) => (
                    <span key={c.unit.key} className={s.previewChange}>
                      {!single && <span className={s.previewVol}>{c.unit.vol}</span>}
                      {formatPrice(c.from)} → {formatPrice(c.to)}
                    </span>
                  ))}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      <div className={s.panelActions}>
        <button type="button" className={f.btn} onClick={onClose} disabled={busy}>
          취소
        </button>
        <button
          type="button"
          className={`${f.btn} ${f.btnPrimary}`}
          disabled={busy || preview.length === 0}
          onClick={() => onApply(preview.map((p) => ({ id: p.item.id, patch: p.patch })))}
        >
          {preview.length > 0 ? `${preview.length}개 적용` : "적용"}
        </button>
      </div>
    </div>
  );
}

/* ───────────────────────── 화면 ───────────────────────── */

export function MenuManager({ items: initial }: { items: MenuItem[] }) {
  const router = useRouter();
  const { show, node } = useToast();
  const [busy, setBusy] = useState(false);
  const [cat, setCat] = useState("nihonshu");
  const [items, setItems] = useState<MenuItem[]>(initial);
  const [query, setQuery] = useState("");
  const [pricePanel, setPricePanel] = useState(false);
  const [pending, setPending] = useState<Set<string>>(() => new Set());

  // router.refresh() 뒤 서버에서 새 목록이 오면 그대로 다시 맞춘다 (가격 입력칸도 새로 그림)
  const [prevInitial, setPrevInitial] = useState(initial);
  const [syncKey, setSyncKey] = useState(0);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setItems(initial);
    setSyncKey((k) => k + 1);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } })
  );

  const catLabel = CATS.find((c) => c.key === cat)?.label ?? "";
  const units = useMemo(() => unitsFor(cat), [cat]);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const it of items)
      if (it.status !== "closed") m[it.categoryKey] = (m[it.categoryKey] ?? 0) + 1;
    return m;
  }, [items]);

  /** 현재 분류 전체 (일괄 조정·순서 변경 기준) */
  const rows = useMemo(
    () => items.filter((it) => it.categoryKey === cat).sort((a, b) => a.sortOrder - b.sortOrder),
    [items, cat]
  );

  const q = norm(query);
  const searching = q.length > 0;
  const visibleRows = useMemo(
    () =>
      q.length > 0
        ? rows.filter((it) => norm(it.name).includes(q) || norm(it.brewery).includes(q))
        : rows,
    [rows, q]
  );

  function setPendingFor(id: string, on: boolean) {
    setPending((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function patchLocal(id: string, patch: Partial<MenuItem>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  async function onPrice(item: MenuItem, key: PriceKey, val: number | null) {
    const before: PricePatch = {};
    before[key] = item[key] ?? null;
    const after: PricePatch = {};
    after[key] = val;
    patchLocal(item.id, after);
    const okres = await patchItem(item.id, after);
    if (okres) show("가격을 저장했어요");
    else {
      patchLocal(item.id, before);
      setSyncKey((k) => k + 1); // 입력칸을 원래 값으로 되돌림
      show("가격을 저장하지 못했어요", { tone: "error" });
    }
  }

  async function changeStatus(item: MenuItem, next: ItemStatus, isUndo = false) {
    const prevStatus = item.status;
    if (next === "selling" && !isUndo && !hasPrice(item)) {
      show("가격이 없어 판매로 바꿀 수 없어요. 수정 화면에서 가격을 넣어 주세요.", {
        tone: "error",
      });
      return;
    }
    setPendingFor(item.id, true);
    patchLocal(item.id, { status: next });
    const okres = await patchItem(item.id, { status: next });
    setPendingFor(item.id, false);
    if (!okres) {
      patchLocal(item.id, { status: prevStatus });
      show("상태를 바꾸지 못했어요", { tone: "error" });
      return;
    }
    if (isUndo) {
      show("되돌렸어요");
      return;
    }
    const done = STATUS_OPTS.find((o) => o.key === next)?.done ?? "바꿨어요";
    show(done, {
      action: {
        label: "되돌리기",
        onClick: () => {
          void changeStatus({ ...item, status: next }, prevStatus, true);
        },
      },
    });
  }

  async function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (searching || !over || active.id === over.id) return;
    const ids = rows.map((r) => r.id);
    const oldI = ids.indexOf(String(active.id));
    const newI = ids.indexOf(String(over.id));
    if (oldI < 0 || newI < 0) return;
    const newIds = arrayMove(ids, oldI, newI);
    const prevOrder = new Map(rows.map((r) => [r.id, r.sortOrder]));
    const order = new Map(newIds.map((id, i) => [id, i + 1]));
    setItems((prev) =>
      prev.map((it) => {
        const o = order.get(it.id);
        return o != null ? { ...it, sortOrder: o } : it;
      })
    );
    let errMsg: string | null = null;
    try {
      const res = await fetch("/api/admin/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reorder", orderedIds: newIds }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        errMsg = data.error ?? "순서를 저장하지 못했어요";
      }
    } catch {
      errMsg = "순서를 저장하지 못했어요";
    }
    if (errMsg) {
      // 일부만 저장됐을 수 있으니 원래 순서로 돌린 뒤 서버 값으로 다시 맞춘다
      setItems((prev) =>
        prev.map((it) => {
          const o = prevOrder.get(it.id);
          return o != null ? { ...it, sortOrder: o } : it;
        })
      );
      show(errMsg, { tone: "error" });
      router.refresh();
    } else show("순서를 바꿨어요");
  }

  async function addItem() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryKey: cat, name: "새 메뉴" }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (res.ok && data.id) {
        router.push(`/admin/items/${data.id}?new=1`);
        return;
      }
      show(data.error ?? "메뉴를 추가하지 못했어요", { tone: "error" });
    } catch {
      show("메뉴를 추가하지 못했어요", { tone: "error" });
    }
    setBusy(false);
  }

  async function applyPrices(jobs: { id: string; patch: PricePatch }[]) {
    setBusy(true);
    const { okIds, failCount } = await patchMany(jobs);
    const byId = new Map(jobs.map((j) => [j.id, j.patch]));
    setItems((prev) =>
      prev.map((it) => (okIds.has(it.id) ? { ...it, ...(byId.get(it.id) ?? {}) } : it))
    );
    setSyncKey((k) => k + 1);
    setBusy(false);
    setPricePanel(false);
    show(resultMsg(okIds.size, failCount, "메뉴 가격을 바꿨어요"), {
      tone: failCount > 0 ? "error" : "ok",
    });
    router.refresh();
  }

  async function clearSoldout() {
    const sold = rows.filter((it) => it.status === "soldout");
    if (sold.length === 0) {
      show("품절인 메뉴가 없어요");
      return;
    }
    const targets = sold.filter(hasPrice);
    const skipped = sold.length - targets.length;
    if (targets.length === 0) {
      show("품절 메뉴에 가격이 없어 그대로 뒀어요. 수정 화면에서 가격을 넣어 주세요.", {
        tone: "error",
      });
      return;
    }
    setBusy(true);
    const { okIds, failCount } = await patchMany(
      targets.map((it) => ({ id: it.id, patch: { status: "selling" } }))
    );
    const selling: ItemStatus = "selling";
    setItems((prev) => prev.map((it) => (okIds.has(it.id) ? { ...it, status: selling } : it)));
    setBusy(false);
    const base = resultMsg(okIds.size, failCount, "메뉴의 품절을 해제했어요");
    show(skipped > 0 ? `${base} (가격 없는 ${skipped}개는 그대로)` : base, {
      tone: failCount > 0 ? "error" : "ok",
    });
  }

  async function clearTags() {
    const targets = rows.filter((it) => it.badge || it.featured || it.heatable || it.flagNote);
    if (targets.length === 0) {
      show("지울 태그가 없어요");
      return;
    }
    if (
      !window.confirm(
        `${catLabel} 메뉴 ${targets.length}개의 태그(NEW·추천·계절한정·데움·우측 라벨)를 모두 지울까요?`
      )
    )
      return;
    setBusy(true);
    const cleared: Partial<MenuItem> = {
      badge: null,
      featured: false,
      heatable: false,
      flagNote: null,
    };
    const { okIds, failCount } = await patchMany(
      targets.map((it) => ({ id: it.id, patch: { ...cleared } }))
    );
    setItems((prev) => prev.map((it) => (okIds.has(it.id) ? { ...it, ...cleared } : it)));
    setBusy(false);
    show(resultMsg(okIds.size, failCount, "메뉴의 태그를 지웠어요"), {
      tone: failCount > 0 ? "error" : "ok",
    });
    router.refresh();
  }

  return (
    <AdminFrame tab="menu">
      {/* 일괄 조정 */}
      <div className={f.card}>
        <div className={s.bulkHead}>
          <span className={s.bulkTitle}>일괄 조정</span>
          <span className={s.bulkScope}>적용 범위: {catLabel} 전체</span>
        </div>
        {pricePanel ? (
          <PricePanel
            key={cat}
            rows={rows}
            units={units}
            catLabel={catLabel}
            busy={busy}
            onApply={(jobs) => void applyPrices(jobs)}
            onClose={() => setPricePanel(false)}
          />
        ) : (
          <div className={s.bulkBtns}>
            <button className={s.bulkBtn} onClick={() => setPricePanel(true)} disabled={busy}>
              가격 일괄 조정
            </button>
            <button className={s.bulkBtn} onClick={() => void clearSoldout()} disabled={busy}>
              품절 모두 해제
            </button>
            <button className={s.bulkBtn} onClick={() => void clearTags()} disabled={busy}>
              태그 모두 지우기
            </button>
          </div>
        )}
      </div>

      {/* 분류 + 새 메뉴 */}
      <div className={s.subtabs}>
        <div className={s.subtabList}>
          {CATS.map((c) => (
            <button
              key={c.key}
              className={`${s.subtab} ${c.key === cat ? s.subtabActive : ""}`}
              aria-pressed={c.key === cat}
              onClick={() => {
                setCat(c.key);
                setQuery("");
              }}
            >
              {c.label} <span className={s.subtabCount}>{counts[c.key] ?? 0}</span>
            </button>
          ))}
        </div>
        <button className={s.newBtn} onClick={() => void addItem()} disabled={busy}>
          <PlusIcon size={18} />
          새 메뉴
        </button>
      </div>

      {/* 검색 */}
      <div className={s.searchBox}>
        <SearchIcon size={18} className={s.searchIcon} />
        <input
          className={s.searchInput}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`${catLabel}에서 이름으로 찾기`}
          aria-label="메뉴 이름 검색"
        />
        {query && (
          <button
            type="button"
            className={s.iconBtn}
            onClick={() => setQuery("")}
            aria-label="검색어 지우기"
          >
            <CloseIcon size={16} />
          </button>
        )}
      </div>
      <div className={s.listHint}>
        {searching
          ? "검색 중에는 순서를 바꿀 수 없어요"
          : "손잡이를 끌어 순서 변경 · 가격은 칸에서 바로 수정"}
      </div>

      {rows.length === 0 ? (
        <div className={s.empty}>
          <div>아직 {catLabel} 메뉴가 없어요.</div>
          <button className={s.emptyBtn} onClick={() => void addItem()} disabled={busy}>
            <PlusIcon size={16} />
            새 메뉴 추가
          </button>
        </div>
      ) : visibleRows.length === 0 ? (
        <div className={s.empty}>
          <div>‘{query.trim()}’에 맞는 메뉴가 없어요.</div>
          <button className={s.emptyBtn} onClick={() => setQuery("")}>
            검색어 지우기
          </button>
        </div>
      ) : (
        <DndContext
          id="dnd-menu"
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(e) => void onDragEnd(e)}
        >
          <SortableContext
            items={visibleRows.map((r) => r.id)}
            strategy={verticalListSortingStrategy}
          >
            {visibleRows.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                units={units}
                syncKey={syncKey}
                onPrice={(it, key, val) => void onPrice(it, key, val)}
                onStatus={(it, next) => void changeStatus(it, next)}
                onEdit={(id) => router.push(`/admin/items/${id}`)}
                pending={pending.has(item.id)}
                dragDisabled={searching}
              />
            ))}
          </SortableContext>
        </DndContext>
      )}

      {rows.length > 0 && !searching && (
        <button className={s.addFooter} onClick={() => void addItem()} disabled={busy}>
          <PlusIcon size={16} />
          새 메뉴 추가
        </button>
      )}
      <div className={s.note}>
        변경 내용은 저장하는 즉시 손님 메뉴판에 반영돼요. 새 메뉴는 숨김 상태로 만들어져요.
      </div>
      {node}
    </AdminFrame>
  );
}
