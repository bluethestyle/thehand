"use client";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent,
} from "react";
import type { CategoryBand, ItemBadge, ItemStatus, MenuItem, SakeStyle } from "@/lib/types";
import { STYLE_META, styleMeta } from "@/lib/format";
import { AdminFrame, Toggle, useToast, isAdminLeaving } from "./AdminFrame";
import { PREFECTURES, prefectureCode } from "@/lib/prefecture";
import { ImageIcon, TrashIcon, UploadIcon } from "./icons";
import f from "./admin-v2.module.css";
import s from "./item-edit.module.css";

const CATS = [
  { key: "nihonshu", label: "니혼슈" },
  { key: "yori", label: "요리" },
  { key: "shochu", label: "쇼츄" },
  { key: "drinks", label: "음료" },
];
const BADGES: { key: ItemBadge | ""; label: string }[] = [
  { key: "", label: "없음" },
  { key: "NEW", label: "NEW" },
  { key: "추천", label: "추천" },
  { key: "계절한정", label: "계절한정" },
];
const STATUS_OPTS: { key: ItemStatus; label: string; cls: string }[] = [
  { key: "selling", label: "판매 중", cls: s.segSelling },
  { key: "soldout", label: "일시 품절", cls: s.segSoldout },
  { key: "closed", label: "숨김", cls: s.segClosed },
];
const STATUS_HELP: Record<ItemStatus, string> = {
  selling: "손님 메뉴판에 보이고 주문할 수 있어요.",
  soldout: "손님 메뉴판에 ‘일시 품절’로 보여요.",
  closed: "손님 메뉴판에서 숨기고 보관해 둬요.",
};

type PriceKey = "priceGlass" | "priceTokkuri" | "priceBottle";
const PRICE_KEYS: PriceKey[] = ["priceGlass", "priceTokkuri", "priceBottle"];
type UnitOn = Record<PriceKey, boolean>;
type Form = Partial<MenuItem>;

/** 취향 지도에서 참고로 보여 줄 다른 메뉴 */
export type MapPeer = {
  id: string;
  name: string;
  mapX: number;
  mapY: number;
  style: SakeStyle | null;
};

/** 변경 감지에 쓰는 필드 (사진은 따로 바로 저장하므로 제외) */
const DIRTY_KEYS: (keyof MenuItem)[] = [
  "name", "categoryKey", "bandKey", "description", "badge", "featured", "heatable", "flagNote",
  "region", "brewery", "grade", "sommelier", "pairing", "polish", "smv", "acidity", "abv",
  "ingredient", "originNote", "halfPrice", "priceGlass", "priceTokkuri", "priceBottle",
  "status", "style", "mapX", "mapY",
];

function snapshot(form: Form, unitOn: UnitOn): string {
  const o: Record<string, unknown> = {};
  for (const k of DIRTY_KEYS) {
    const v = form[k];
    if (k === "featured" || k === "heatable") o[k] = !!v;
    else o[k] = v === "" || v === undefined ? null : v;
  }
  return JSON.stringify({ o, unitOn });
}

/** 빈 문자열은 null로 */
function txt(v: string | null | undefined): string | null {
  const t = (v ?? "").trim();
  return t ? t : null;
}
function digits(v: string): number | null {
  const d = v.replace(/[^\d]/g, "");
  return d ? Number(d) : null;
}
function clamp100(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

async function patchItem(
  id: string,
  patch: Record<string, unknown>
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/admin/items", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, patch }),
    });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: data.error };
  } catch {
    return { ok: false };
  }
}

/** 소수 입력(정미보합·도수): 입력 중인 "16." 같은 글자를 지우지 않도록 글자 상태를 따로 둔다. */
function DecimalInput({
  id,
  value,
  onChange,
  placeholder,
}: {
  id?: string;
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState(value != null ? String(value) : "");
  return (
    <input
      id={id}
      className={f.input}
      value={text}
      inputMode="decimal"
      placeholder={placeholder}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.]/g, "");
        setText(t);
        const n = Number(t);
        onChange(t && Number.isFinite(n) ? n : null);
      }}
    />
  );
}

