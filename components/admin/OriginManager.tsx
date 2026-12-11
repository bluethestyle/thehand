"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  DndContext,
  KeyboardSensor,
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
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { OriginRow } from "@/lib/types";
import { AdminFrame, useToast } from "./AdminFrame";
import { CheckIcon, GripIcon, PlusIcon, TrashIcon } from "./icons";
import { Sheet, useLeaveGuard } from "./Sheet";
import f from "./admin-v2.module.css";
import s from "./origin-manager.module.css";

let uid = 0;
const newRow = (): OriginRow => ({
  id: `or-new-${uid++}-${Date.now().toString(36)}`,
  ingredient: "",
  origin: "",
  sortOrder: 0,
});

const LEAVE_MSG = "저장하지 않은 원산지 변경이 있습니다. 저장하지 않고 나갈까요?";

/** 저장 여부 비교용: 순서·재료·원산지·법정 표기만 본다 */
function snapshot(rows: OriginRow[]): string {
  return JSON.stringify(rows.map((r) => [r.id, r.ingredient, r.origin, !!r.required]));
}

function sortRows(rows: OriginRow[]): OriginRow[] {
  return rows.slice().sort((a, b) => a.sortOrder - b.sortOrder);
}

function Row({
  row,
  autoFocus,
  onChange,
  onDelete,
}: {
  row: OriginRow;
  autoFocus: boolean;
  onChange: (patch: Partial<OriginRow>) => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
  });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  const name = row.ingredient.trim() || "빈 행";
  return (
    <div ref={setNodeRef} style={style} className={`${s.row} ${isDragging ? s.rowDragging : ""}`}>
      <button
        type="button"
        className={s.handle}
        {...attributes}
        {...listeners}
        aria-label={`${name} 순서 바꾸기`}
        title="끌어서 순서 바꾸기"
      >
        <GripIcon size={20} />
      </button>
      <div className={s.ing}>
        <input
          className={s.input}
          value={row.ingredient}
          placeholder="재료"
          aria-label="재료"
          autoFocus={autoFocus}
          onChange={(e) => onChange({ ingredient: e.target.value })}
        />
        {row.required && <span className={s.req}>법정 표기</span>}
      </div>
      <div className={s.origin}>
        <input
          className={s.input}
          value={row.origin}
          placeholder="원산지"
          aria-label={`${name} 원산지`}
          onChange={(e) => onChange({ origin: e.target.value })}
        />
      </div>
      <button
        type="button"
        className={s.quick}
        onClick={() => onChange({ origin: "국내산" })}
        disabled={row.origin.trim() === "국내산"}
      >
        국내산
      </button>
      <button type="button" className={s.del} onClick={onDelete} aria-label={`${name} 삭제`} title="삭제">
        <TrashIcon size={18} />
      </button>
    </div>
  );
}

export function OriginManager({ origins }: { origins: OriginRow[] }) {
  const router = useRouter();
  const { show, node } = useToast();
  const [rows, setRows] = useState<OriginRow[]>(() => sortRows(origins));
  const [savedSnap, setSavedSnap] = useState<string>(() => snapshot(sortRows(origins)));
  const [busy, setBusy] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [confirmRow, setConfirmRow] = useState<OriginRow | null>(null);

  const dirty = snapshot(rows) !== savedSnap;
  useLeaveGuard(dirty, LEAVE_MSG);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setRows((prev) => {
      const oldI = prev.findIndex((r) => r.id === active.id);
      const newI = prev.findIndex((r) => r.id === over.id);
      if (oldI < 0 || newI < 0) return prev;
      return arrayMove(prev, oldI, newI);
    });
  }

  function removeRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function requestDelete(row: OriginRow) {
    if (row.required) setConfirmRow(row);
    else removeRow(row.id);
  }

  function addRow() {
    const r = newRow();
    setRows((prev) => [...prev, r]);
    setFocusId(r.id);
  }

  async function save() {
    const filled = rows.filter((r) => r.ingredient.trim() || r.origin.trim());
    if (filled.some((r) => !r.ingredient.trim())) {
      show("재료 이름이 빈 줄이 있어요", { tone: "error" });
      return;
    }
    setBusy(true);
    const payload = filled.map((r, i) => ({ ...r, sortOrder: i + 1 }));
    const res = await fetch("/api/admin/origins", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ origins: payload }),
    }).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) {
      let msg = "저장하지 못했습니다";
      if (res) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (data.error) msg = data.error;
      }
      show(msg, { tone: "error" });
      return;
    }
    const data = (await res.json().catch(() => ({}))) as { origins?: OriginRow[] };
    const next = Array.isArray(data.origins) ? data.origins : payload;
    setRows(next);
    setSavedSnap(snapshot(next));
    setFocusId(null);
    show("저장했어요. 손님 화면에 바로 반영돼요");
    router.refresh();
  }

  return (
    <AdminFrame
      tab="origins"
      onBeforeBack={() => !dirty || window.confirm(LEAVE_MSG)}
    >
      <div className={f.pageHead}>
        <div>
          <div className={f.pageTitle}>원산지 표기</div>
          <div className={f.pageSub}>
            손님 메뉴판 마지막 페이지에 나옵니다. 고친 뒤 저장해야 반영됩니다.
          </div>
        </div>
        <div className={f.pageActions}>
          <button
            type="button"
            className={`${s.saveBtn} ${dirty ? s.saveBtnOn : ""}`}
            disabled={busy || !dirty}
            onClick={() => void save()}
          >
            <CheckIcon size={18} />
            {busy ? "저장 중" : "저장"}
          </button>
        </div>
      </div>
      {dirty && (
        <div className={s.dirtyNote} role="status">
          저장하지 않은 변경이 있습니다
        </div>
      )}

      <div className={f.card}>
        {rows.length > 0 && (
          <div className={s.tableHead} aria-hidden="true">
            <span className={s.thHandle} />
            <span className={s.thIng}>재료</span>
            <span className={s.thOrigin}>원산지</span>
          </div>
        )}
        {rows.length === 0 && (
          <div className={s.empty}>아직 표기할 재료가 없어요. 아래 ‘행 추가’로 넣어 주세요.</div>
        )}
        <DndContext id="dnd-origin" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
            {rows.map((row) => (
              <Row
                key={row.id}
                row={row}
                autoFocus={row.id === focusId}
                onChange={(p) => setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...p } : r)))}
                onDelete={() => requestDelete(row)}
              />
            ))}
          </SortableContext>
        </DndContext>
        <button type="button" className={s.addRow} onClick={addRow}>
          <PlusIcon size={18} />
          행 추가
        </button>
        <p className={s.legend}>
          손잡이를 끌어 표시 순서를 바꿉니다. <span className={s.reqInline}>법정 표기</span> 항목(쌀·김치류·축산물
          등)은 지울 때 한 번 더 확인합니다.
        </p>
      </div>

      <Sheet
        open={confirmRow !== null}
        title={`‘${confirmRow?.ingredient.trim() || "이 재료"}’ 표기를 지울까요?`}
        description="법정 의무 표기 항목입니다. 메뉴에서 이 재료를 더 쓰지 않을 때만 지우세요. 저장해야 손님 화면에 반영됩니다."
        onClose={() => setConfirmRow(null)}
        actions={[
          { label: "취소", onClick: () => setConfirmRow(null) },
          {
            label: "지우기",
            tone: "danger",
            onClick: () => {
              if (confirmRow) removeRow(confirmRow.id);
              setConfirmRow(null);
            },
          },
        ]}
      />
      {node}
    </AdminFrame>
  );
}
