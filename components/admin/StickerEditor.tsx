"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { MenuPage, Sticker, StickerKind, StickerLine } from "@/lib/types";
import { stickerColor } from "@/lib/format";
import { StickerBody } from "@/components/customer/Sticker";
import { AdminFrame, useToast } from "./AdminFrame";
import { useLeaveGuard } from "./Sheet";
import {
  CheckIcon,
  ImageIcon,
  PencilIcon,
  PlusIcon,
  RotateIcon,
  TagIcon,
  TrashIcon,
  UploadIcon,
} from "./icons";
import s from "./admin.module.css";
import f from "./admin-v2.module.css";

let seq = 0;
const newId = () => `st-${Date.now().toString(36)}-${seq++}`;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type PalItem = {
  label: string;
  kind: StickerKind;
  color?: string;
  text?: string;
  subText?: string;
  lines?: StickerLine[];
};

const BADGE_PALETTE: PalItem[] = [
  { label: "계절 한정주", kind: "ribbon", color: "season" },
  { label: "잔술만 가능", kind: "pill", color: "outline" },
  { label: "일시 품절", kind: "badge", color: "soldout" },
  { label: "NEW", kind: "badge", color: "accent" },
  { label: "추천", kind: "badge", color: "reco" },
  { label: "한정 수량", kind: "circle", color: "soldout", text: "한정", subText: "00병" },
];

const LEAVE_MSG = "저장하지 않은 변경이 있습니다. 저장하지 않고 나갈까요?";

async function uploadFile(file: File, folder: string): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("folder", folder);
  const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error || "업로드하지 못했습니다");
  return data.url;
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

/** 숫자만 입력했으면 천 단위 쉼표를 붙임(24000 → 24,000). 그 밖의 글자는 그대로. */
function formatPrice(v: string): string {
  const t = v.trim();
  return /^\d+$/.test(t) ? Number(t).toLocaleString("ko-KR") : v;
}

type Saved = {
  title: string;
  subtitle: string;
  sectionTag: string;
  bgUrl: string | null;
  stickers: string; // JSON
};

