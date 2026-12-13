"use client";
import { memo, useEffect, useId, useMemo, useRef, useState } from "react";
import type { MenuItem } from "@/lib/types";
import { groupByBand, type BandGroup } from "@/lib/menu";
import { NIHONSHU_BANDS } from "@/data/seed";
import { styleMeta } from "@/lib/format";
import { JAPAN_MAP_SVG } from "@/data/japan-map";
import { prefectureCode } from "@/lib/prefecture";
import s from "../customer.module.css";

const HILITE_DEFAULT = "var(--c-grade)";
const SVG_NS = "http://www.w3.org/2000/svg";

/** 지도 SVG 원본. 같은 객체를 계속 넘겨서 React가 다시 그려도 지도 DOM을 새로 만들지 않게 한다. */
const MAP_HTML = { __html: JAPAN_MAP_SVG };

/** 정적 지도 본체 — props가 없으니 한 번만 그려진다(페이지를 넘겨도 다시 만들지 않음) */
const StaticJapanSvg = memo(function StaticJapanSvg() {
  // SVG는 신뢰된 정적 자산(geolonia, 빌드 시 인라인)
  return <div className={s.japanMapSvg} dangerouslySetInnerHTML={MAP_HTML} />;
});

function JapanMap({ code, color }: { code: string | null; color: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const scope = `jm${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  // 작은 현(오키나와·도쿄·치바 등)도 보이도록 선택한 현 가운데에 둥근 표시를 붙인다
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.querySelectorAll("circle[data-marker]").forEach((el) => el.remove());
    if (!code) return;
    const g = root.querySelector<SVGGElement>(`g.prefecture[data-code="${code}"]`);
    if (!g) return;
    let box: DOMRect;
    try {
      box = g.getBBox();
    } catch {
      return;
    }
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const ring = document.createElementNS(SVG_NS, "circle");
    ring.setAttribute("data-marker", "");
    ring.setAttribute("cx", String(cx));
    ring.setAttribute("cy", String(cy));
    ring.setAttribute("r", "26");
    ring.setAttribute("class", s.mapMarker);
    ring.style.stroke = color;
    g.appendChild(ring);
  }, [code, color]);

  return (
    <div ref={ref} id={scope} className={s.japanMap}>
      {/* 선택 색은 CSS로 입힌다 — 다시 그려져도 사라지지 않음 */}
      {code && (
        <style>{`#${scope} g.prefecture[data-code="${code}"]{fill:${color}}`}</style>
      )}
      <StaticJapanSvg />
    </div>
  );
}

export function RegionMapView({ items }: { items: MenuItem[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const groups: BandGroup[] = useMemo(() => {
    const has = (it: MenuItem) =>
      it.status !== "closed" && prefectureCode(it.region) !== null;
    const nihonshu = items
      .filter((it) => it.categoryKey === "nihonshu" && has(it))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const shochu = items
      .filter((it) => it.categoryKey === "shochu" && has(it))
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const out = groupByBand(nihonshu, NIHONSHU_BANDS);
    if (shochu.length)
      out.push({ band: { key: "shochu", ja: "쇼츄", ko: "", note: "" }, items: shochu });
    return out;
  }, [items]);

  const selected = items.find((it) => it.id === selectedId) ?? null;
  const code = prefectureCode(selected?.region);
  const color = styleMeta(selected?.style)?.color ?? HILITE_DEFAULT;

  return (
    <div className={s.regionPage}>
      <div className={s.regionMapBox}>
        <JapanMap code={code} color={color} />
        <div className={`${s.regionSelCaption} ${selected ? "" : s.regionSelHint}`}>
          {selected ? (
            <>
              <span className={s.captionSwatch} style={{ background: color }} aria-hidden="true" />
              <span>{selected.name}</span>
              <span className={s.region}> · {selected.region}</span>
            </>
          ) : (
            "아래에서 술을 선택하면 산지가 지도에 표시됩니다"
          )}
        </div>
      </div>

      <div className={s.regionList}>
        {groups.map((g, gi) => (
          <div key={g.band?.key ?? `g-${gi}`}>
            {g.band && (
              <div className={s.bandHeader}>
                {g.band.ko ? (
                  <>
                    <span className={s.bandJa}>{g.band.ko}</span>
                    <span className={s.bandKo}>{g.band.ja}</span>
                  </>
                ) : (
                  <span className={s.bandJa}>{g.band.ja}</span>
                )}
                {g.band.note && <span className={s.bandNote}>{g.band.note}</span>}
              </div>
            )}
            {g.items.map((it) => {
              const c = styleMeta(it.style)?.color ?? HILITE_DEFAULT;
              const active = it.id === selectedId;
              return (
                <button
                  key={it.id}
                  className={`${s.regionItem} ${active ? s.regionItemActive : ""}`}
                  style={active ? { borderColor: c } : undefined}
                  aria-pressed={active}
                  onClick={() => setSelectedId(active ? null : it.id)}
                >
                  <span className={s.regionDot} style={{ background: c }} />
                  <span className={s.regionItemName}>{it.name}</span>
                  <span className={s.regionItemPlace}>{it.region}</span>
                  {it.status === "soldout" && (
                    <span className={s.regionItemTag}>품절</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