/** 취향 지도 위치 고르기: 칸을 누르면 그 자리로. x 0 달콤 → 100 깔끔, y 0 은은 → 100 화려 */
function MapPicker({
  x,
  y,
  color,
  peers,
  onPick,
}: {
  x: number | null | undefined;
  y: number | null | undefined;
  color: string | null;
  peers: MapPeer[];
  onPick: (x: number, y: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  function place(e: MouseEvent<HTMLDivElement>) {
    const r = ref.current?.getBoundingClientRect();
    if (!r || r.width === 0 || r.height === 0) return;
    const nx = clamp100(((e.clientX - r.left) / r.width) * 100);
    const ny = clamp100(100 - ((e.clientY - r.top) / r.height) * 100);
    onPick(nx, ny);
  }
  const placed = x != null && y != null;
  return (
    <div className={s.mapWrap}>
      <span className={`${s.mapAxis} ${s.mapAxisTop}`}>향 화려</span>
      <div
        ref={ref}
        className={s.mapBox}
        onClick={place}
        role="presentation"
      >
        <span className={s.mapCrossH} />
        <span className={s.mapCrossV} />
        {peers.map((p) => (
          <span
            key={p.id}
            className={s.mapPeer}
            title={p.name}
            style={{
              left: `${p.mapX}%`,
              top: `${100 - p.mapY}%`,
              background: styleMeta(p.style)?.color ?? undefined,
            }}
          />
        ))}
        {placed && (
          <span
            className={s.mapDot}
            style={{
              left: `${x}%`,
              top: `${100 - (y ?? 0)}%`,
              background: color ?? undefined,
            }}
          />
        )}
      </div>
      <span className={`${s.mapAxis} ${s.mapAxisBottom}`}>향 은은</span>
      <span className={`${s.mapAxis} ${s.mapAxisLeft}`}>달콤</span>
      <span className={`${s.mapAxis} ${s.mapAxisRight}`}>깔끔</span>
    </div>
  );
}

export function ItemEditForm({
  item,
  bands,
  mapPeers,
  isNew = false,
}: {
  item: MenuItem;
  bands: Record<string, CategoryBand[]>;
  mapPeers: MapPeer[];
  isNew?: boolean;
}) {
  const router = useRouter();
  const { show, flash, node } = useToast();
  const [form, setForm] = useState<Form>(item);
  const [unitOn, setUnitOn] = useState<UnitOn>(() => ({
    priceGlass: item.priceGlass != null,
    priceTokkuri: item.priceTokkuri != null,
    priceBottle: item.priceBottle != null,
  }));
  const [baseline] = useState(() =>
    snapshot(item, {
      priceGlass: item.priceGlass != null,
      priceTokkuri: item.priceTokkuri != null,
      priceBottle: item.priceBottle != null,
    })
  );
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const dirty = useMemo(() => snapshot(form, unitOn) !== baseline, [form, unitOn, baseline]);

  // 새로고침·탭 닫기 전에 저장 안 한 변경 경고
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      if (isAdminLeaving()) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [dirty]);

  const set = (patch: Form) => setForm((p) => ({ ...p, ...patch }));
  const cat = form.categoryKey ?? "";
  const isNihonshu = cat === "nihonshu";
  const isShochu = cat === "shochu";
  const isAlcohol = isNihonshu || isShochu;
  const isYori = cat === "yori";
  const catBands = bands[cat] ?? [];
  const status: ItemStatus = form.status ?? "closed";

  const UNITS: { key: PriceKey; name: string; vol: string }[] = isShochu
    ? [
        { key: "priceGlass", name: "잔술", vol: "80" },
        { key: "priceBottle", name: "보틀", vol: "720" },
      ]
    : [
        { key: "priceGlass", name: "잔술", vol: "100" },
        { key: "priceTokkuri", name: "도쿠리", vol: "300" },
        { key: "priceBottle", name: "보틀", vol: "720" },
      ];

  function confirmLeave(): boolean {
    if (isNew) {
      // 아직 저장하지 않은 새 메뉴는 나갈 때 지워서 빈 메뉴가 쌓이지 않게 한다
      if (!window.confirm("새 메뉴를 저장하지 않고 나갈까요? 만들던 메뉴는 지워져요.")) return false;
      void fetch("/api/admin/items", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
        keepalive: true,
      }).catch(() => undefined);
      return true;
    }
    return !dirty || window.confirm("저장하지 않은 변경 내용이 있어요. 저장하지 않고 나갈까요?");
  }

  function goList() {
    router.push("/admin/items");
  }

  function cancel() {
    if (confirmLeave()) goList();
  }

  function changeCategory(next: string) {
    const nextBands = bands[next] ?? [];
    const keepBand = nextBands.some((b) => b.key === form.bandKey);
    set({ categoryKey: next, bandKey: keepBand ? form.bandKey : null });
  }

  function changeBand(key: string) {
    const band = catBands.find((b) => b.key === key);
    const patch: Form = { bandKey: band ? band.key : null };
    // 니혼슈는 등급 표기가 비어 있으면 고른 등급 이름으로 채운다
    if (band && isNihonshu && !txt(form.grade) && band.ko) patch.grade = band.ko.replace(/\s+/g, "");
    set(patch);
  }

  /** 저장할 가격: 켜진 단위만, 꺼진 단위는 null */
  function priceOf(key: PriceKey): number | null {
    if (isAlcohol) {
      if (isShochu && key === "priceTokkuri") return null;
      return unitOn[key] ? form[key] ?? null : null;
    }
    return key === "priceGlass" ? form.priceGlass ?? null : null;
  }

  function validate(): string | null {
    if (!txt(form.name)) return "메뉴명을 입력해 주세요.";
    if (isAlcohol) {
      for (const u of UNITS) {
        const v = form[u.key];
        if (unitOn[u.key] && !(v != null && v > 0))
          return `${u.name} 가격을 넣거나 ${u.name} 단위를 꺼 주세요.`;
      }
    }
    const anyPrice = PRICE_KEYS.some((k) => {
      const v = priceOf(k);
      return v != null && v > 0;
    });
    if (status === "selling" && !anyPrice)
      return "판매 중으로 두려면 가격을 하나 이상 넣어 주세요.";
    if (isNihonshu && (form.mapX == null) !== (form.mapY == null))
      return "취향 지도 위치는 가로·세로를 모두 넣거나 모두 비워 주세요.";
    return null;
  }

  async function save() {
    const err = validate();
    if (err) {
      show(err, { tone: "error" });
      return;
    }
    const patch: Record<string, unknown> = {
      name: txt(form.name),
      categoryKey: form.categoryKey,
      bandKey: catBands.length > 0 ? form.bandKey ?? null : null,
      description: txt(form.description),
      badge: form.badge ?? null,
      featured: !!form.featured,
    };
    if (status !== item.status) patch.status = status;
    if (isAlcohol) {
      patch.region = txt(form.region);
      patch.brewery = txt(form.brewery);
      patch.heatable = !!form.heatable;
      patch.flagNote = txt(form.flagNote);
      patch.priceGlass = priceOf("priceGlass");
      patch.priceTokkuri = priceOf("priceTokkuri");
      patch.priceBottle = priceOf("priceBottle");
    }
    if (isNihonshu) {
      patch.grade = txt(form.grade);
      patch.sommelier = txt(form.sommelier);
      patch.pairing = txt(form.pairing);
      patch.polish = form.polish ?? null;
      patch.smv = txt(form.smv);
      patch.acidity = txt(form.acidity);
      patch.abv = form.abv ?? null;
      patch.style = form.style ?? null;
      patch.mapX = form.mapX ?? null;
      patch.mapY = form.mapY ?? null;
    }
    if (isShochu) patch.ingredient = txt(form.ingredient);
    if (isYori || cat === "drinks") {
      patch.priceGlass = form.priceGlass ?? null;
      patch.originNote = isYori ? txt(form.originNote) : null;
      patch.halfPrice = isYori ? form.halfPrice ?? null : null;
    }
    setBusy(true);
    const r = await patchItem(item.id, patch);
    if (!r.ok) {
      setBusy(false);
      show(r.error ?? "저장하지 못했어요. 다시 시도해 주세요.", { tone: "error" });
      return;
    }
    flash("저장했어요");
    goList();
  }

  async function remove() {
    if (!window.confirm("이 메뉴를 영구 삭제할까요? 복구할 수 없어요.")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/items", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });
      if (res.ok) {
        flash("메뉴를 삭제했어요");
        goList();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      show(data.error ?? "삭제하지 못했어요", { tone: "error" });
    } catch {
      show("삭제하지 못했어요", { tone: "error" });
    }
    setBusy(false);
  }

  async function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    input.value = ""; // 같은 파일을 다시 골라도 동작하게
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "items");
      const up = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = (await up.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!up.ok || !data.url) {
        show(data.error ?? "사진을 올리지 못했어요", { tone: "error" });
        return;
      }
      const r = await patchItem(item.id, { imageUrl: data.url });
      if (!r.ok) {
        show(r.error ?? "사진을 메뉴에 적용하지 못했어요", { tone: "error" });
        return;
      }
      set({ imageUrl: data.url });
      show("사진을 바꿨어요");
    } catch {
      show("사진을 올리지 못했어요", { tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto() {
    if (!window.confirm("이 메뉴의 사진을 지울까요?")) return;
    setBusy(true);
    const r = await patchItem(item.id, { imageUrl: null });
    setBusy(false);
    if (!r.ok) {
      show(r.error ?? "사진을 지우지 못했어요", { tone: "error" });
      return;
    }
    set({ imageUrl: null });
    show("사진을 지웠어요");
  }

  const styleColor = styleMeta(form.style)?.color ?? null;

  const actions = (
    <>
      <button type="button" className={f.btn} disabled={busy} onClick={cancel}>
        취소
      </button>
      <button
        type="button"
        className={`${f.btn} ${f.btnPrimary}`}
        disabled={busy}
        onClick={() => void save()}
      >
        저장
      </button>
    </>
  );

  return (
    <AdminFrame
      breadcrumb={item.name || "메뉴 수정"}
      back={{ label: "메뉴 관리", href: "/admin/items" }}
      onBeforeBack={confirmLeave}
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => void onPhoto(e)}
      />
      <div className={f.pageHead}>
        <div>
          <div className={f.pageTitle}>{isNew ? "새 메뉴" : "메뉴 수정"}</div>
          {dirty && <div className={s.dirtyNote}>저장하지 않은 변경이 있어요</div>}
        </div>
        <div className={f.pageActions}>{actions}</div>
      </div>

      {/* 판매 상태 */}
      <div className={f.card}>
        <div className={f.cardTitle}>판매 상태</div>
        <div className={s.seg} role="group" aria-label="판매 상태">
          {STATUS_OPTS.map((o) => (
            <button
              key={o.key}
              type="button"
              className={`${s.segBtn} ${status === o.key ? o.cls : ""}`}
              aria-pressed={status === o.key}
              onClick={() => set({ status: o.key })}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div className={s.help}>{STATUS_HELP[status]}</div>
        {isNew && item.status === "closed" && (
          <div className={s.newNote}>
            숨김 상태로 만들어 두었어요. 내용과 가격을 채운 뒤 판매 중으로 바꾸세요.
          </div>
        )}
      </div>

      {/* 기본 정보 */}
      <div className={f.card}>
        <div className={f.cardTitle}>기본 정보</div>
        <div className={`${f.fieldGrid} ${f.cols3} ${s.stack}`}>
          <div className={f.field}>
            <label htmlFor="ie-name">메뉴명</label>
            <input
              id="ie-name"
              className={f.input}
              value={form.name ?? ""}
              onChange={(e) => set({ name: e.target.value })}
            />
          </div>
          <div className={f.field}>
            <label htmlFor="ie-cat">분류</label>
            <select
              id="ie-cat"
              className={f.select}
              value={cat}
              onChange={(e) => changeCategory(e.target.value)}
            >
              {CATS.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          {catBands.length > 0 && (
            <div className={f.field}>
              <label htmlFor="ie-band">{isNihonshu ? "등급 묶음" : "구분"}</label>
              <select
                id="ie-band"
                className={f.select}
                value={form.bandKey ?? ""}
                onChange={(e) => changeBand(e.target.value)}
              >
                <option value="">지정 안 함</option>
                {catBands.map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.ko ? `${b.ja} · ${b.ko}` : b.ja}
                  </option>
                ))}
              </select>
              {!form.bandKey && (
                <span className={s.fieldHint}>지정하지 않으면 메뉴판 맨 아래에 따로 나와요.</span>
              )}
            </div>
          )}
          <div className={f.field}>
            <label htmlFor="ie-badge">뱃지</label>
            <select
              id="ie-badge"
              className={f.select}
              value={form.badge ?? ""}
              onChange={(e) => set({ badge: (e.target.value || null) as ItemBadge | null })}
            >
              {BADGES.map((b) => (
                <option key={b.key} value={b.key}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>

          {isAlcohol && (
            <>
              <div className={f.field}>
                <label htmlFor="ie-region">{isShochu ? "산지" : "산지 (현)"}</label>
                <input
                  id="ie-region"
                  className={f.input}
                  list="ie-region-list"
                  value={form.region ?? ""}
                  onChange={(e) => set({ region: e.target.value })}
                />
                {/* 손님 산지 지도에 잡히는 현 이름을 목록으로 보여 준다 */}
                <datalist id="ie-region-list">
                  {PREFECTURES.map((p) => (
                    <option key={p.code} value={p.ko} />
                  ))}
                </datalist>
                {form.region?.trim() ? (
                  !prefectureCode(form.region) && (
                    <span className={s.fieldHint}>
                      산지 지도에서 찾을 수 없는 이름이에요. 목록의 현 이름으로 적으면 지도에 나와요.
                    </span>
                  )
                ) : (
                  <span className={s.fieldHint}>비워 두면 산지 지도에 나오지 않아요.</span>
                )}
              </div>
              <div className={f.field}>
                <label htmlFor="ie-brewery">{isShochu ? "양조장 · 도수" : "양조장"}</label>
                <input
                  id="ie-brewery"
                  className={f.input}
                  value={form.brewery ?? ""}
                  onChange={(e) => set({ brewery: e.target.value })}
                />
              </div>
              <div className={f.field}>
                <label htmlFor="ie-grade">{isShochu ? "원료" : "등급 표기"}</label>
                {isShochu ? (
                  <input
                    id="ie-grade"
                    className={f.input}
                    value={form.ingredient ?? ""}
                    placeholder="보리·고구마·흑당 등"
                    onChange={(e) => set({ ingredient: e.target.value })}
                  />
                ) : (
                  <input
                    id="ie-grade"
                    className={f.input}
                    value={form.grade ?? ""}
                    placeholder="예: 준마이다이긴죠"
                    onChange={(e) => set({ grade: e.target.value })}
                  />
                )}
              </div>
              <div className={f.field}>
                <label htmlFor="ie-flag">우측 라벨 (선택)</label>
                <input
                  id="ie-flag"
                  className={f.input}
                  value={form.flagNote ?? ""}
                  placeholder="예: 여름 한정"
                  onChange={(e) => set({ flagNote: e.target.value })}
                />
              </div>
            </>
          )}

          {isYori && (
            <div className={`${f.field} ${s.full}`}>
              <label htmlFor="ie-origin">원산지 표기 (선택)</label>
              <input
                id="ie-origin"
                className={f.input}
                value={form.originNote ?? ""}
                placeholder="예: 광어 국내산(양식)"
                onChange={(e) => set({ originNote: e.target.value })}
              />
            </div>
          )}
        </div>

        <div className={s.tagRow}>
          <label className={s.check}>
            <input
              type="checkbox"
              checked={!!form.featured}
              onChange={(e) => set({ featured: e.target.checked })}
            />
            추천 강조
          </label>
          {isAlcohol && (
            <label className={s.check}>
              <input
                type="checkbox"
                checked={!!form.heatable}
                onChange={(e) => set({ heatable: e.target.checked })}
              />
              데움 가능
            </label>
          )}
        </div>
      </div>

      {/* 설명·코멘트 */}
      <div className={f.card}>
        <div className={f.cardTitle}>설명 · 코멘트</div>
        <div className={`${f.field} ${isNihonshu ? s.gapBelow : ""}`}>
          <label htmlFor="ie-desc">메뉴 설명</label>
          <textarea
            id="ie-desc"
            className={f.textarea}
            value={form.description ?? ""}
            onChange={(e) => set({ description: e.target.value })}
          />
        </div>
        {isNihonshu && (
          <div className={`${f.fieldGrid} ${f.cols2} ${s.stack}`}>
            <div className={f.field}>
              <label htmlFor="ie-somm">소믈리에 코멘트 (선택)</label>
              <input
                id="ie-somm"
                className={f.input}
                value={form.sommelier ?? ""}
                placeholder="비워 두면 표시되지 않아요"
                onChange={(e) => set({ sommelier: e.target.value })}
              />
            </div>
            <div className={f.field}>
              <label htmlFor="ie-pair">추천 페어링 (선택)</label>
              <input
                id="ie-pair"
                className={f.input}
                value={form.pairing ?? ""}
                placeholder="예: 오뎅·전골"
                onChange={(e) => set({ pairing: e.target.value })}
              />
            </div>
          </div>
        )}
      </div>

      {/* 가격 */}
      <div className={f.card}>
        <div className={f.cardTitleRow}>
          <span className={`${f.cardTitle} ${s.titleInline}`}>
            {isAlcohol ? "판매 단위 · 가격" : "가격"}
          </span>
          {isAlcohol && <span className={f.cardHint}>파는 단위만 켜고 가격을 넣으세요</span>}
        </div>
        {isAlcohol ? (
          UNITS.map((u) => {
            const on = unitOn[u.key];
            return (
              <div key={u.key} className={f.unitRow}>
                <div className={f.unitName}>
                  <Toggle on={on} onChange={(v) => setUnitOn((p) => ({ ...p, [u.key]: v }))} />
                  {u.name}
                </div>
                <span className={f.unitUnit}>{u.vol}㎖</span>
                <input
                  className={`${f.input} ${f.unitInput}`}
                  value={on ? form[u.key] ?? "" : ""}
                  placeholder={on ? "가격 입력" : "판매 안 함"}
                  inputMode="numeric"
                  aria-label={`${u.name} 가격`}
                  disabled={!on}
                  onChange={(e) => {
                    const p: Form = {};
                    p[u.key] = digits(e.target.value);
                    set(p);
                  }}
                />
                <span className={f.unitUnit}>원</span>
              </div>
            );
          })
        ) : (
          <div className={`${f.fieldGrid} ${f.cols2} ${s.stack}`}>
            <div className={f.field}>
              <label htmlFor="ie-price">가격 (원)</label>
              <input
                id="ie-price"
                className={f.input}
                value={form.priceGlass ?? ""}
                placeholder="가격 입력"
                inputMode="numeric"
                onChange={(e) => set({ priceGlass: digits(e.target.value) })}
              />
            </div>
            {isYori && (
              <div className={f.field}>
                <label htmlFor="ie-half">하프 가격 (선택)</label>
                <input
                  id="ie-half"
                  className={f.input}
                  value={form.halfPrice ?? ""}
                  placeholder="없으면 비워 두기"
                  inputMode="numeric"
                  onChange={(e) => set({ halfPrice: digits(e.target.value) })}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* 스펙(니혼슈) */}
      {isNihonshu && (
        <div className={f.card}>
          <div className={f.cardTitle}>스펙 (선택)</div>
          <div className={`${f.fieldGrid} ${f.cols2} ${s.stack}`}>
            <div className={f.field}>
              <label htmlFor="ie-polish">정미보합 %</label>
              <DecimalInput id="ie-polish" value={form.polish} onChange={(v) => set({ polish: v })} />
            </div>
            <div className={f.field}>
              <label htmlFor="ie-smv">일본주도</label>
              <input
                id="ie-smv"
                className={f.input}
                value={form.smv ?? ""}
                placeholder="예: +6 / 비공개"
                onChange={(e) => set({ smv: e.target.value })}
              />
            </div>
            <div className={f.field}>
              <label htmlFor="ie-acid">산도</label>
              <input
                id="ie-acid"
                className={f.input}
                value={form.acidity ?? ""}
                placeholder="예: 1.6 / 비공개"
                onChange={(e) => set({ acidity: e.target.value })}
              />
            </div>
            <div className={f.field}>
              <label htmlFor="ie-abv">도수 %</label>
              <DecimalInput id="ie-abv" value={form.abv} onChange={(v) => set({ abv: v })} />
            </div>
          </div>
        </div>
      )}

      {/* 맛 스타일 · 취향 지도 (니혼슈) */}
      {isNihonshu && (
        <div className={f.card}>
          <div className={f.cardTitle}>맛 스타일 · 취향 지도</div>
          <div className={`${f.fieldGrid} ${f.cols2} ${s.stack}`}>
            <div className={f.field}>
              <label htmlFor="ie-style">맛 스타일 (지도 색)</label>
              <select
                id="ie-style"
                className={f.select}
                value={form.style ?? ""}
                onChange={(e) => set({ style: (e.target.value || null) as SakeStyle | null })}
              >
                <option value="">지정 안 함</option>
                {(Object.keys(STYLE_META) as SakeStyle[]).map((k) => (
                  <option key={k} value={k}>
                    {STYLE_META[k].ko} · {STYLE_META[k].ja}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className={s.mapLayout}>
            <MapPicker
              x={form.mapX}
              y={form.mapY}
              color={styleColor}
              peers={mapPeers}
              onPick={(x, y) => set({ mapX: x, mapY: y })}
            />
            <div className={s.mapSide}>
              <div className={s.help}>
                칸을 눌러 이 술의 자리를 정하세요. 옅은 점은 다른 메뉴예요.
              </div>
              <div className={s.mapInputs}>
                <div className={f.field}>
                  <label htmlFor="ie-mapx">맛 (0 달콤 · 100 깔끔)</label>
                  <input
                    id="ie-mapx"
                    className={f.input}
                    value={form.mapX ?? ""}
                    inputMode="numeric"
                    onChange={(e) => {
                      const n = digits(e.target.value);
                      set({ mapX: n == null ? null : clamp100(n) });
                    }}
                  />
                </div>
                <div className={f.field}>
                  <label htmlFor="ie-mapy">향 (0 은은 · 100 화려)</label>
                  <input
                    id="ie-mapy"
                    className={f.input}
                    value={form.mapY ?? ""}
                    inputMode="numeric"
                    onChange={(e) => {
                      const n = digits(e.target.value);
                      set({ mapY: n == null ? null : clamp100(n) });
                    }}
                  />
                </div>
              </div>
              {form.mapX != null || form.mapY != null ? (
                <button
                  type="button"
                  className={f.btn}
                  onClick={() => set({ mapX: null, mapY: null })}
                >
                  지도에서 빼기
                </button>
              ) : (
                <div className={s.help}>위치가 없으면 취향 지도에 나오지 않아요.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 보틀 사진 (주류) — 고르면 바로 저장 */}
      {isAlcohol && (
        <div className={f.card}>
          <div className={f.cardTitleRow}>
            <span className={`${f.cardTitle} ${s.titleInline}`}>보틀 사진</span>
            <span className={f.cardHint}>고르면 바로 적용돼요</span>
          </div>
          <div className={s.photoRow}>
            <button
              type="button"
              className={s.photoBtn}
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              aria-label={form.imageUrl ? "사진 바꾸기" : "사진 올리기"}
            >
              {form.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.imageUrl} alt="" />
              ) : (
                <span className={s.photoEmpty}>
                  <ImageIcon size={24} />
                  사진 없음
                </span>
              )}
            </button>
            <div className={s.photoSide}>
              <button
                type="button"
                className={f.btn}
                onClick={() => fileRef.current?.click()}
                disabled={busy}
              >
                <UploadIcon size={16} className={s.btnIcon} />
                {form.imageUrl ? "사진 바꾸기" : "사진 올리기"}
              </button>
              {form.imageUrl && (
                <button
                  type="button"
                  className={f.btn}
                  onClick={() => void removePhoto()}
                  disabled={busy}
                >
                  <TrashIcon size={16} className={s.btnIcon} />
                  사진 지우기
                </button>
              )}
              <div className={f.footNote}>권장: 세로형, 배경 제거</div>
            </div>
          </div>
        </div>
      )}

      <div className={s.bottomActions}>{actions}</div>

      <div className={s.deleteRow}>
        <span>삭제하면 복구할 수 없어요.</span>
        <button
          type="button"
          className={s.deleteBtn}
          onClick={() => void remove()}
          disabled={busy}
        >
          <TrashIcon size={16} />
          이 메뉴 삭제
        </button>
      </div>
      {node}
    </AdminFrame>
  );
}