export function StickerEditor({
  page,
  backHref = "/admin/notices",
  backLabel = "공지·이벤트",
}: {
  page: MenuPage;
  backHref?: string;
  backLabel?: string;
}) {
  const router = useRouter();
  const { show, node } = useToast();
  const [stickers, setStickers] = useState<Sticker[]>(page.stickers ?? []);
  const [bgUrl, setBgUrl] = useState<string | null>(page.imageUrl ?? null);
  const [title, setTitle] = useState(page.title ?? "");
  const [subtitle, setSubtitle] = useState(page.subtitle ?? "");
  const [sectionTag, setSectionTag] = useState(page.sectionTag ?? "");
  const [saved, setSaved] = useState<Saved>(() => ({
    title: (page.title ?? "").trim(),
    subtitle: (page.subtitle ?? "").trim(),
    sectionTag: (page.sectionTag ?? "").trim(),
    bgUrl: page.imageUrl ?? null,
    stickers: JSON.stringify(page.stickers ?? []),
  }));
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const stickersJson = JSON.stringify(stickers);
  const pageInfoDirty =
    title.trim() !== saved.title ||
    subtitle.trim() !== saved.subtitle ||
    sectionTag.trim() !== saved.sectionTag ||
    bgUrl !== saved.bgUrl;
  const stickersDirty = stickersJson !== saved.stickers;
  const dirty = pageInfoDirty || stickersDirty;

  const canvasRef = useRef<HTMLDivElement>(null);
  const stickerFileRef = useRef<HTMLInputElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{ id: string; sx: number; sy: number; x0: number; y0: number } | null>(null);
  const xfRef = useRef<{
    id: string;
    mode: "resize" | "rotate";
    cx: number;
    cy: number;
    startDist: number;
    startScale: number;
    startAngle: number;
    startRot: number;
  } | null>(null);

  // 저장하지 않고 새로고침·창 닫기·상단바·탭으로 나갈 때 확인
  useLeaveGuard(dirty, LEAVE_MSG);

  const sel = stickers.find((st) => st.id === selected) ?? null;
  const maxZ = stickers.reduce((m, st) => Math.max(m, st.z), 0);

  function patch(id: string, p: Partial<Sticker>) {
    setStickers((prev) => prev.map((st) => (st.id === id ? { ...st, ...p } : st)));
  }

  function add(item: PalItem) {
    const st: Sticker = {
      id: newId(),
      kind: item.kind,
      text: item.text ?? item.label,
      subText: item.subText ?? null,
      lines: item.lines ?? null,
      color: item.color ?? null,
      xPct: 50,
      yPct: 45,
      rotation: 0,
      scale: 1,
      z: maxZ + 1,
    };
    setStickers((prev) => [...prev, st]);
    setSelected(st.id);
  }
  const addPrice = () =>
    add({
      label: "가격",
      kind: "priceCard",
      text: "메뉴명 (산지)",
      lines: [{ label: "잔술 100㎖", value: "0,000" }],
    });
  const addText = () => add({ label: "문구", kind: "text", text: "문구 입력" });

  function remove(id: string) {
    setStickers((prev) => prev.filter((st) => st.id !== id));
    setSelected(null);
  }

  function patchLine(st: Sticker, i: number, p: Partial<StickerLine>) {
    const lines = (st.lines ?? []).map((ln, j) => (j === i ? { ...ln, ...p } : ln));
    patch(st.id, { lines });
  }
  function addLine(st: Sticker) {
    patch(st.id, { lines: [...(st.lines ?? []), { label: "보틀 720㎖", value: "0,000" }] });
  }
  function removeLine(st: Sticker, i: number) {
    const lines = (st.lines ?? []).filter((_, j) => j !== i);
    patch(st.id, { lines: lines.length ? lines : null });
  }

  // ── 이미지 스티커 업로드 ──
  async function onPickSticker(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadFile(file, "stickers");
      const st: Sticker = {
        id: newId(),
        kind: "image",
        text: url,
        subText: null,
        lines: null,
        color: null,
        xPct: 50,
        yPct: 45,
        rotation: 0,
        scale: 1,
        z: maxZ + 1,
      };
      setStickers((prev) => [...prev, st]);
      setSelected(st.id);
    } catch (err) {
      show((err as Error).message, { tone: "error" });
    } finally {
      setBusy(false);
      if (stickerFileRef.current) stickerFileRef.current.value = "";
    }
  }

  // ── 배경 이미지: 올리기만 하고, 페이지 반영은 ‘저장’ 때 ──
  async function onPickBg(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadFile(file, "pages");
      setBgUrl(url);
      show("배경 이미지를 올렸어요. 저장하면 손님 화면에 반영돼요");
    } catch (err) {
      show((err as Error).message, { tone: "error" });
    } finally {
      setBusy(false);
      if (bgFileRef.current) bgFileRef.current.value = "";
    }
  }

  // ── 본체 드래그(이동) ──
  function onStickerDown(e: React.PointerEvent, st: Sticker) {
    e.stopPropagation();
    e.preventDefault();
    setSelected(st.id);
    dragRef.current = { id: st.id, sx: e.clientX, sy: e.clientY, x0: st.xPct, y0: st.yPct };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onStickerMove(e: React.PointerEvent) {
    const d = dragRef.current;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!d || !rect) return;
    const dx = ((e.clientX - d.sx) / rect.width) * 100;
    const dy = ((e.clientY - d.sy) / rect.height) * 100;
    const xPct = Math.round(clamp(d.x0 + dx, 2, 98) * 10) / 10;
    const yPct = Math.round(clamp(d.y0 + dy, 3, 97) * 10) / 10;
    patch(d.id, { xPct, yPct });
  }
  function onStickerUp(e: React.PointerEvent) {
    dragRef.current = null;
    const el = e.currentTarget as HTMLElement;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
  }

  // ── 핸들(크기/회전) ──
  function onHandleDown(e: React.PointerEvent, st: Sticker, mode: "resize" | "rotate") {
    e.stopPropagation();
    e.preventDefault();
    setSelected(st.id);
    const wrap = (e.currentTarget as HTMLElement).closest("[data-stid]") as HTMLElement | null;
    const r = wrap?.getBoundingClientRect();
    if (!r) return;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    xfRef.current = {
      id: st.id,
      mode,
      cx,
      cy,
      startDist: Math.hypot(e.clientX - cx, e.clientY - cy),
      startScale: st.scale,
      startAngle: Math.atan2(e.clientY - cy, e.clientX - cx),
      startRot: st.rotation,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onHandleMove(e: React.PointerEvent) {
    const x = xfRef.current;
    if (!x) return;
    e.stopPropagation();
    if (x.mode === "resize") {
      const dist = Math.hypot(e.clientX - x.cx, e.clientY - x.cy);
      const scale = clamp((x.startScale * dist) / (x.startDist || 1), 0.3, 4);
      patch(x.id, { scale: Math.round(scale * 100) / 100 });
    } else {
      const ang = Math.atan2(e.clientY - x.cy, e.clientX - x.cx);
      const deg = x.startRot + ((ang - x.startAngle) * 180) / Math.PI;
      patch(x.id, { rotation: Math.round(deg) });
    }
  }
  function onHandleUp(e: React.PointerEvent) {
    xfRef.current = null;
    e.stopPropagation();
    const el = e.currentTarget as HTMLElement;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
  }

  async function save() {
    const t = title.trim();
    if (!t) {
      show("페이지 이름을 넣어 주세요", { tone: "error" });
      return;
    }
    setBusy(true);
    const snapshot = stickersJson;
    const info = { title: t, subtitle: subtitle.trim(), sectionTag: sectionTag.trim(), bgUrl };
    let next: Saved = saved;
    const errors: string[] = [];

    if (pageInfoDirty) {
      const p: Record<string, unknown> = {};
      if (info.title !== saved.title) p.title = info.title;
      if (info.subtitle !== saved.subtitle) p.subtitle = info.subtitle || null;
      if (info.sectionTag !== saved.sectionTag) p.sectionTag = info.sectionTag || null;
      if (info.bgUrl !== saved.bgUrl) p.imageUrl = info.bgUrl;
      const res = await fetch("/api/admin/pages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update", id: page.id, patch: p }),
      }).catch(() => null);
      if (res && res.ok) {
        next = { ...next, ...info };
      } else {
        errors.push(`페이지 정보: ${await errorText(res, "저장하지 못했습니다")}`);
      }
    }

    if (stickersDirty) {
      const res = await fetch("/api/admin/stickers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageId: page.id, stickers }),
      }).catch(() => null);
      if (res && res.ok) {
        next = { ...next, stickers: snapshot };
      } else {
        errors.push(`스티커: ${await errorText(res, "저장하지 못했습니다")}`);
      }
    }

    setSaved(next);
    setBusy(false);
    if (errors.length > 0) {
      show(errors.join(" · "), { tone: "error" });
    } else {
      show("저장했어요. 손님 화면에 바로 반영돼요");
    }
    router.refresh();
  }

  function confirmLeave(): boolean {
    return !dirty || window.confirm(LEAVE_MSG);
  }

  const status = busy ? "처리 중…" : dirty ? "저장하지 않은 변경이 있습니다" : "모두 저장됨";

  return (
    <AdminFrame
      breadcrumb={`${backLabel} › ${title.trim() || "페이지 편집"}`}
      back={{ label: backLabel, href: backHref }}
      onBeforeBack={confirmLeave}
    >
      <div className={s.editorHead}>
        <div className={s.editorHeadText}>
          <div className={f.pageTitle}>페이지 편집</div>
          <div className={`${s.saveState} ${dirty ? s.saveStateDirty : ""}`} role="status">
            {dirty && <span className={s.saveDot} aria-hidden="true" />}
            {status}
          </div>
        </div>
        <button
          type="button"
          className={`${s.saveBtnMain} ${dirty ? s.saveBtnMainOn : ""}`}
          onClick={() => void save()}
          disabled={busy || !dirty}
        >
          <CheckIcon size={18} />
          저장
        </button>
      </div>

      <div className={s.editorStageWrap}>
        <div className={s.editorCanvasWrap} ref={canvasRef} onPointerDown={() => setSelected(null)}>
          {bgUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={s.editorBg} src={bgUrl} alt="" />
          ) : (
            <div className={s.editorDrop}>
              <ImageIcon size={28} />
              <span>배경 이미지 없음</span>
            </div>
          )}
          {stickers.map((st) => {
            const isSel = selected === st.id;
            return (
              <div
                key={st.id}
                data-stid={st.id}
                className={`${s.editorItem} ${st.kind === "priceCard" ? s.editorItemFlat : ""}`}
                onPointerDown={(e) => onStickerDown(e, st)}
                onPointerMove={onStickerMove}
                onPointerUp={onStickerUp}
                onPointerCancel={onStickerUp}
                style={{
                  left: `${st.xPct}%`,
                  top: `${st.yPct}%`,
                  transform: `translate(-50%, -50%) rotate(${st.rotation}deg) scale(${st.scale})`,
                  zIndex: st.z,
                }}
              >
                <StickerBody sticker={st} />
                {isSel && (
                  <>
                    <span className={s.selBox} />
                    <span
                      className={s.rotateStalk}
                      style={{ transform: `translateX(-50%) scale(${1 / st.scale})` }}
                    />
                    <span
                      className={s.rotateHandle}
                      style={{ transform: `translateX(-50%) scale(${1 / st.scale})` }}
                      onPointerDown={(e) => onHandleDown(e, st, "rotate")}
                      onPointerMove={onHandleMove}
                      onPointerUp={onHandleUp}
                      onPointerCancel={onHandleUp}
                      aria-label="돌리기"
                    >
                      <span className={s.rotateKnob}>
                        <RotateIcon size={13} />
                      </span>
                    </span>
                    <span
                      className={s.resizeHandle}
                      style={{ transform: `scale(${1 / st.scale})` }}
                      onPointerDown={(e) => onHandleDown(e, st, "resize")}
                      onPointerMove={onHandleMove}
                      onPointerUp={onHandleUp}
                      onPointerCancel={onHandleUp}
                      aria-label="크기 조절"
                    >
                      <span className={s.resizeKnob} />
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <p className={s.stageHint}>
          스티커를 끌어 옮기고, 오른쪽 아래 점으로 크기를, 위쪽 둥근 손잡이로 방향을 바꿉니다.
        </p>
      </div>

      {sel && (
        <section className={`${s.panel} ${s.selPanel}`} aria-label="선택한 스티커">
          <div className={s.panelHead}>
            <span className={s.panelTitle}>선택한 스티커</span>
            <span className={s.panelMeta}>
              크기 {Math.round(sel.scale * 100)}% · 회전 {sel.rotation}°
            </span>
          </div>

          {(sel.kind === "ribbon" || sel.kind === "pill" || sel.kind === "badge" || sel.kind === "text") && (
            <div className={f.field}>
              <label htmlFor="st-text">문구</label>
              <input
                id="st-text"
                className={f.input}
                value={sel.text}
                onChange={(e) => patch(sel.id, { text: e.target.value })}
                placeholder="스티커 문구"
              />
            </div>
          )}

          {sel.kind === "circle" && (
            <div className={s.grid2}>
              <div className={f.field}>
                <label htmlFor="st-top">윗줄</label>
                <input
                  id="st-top"
                  className={f.input}
                  value={sel.text}
                  onChange={(e) => patch(sel.id, { text: e.target.value })}
                  placeholder="한정"
                />
              </div>
              <div className={f.field}>
                <label htmlFor="st-big">큰 글자</label>
                <input
                  id="st-big"
                  className={f.input}
                  value={sel.subText ?? ""}
                  onChange={(e) => patch(sel.id, { subText: e.target.value })}
                  placeholder="30병"
                />
              </div>
            </div>
          )}

          {sel.kind === "priceCard" && (
            <>
              <div className={s.grid2}>
                <div className={f.field}>
                  <label htmlFor="st-title">메뉴 이름</label>
                  <input
                    id="st-title"
                    className={f.input}
                    value={sel.text}
                    onChange={(e) => patch(sel.id, { text: e.target.value })}
                    placeholder="쿠보타 만쥬 (니가타)"
                  />
                </div>
                <div className={f.field}>
                  <label htmlFor="st-sub">설명 (선택)</label>
                  <input
                    id="st-sub"
                    className={f.input}
                    value={sel.subText ?? ""}
                    onChange={(e) => patch(sel.id, { subText: e.target.value })}
                    placeholder="키핑 1병당 잔술 1잔 무료"
                  />
                </div>
              </div>
              <div className={s.lineList}>
                <div className={s.lineHead}>
                  <span>단위</span>
                  <span>가격</span>
                </div>
                {(sel.lines ?? []).map((ln, i) => (
                  <div key={i} className={s.lineRow}>
                    <input
                      className={f.input}
                      value={ln.label}
                      onChange={(e) => patchLine(sel, i, { label: e.target.value })}
                      placeholder="잔술 100㎖"
                      aria-label={`${i + 1}번째 줄 단위`}
                    />
                    <input
                      className={f.input}
                      value={ln.value}
                      inputMode="numeric"
                      onChange={(e) => patchLine(sel, i, { value: e.target.value })}
                      onBlur={(e) => {
                        const v = formatPrice(e.target.value);
                        if (v !== ln.value) patchLine(sel, i, { value: v });
                      }}
                      placeholder="24,000"
                      aria-label={`${i + 1}번째 줄 가격`}
                    />
                    <button
                      type="button"
                      className={s.lineDel}
                      onClick={() => removeLine(sel, i)}
                      aria-label={`${i + 1}번째 가격 줄 삭제`}
                    >
                      <TrashIcon size={18} />
                    </button>
                  </div>
                ))}
                <button type="button" className={s.toolBtn} onClick={() => addLine(sel)}>
                  <PlusIcon size={18} />
                  가격 줄 추가
                </button>
              </div>
            </>
          )}

          <div className={s.selActions}>
            <button
              type="button"
              className={s.toolBtn}
              onClick={() => patch(sel.id, { scale: 1, rotation: 0 })}
              disabled={sel.scale === 1 && sel.rotation === 0}
            >
              <RotateIcon size={18} />
              크기·방향 초기화
            </button>
            <button
              type="button"
              className={s.toolBtn}
              onClick={() => patch(sel.id, { z: maxZ + 1 })}
              disabled={sel.z === maxZ}
            >
              맨 앞으로
            </button>
            <button type="button" className={`${s.toolBtn} ${s.toolBtnDanger}`} onClick={() => remove(sel.id)}>
              <TrashIcon size={18} />
              스티커 삭제
            </button>
          </div>
        </section>
      )}

      <section className={`${s.panel} ${s.palette}`} aria-label="스티커 추가">
        <div className={s.panelHead}>
          <span className={s.panelTitle}>스티커 추가</span>
          <span className={s.panelMeta}>누르면 가운데에 붙어요</span>
        </div>
        <div className={s.paletteRow}>
          {BADGE_PALETTE.map((item) => {
            const c = stickerColor(item.color);
            return (
              <button
                key={item.label}
                type="button"
                className={s.palChip}
                style={{ background: c.fill, color: c.text, borderColor: c.border ?? "transparent" }}
                onClick={() => add(item)}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <div className={s.paletteRow}>
          <button type="button" className={s.toolBtn} onClick={addPrice}>
            <TagIcon size={18} />
            가격 스티커
          </button>
          <button type="button" className={s.toolBtn} onClick={addText}>
            <PencilIcon size={18} />
            문구 스티커
          </button>
          <input ref={stickerFileRef} type="file" accept="image/*" hidden onChange={onPickSticker} />
          <button
            type="button"
            className={s.toolBtn}
            disabled={busy}
            onClick={() => stickerFileRef.current?.click()}
          >
            <ImageIcon size={18} />
            이미지 스티커
          </button>
        </div>
      </section>

      <section className={s.panel} aria-label="페이지 정보">
        <div className={s.panelHead}>
          <span className={s.panelTitle}>페이지 정보</span>
          <span className={s.panelMeta}>손님 화면 머리글에 보입니다</span>
        </div>
        <div className={s.grid2}>
          <div className={f.field}>
            <label htmlFor="pg-title">페이지 이름</label>
            <input
              id="pg-title"
              className={f.input}
              value={title}
              placeholder="여름 한정주"
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className={f.field}>
            <label htmlFor="pg-tag">한자 제목 (선택)</label>
            <input
              id="pg-tag"
              className={f.input}
              value={sectionTag}
              placeholder="限定"
              onChange={(e) => setSectionTag(e.target.value)}
            />
          </div>
        </div>
        <div className={`${f.field} ${s.fieldGap}`}>
          <label htmlFor="pg-sub">부제 (선택)</label>
          <input
            id="pg-sub"
            className={f.input}
            value={subtitle}
            placeholder="이번 달에만 드리는 사케"
            onChange={(e) => setSubtitle(e.target.value)}
          />
        </div>
        <div className={s.bgRow}>
          <span className={s.bgLabel}>배경 이미지</span>
          <input ref={bgFileRef} type="file" accept="image/*" hidden onChange={onPickBg} />
          <button
            type="button"
            className={s.toolBtn}
            disabled={busy}
            onClick={() => bgFileRef.current?.click()}
          >
            <UploadIcon size={18} />
            {bgUrl ? "배경 이미지 바꾸기" : "배경 이미지 올리기"}
          </button>
          {bgUrl && (
            <button
              type="button"
              className={`${s.toolBtn} ${s.toolBtnDanger}`}
              disabled={busy}
              onClick={() => setBgUrl(null)}
            >
              <TrashIcon size={18} />
              배경 이미지 지우기
            </button>
          )}
        </div>
      </section>
      {node}
    </AdminFrame>
  );
}
