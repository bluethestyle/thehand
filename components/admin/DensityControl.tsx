"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { DensitySettings, MenuItem } from "@/lib/types";
import { fontScale } from "@/lib/menu";
import { formatPrice } from "@/lib/format";
import { AdminFrame, useToast } from "./AdminFrame";
import { ChevronLeftIcon } from "./icons";
import f from "./admin-v2.module.css";
import st from "./settings.module.css";

/*
 * 저장 값은 그대로 itemsPerPage(2~10)·fontScaleOffset(-2~+2).
 * 손님 화면은 이 값으로 메뉴 목록의 글자 배율(fontScale)만 정한다(페이지 분할 없음).
 * itemsPerPage 2~4는 배율이 같으므로(상한 1.35) 슬라이더는 4~10만 쓰고, 오른쪽일수록 크게 보이도록 뒤집는다.
 */
const SIZE_MIN_ITEMS = 4;
const SIZE_MAX_ITEMS = 10;
const PREVIEW_COUNT = 3;

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function DensityControl({
  initial,
  items,
}: {
  initial: DensitySettings;
  items: MenuItem[];
}) {
  const router = useRouter();
  const { show, node } = useToast();
  const [n, setN] = useState(initial.itemsPerPage);
  const [off, setOff] = useState(initial.fontScaleOffset);
  const [saved, setSaved] = useState<DensitySettings>(initial);
  const [busy, setBusy] = useState(false);

  const baseScale = fontScale(n, 0);
  const scale = fontScale(n, off);
  const sizeStep = SIZE_MAX_ITEMS - Math.min(SIZE_MAX_ITEMS, Math.max(SIZE_MIN_ITEMS, n));
  const previewItems = items.slice(0, PREVIEW_COUNT);
  const dirty = n !== saved.itemsPerPage || off !== saved.fontScaleOffset;

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/density", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemsPerPage: n, fontScaleOffset: off }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        show(data.error ?? "글자 크기를 저장하지 못했습니다.", { tone: "error" });
        return;
      }
      setSaved({ itemsPerPage: n, fontScaleOffset: off });
      show("글자 크기를 저장했어요");
      router.refresh();
    } catch {
      show("연결이 끊겨 저장하지 못했어요.", { tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminFrame tab="settings">
      <Link href="/admin/settings" className={st.backLink}>
        <ChevronLeftIcon size={20} />
        <span>설정</span>
      </Link>
      <div className={f.pageHead}>
        <div>
          <div className={f.pageTitle}>글자 크기</div>
          <div className={f.pageSub}>
            손님 화면 메뉴 목록에서 술 이름과 설명 글자의 크기를 정합니다.
          </div>
        </div>
      </div>

      <div className={f.card}>
        <div className={st.sliderBlock}>
          <div className={st.sliderTop}>
            <label className={st.sliderLabel} htmlFor="density-size">
              기본 크기
            </label>
            <span className={st.sliderValue}>{pct(baseScale)}</span>
          </div>
          <input
            id="density-size"
            className={st.range}
            type="range"
            min={0}
            max={SIZE_MAX_ITEMS - SIZE_MIN_ITEMS}
            step={1}
            value={sizeStep}
            onChange={(e) => setN(SIZE_MAX_ITEMS - Number(e.target.value))}
          />
          <div className={st.rangeEnds}>
            <span>작게</span>
            <span>크게</span>
          </div>
        </div>

        <div className={st.sliderBlock}>
          <div className={st.sliderTop}>
            <label className={st.sliderLabel} htmlFor="density-offset">
              미세 조정
            </label>
            <span className={st.sliderValue}>
              {off > 0 ? `+${off}` : off}단계
            </span>
          </div>
          <input
            id="density-offset"
            className={st.range}
            type="range"
            min={-2}
            max={2}
            step={1}
            value={off}
            onChange={(e) => setOff(Number(e.target.value))}
          />
          <div className={st.rangeEnds}>
            <span>-2</span>
            <span>+2</span>
          </div>
          <div className={st.hint}>한 단계마다 기본 크기에서 4%씩 키우거나 줄입니다.</div>
        </div>
      </div>

      <div className={f.card}>
        <div className={st.previewTitle}>미리 보기 · {pct(scale)}</div>
        <div className={st.preview}>
          {previewItems.length === 0 ? (
            <div className={st.previewEmpty}>미리 볼 메뉴가 없어요.</div>
          ) : (
            previewItems.map((it) => (
              <div key={it.id} className={st.previewRow}>
                <div className={st.previewText}>
                  <span className={st.previewName} style={{ fontSize: 17.5 * scale }}>
                    {it.name}
                  </span>
                  {it.description && (
                    <span className={st.previewDesc} style={{ fontSize: 12 * scale }}>
                      {it.description}
                    </span>
                  )}
                </div>
                <span className={st.previewPrice}>{formatPrice(it.priceGlass)}</span>
              </div>
            ))
          )}
        </div>
        <div className={f.footNote}>처음 값은 100%예요. 저장하면 모든 태블릿에 바로 반영돼요.</div>
      </div>

      <div className={`${st.saveBar} ${st.narrow}`}>
        <button
          type="button"
          className={`${f.btn} ${f.btnPrimary} ${f.btnBlock}`}
          disabled={!dirty || busy}
          onClick={save}
        >
          {busy ? "저장 중…" : "저장"}
        </button>
      </div>
      {node}
    </AdminFrame>
  );
}
