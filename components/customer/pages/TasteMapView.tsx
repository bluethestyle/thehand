"use client";
import { useMemo, useState } from "react";
import type { MenuItem } from "@/lib/types";
import { styleMeta } from "@/lib/format";
import s from "../customer.module.css";

const HILITE_DEFAULT = "var(--style-jukushu)";
const PLOT_REF_PX = 280; // 기준 플롯 크기(px) — 겹치는 점만 화면에서 몇 px 비켜 표시
const MIN_DIST_PX = 28;

/** 좌표 데이터는 건드리지 않고, 화면에서 겹치는 점만 서로 몇 px 비켜서 둘 다 보이게 한다 */
function computeDisplayOffsets(items: MenuItem[]): { dx: number; dy: number }[] {
  const pos = items.map((it) => ({
    x: ((it.mapX ?? 50) / 100) * PLOT_REF_PX,
    y: ((100 - (it.mapY ?? 50)) / 100) * PLOT_REF_PX,
    dx: 0,
    dy: 0,
  }));

  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const a = pos[i];
        const b = pos[j];
        const vx = b.x + b.dx - (a.x + a.dx);
        const vy = b.y + b.dy - (a.y + a.dy);
        const dist = Math.hypot(vx, vy);
        if (dist < MIN_DIST_PX) {
          const overlap = (MIN_DIST_PX - dist) / 2;
          const nx = dist > 0.01 ? vx / dist : 1;
          const ny = dist > 0.01 ? vy / dist : 0;
          a.dx -= nx * overlap;
          a.dy -= ny * overlap;
          b.dx += nx * overlap;
          b.dy += ny * overlap;
        }
      }
    }
  }

  return pos.map((p) => ({ dx: Math.round(p.dx), dy: Math.round(p.dy) }));
}

export function TasteMapView({ items }: { items: MenuItem[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const mapped = useMemo(
    () =>
      items
        .filter((it) => it.mapX != null && it.mapY != null && it.status !== "closed")
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [items]
  );

  const offsets = useMemo(() => computeDisplayOffsets(mapped), [mapped]);

  const selected = mapped.find((it) => it.id === selectedId) ?? null;

  return (
    <div className={s.regionPage}>
      <div className={s.regionMapBox}>
        <div className={s.plotCard}>
          <div className={s.plot}>
            <span className={`${s.axis} ${s.axisTop}`}>향이 화려·프레시</span>
            <span className={`${s.axis} ${s.axisBottom}`}>향이 은은·안정적</span>
            <span className={`${s.axis} ${s.axisLeft}`}>맛이 달콤</span>
            <span className={`${s.axis} ${s.axisRight}`}>맛이 깔끔</span>
            {mapped.map((it, i) => {
              const meta = styleMeta(it.style);
              const color = meta?.color ?? HILITE_DEFAULT;
              const soldout = it.status === "soldout";
              const active = it.id === selectedId;
              const dim = selectedId != null && !active;
              const off = offsets[i] ?? { dx: 0, dy: 0 };
              return (
                <span
                  key={it.id}
                  className={`${s.node} ${soldout ? s.nodeOut : ""}`}
                  style={{
                    left: `${it.mapX}%`,
                    top: `${100 - (it.mapY ?? 0)}%`,
                    background: color,
                    borderColor: color,
                    color: soldout ? color : "var(--c-card)",
                    transform: `translate(calc(-50% + ${off.dx}px), calc(-50% + ${off.dy}px)) scale(${active ? 1.35 : 1})`,
                    opacity: dim ? 0.28 : 1,
                    outline: active ? `2px solid ${color}` : undefined,
                    outlineOffset: active ? "2px" : undefined,
                    zIndex: active ? 6 : 1,
                    transition: "transform .15s, opacity .15s",
                  }}
                >
                  {i + 1}
                </span>
              );
            })}
          </div>
        </div>
        <div className={`${s.regionSelCaption} ${selected ? "" : s.regionSelHint}`}>
          {selected ? (
            <>
              <span
                className={s.captionSwatch}
                style={{ background: styleMeta(selected.style)?.color ?? HILITE_DEFAULT }}
                aria-hidden="true"
              />
              <span>{selected.name}</span>
              {selected.region && <span className={s.region}> · {selected.region}</span>}
            </>
          ) : (
            "아래에서 술을 선택하면 취향 좌표가 강조됩니다"
          )}
        </div>
      </div>

      <div className={s.regionList}>
        {mapped.map((it, i) => {
          const color = styleMeta(it.style)?.color ?? HILITE_DEFAULT;
          const active = it.id === selectedId;
          const soldout = it.status === "soldout";
          return (
            <button
              key={it.id}
              className={`${s.regionItem} ${active ? s.regionItemActive : ""}`}
              style={active ? { borderColor: color } : undefined}
              onClick={() => setSelectedId(active ? null : it.id)}
            >
              <span
                className={`${s.legendNum} ${soldout ? s.nodeOut : ""}`}
                style={{ background: color, borderColor: color, color: soldout ? color : "var(--c-card)" }}
              >
                {i + 1}
              </span>
              <span className={s.regionItemName}>{it.name}</span>
              {it.region && <span className={s.regionItemPlace}>{it.region}</span>}
              {soldout && <span className={s.regionItemTag}>품절</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
