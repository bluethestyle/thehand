"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MenuData, RenderedPage } from "@/lib/types";
import { buildRenderedPages, fontScale } from "@/lib/menu";
import { browserClient } from "@/lib/supabase";
import { PageShell, type DeckNav, type DeckTab } from "./PageShell";
import type { MenuPage } from "@/lib/types";
import { NihonshuView } from "./pages/NihonshuView";
import { ShochuView } from "./pages/ShochuView";
import { YoriView } from "./pages/YoriView";
import { OriginNoticeView } from "./pages/OriginNoticeView";
import { ClassicHeader } from "./pages/ClassicHeader";
import { ImagePageView } from "./pages/ImagePageView";
import { TasteMapView } from "./pages/TasteMapView";
import { CoverView } from "./pages/MiscViews";
import { RegionMapView } from "./pages/RegionMapView";
import { AdminGate } from "./AdminGate";
import s from "./customer.module.css";

const SWIPE_THRESHOLD = 60;

export function MenuDeck({
  initial,
  realtime,
}: {
  initial: MenuData;
  realtime: boolean;
}) {
  const [data, setData] = useState<MenuData>(initial);
  const [index, setIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [deckW, setDeckW] = useState(0);

  const deckRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startY: number; axis: null | "x" | "y" }>({
    startX: 0,
    startY: 0,
    axis: null,
  });

  const pages: RenderedPage[] = useMemo(() => buildRenderedPages(data), [data]);
  const total = pages.length;

  // 테마별 하단 탭 (표지 제외, 원산지 포함 섹션별 첫 페이지로 점프)
  const tabs: DeckTab[] = useMemo(() => {
    const seen = new Set<string>();
    const out: DeckTab[] = [];
    pages.forEach((rp, idx) => {
      const src = rp.source;
      if (src.type === "cover") return;
      if (seen.has(src.id)) return;
      seen.add(src.id);
      out.push({ id: src.id, label: tabLabel(src), index: idx });
    });
    return out;
  }, [pages]);
  const scale = fontScale(data.density.itemsPerPage, data.density.fontScaleOffset);
  // 렌더 단계에서 파생 → realtime 갱신/total 감소 시 한 프레임 어긋남 방지
  const safeIndex = Math.min(Math.max(0, index), Math.max(0, total - 1));

  // index 상태를 범위 안으로 동기화(파생값은 safeIndex가 이미 보호)
  useEffect(() => {
    if (index !== safeIndex) setIndex(safeIndex);
  }, [index, safeIndex]);

  // deck 실제 폭 추적 (회전/리사이즈 대응)
  useEffect(() => {
    const el = deckRef.current;
    if (!el) return;
    setDeckW(el.clientWidth);
    const ro = new ResizeObserver(([entry]) => setDeckW(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const go = useCallback(
    (i: number) => setIndex(Math.max(0, Math.min(total - 1, i))),
    [total]
  );
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);
  const next = useCallback(() => setIndex((i) => Math.min(total - 1, i + 1)), [total]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prev, next]);

  // ── Realtime 구독 ──
  useEffect(() => {
    if (!realtime) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          const res = await fetch("/api/menu", { cache: "no-store" });
          if (res.ok) setData(await res.json());
        } catch {
          /* ignore */
        }
      }, 250);
    };
    let channel: ReturnType<ReturnType<typeof browserClient>["channel"]> | null = null;
    try {
      const sb = browserClient();
      channel = sb
        .channel("thehand-menu")
        .on("postgres_changes", { event: "*", schema: "public", table: "thehand_items" }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "thehand_pages" }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "thehand_stickers" }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "thehand_settings" }, refresh)
        .subscribe();
    } catch {
      /* supabase 미설정 */
    }
    return () => {
      if (timer) clearTimeout(timer);
      channel?.unsubscribe();
    };
  }, [realtime]);

  // ── 포인터 스와이프 ──
  const onPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest("button, input, a")) return;
    // 하단 섹션 바가 가로로 넘칠 때만 그 안의 끌기를 스크롤에 양보
    const sectionNav = target.closest("nav");
    if (sectionNav && sectionNav.scrollWidth > sectionNav.clientWidth + 1) return;
    drag.current = { startX: e.clientX, startY: e.clientY, axis: null };
    setDragging(true);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - drag.current.startX;
    const dy = e.clientY - drag.current.startY;
    if (drag.current.axis === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      drag.current.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    }
    if (drag.current.axis === "x") {
      e.preventDefault();
      const w = deckW || 1;
      let d = dx;
      if ((safeIndex === 0 && dx > 0) || (safeIndex === total - 1 && dx < 0)) d = dx * 0.35;
      setDragX(Math.max(-w, Math.min(w, d)));
    }
  };
  const endDrag = (e?: React.PointerEvent) => {
    if (!dragging) return;
    setDragging(false);
    if (e) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
    }
    if (drag.current.axis === "x") {
      if (dragX <= -SWIPE_THRESHOLD) next();
      else if (dragX >= SWIPE_THRESHOLD) prev();
    }
    setDragX(0);
    drag.current.axis = null;
  };

  const nav: DeckNav = {
    index: safeIndex,
    total,
    onPrev: prev,
    onNext: next,
    onDot: go,
    tabs,
    activeTabId: pages[safeIndex]?.source.id,
  };

  const trackStyle: React.CSSProperties = {
    transform: `translateX(calc(${-safeIndex * 100}% + ${dragX}px))`,
  };

  return (
    <div className={s.app}>
      <div className={s.deck} ref={deckRef}>
        <div
          className={`${s.track} ${dragging ? s.dragging : ""}`}
          style={trackStyle}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {pages.map((rp) => (
            <div
              className={s.panel}
              key={rp.key}
              style={{ "--row-scale": scale } as React.CSSProperties}
            >
              <PageShell
                page={rp.source}
                nav={nav}
                branding={data.branding}
                chromeless={rp.source.type !== "cover"}
              >
                <PageBody rp={rp} data={data} />
              </PageShell>
            </div>
          ))}
        </div>
        <AdminGate />
      </div>
    </div>
  );
}

function tabLabel(p: MenuPage): string {
  if (p.categoryKey === "drinks") return "음료";
  if (p.mapKind === "region") return "산지";
  if (p.mapKind === "taste") return "취향";
  if (p.type === "notice") return "원산지";
  return p.title ?? "";
}

function PageBody({ rp, data }: { rp: RenderedPage; data: MenuData }) {
  const page = rp.source;
  const bands = page.categoryKey ? data.bands[page.categoryKey] : undefined;
  switch (page.type) {
    case "cover":
      return <CoverView page={page} logoUrl={data.branding.logoUrl} />;
    case "menu":
      if (page.categoryKey === "nihonshu") return <NihonshuView rendered={rp} bands={bands} />;
      if (page.categoryKey === "shochu") return <ShochuView rendered={rp} />;
      // 요리 + 기타(음료 등) — 카테고리밴드 단가격 리스트
      return <YoriView rendered={rp} bands={bands} />;
    case "image":
    case "event":
      return (
        <>
          <ClassicHeader ja={page.sectionTag} ko={page.title ?? ""} subtitle={page.subtitle} />
          <ImagePageView page={page} />
        </>
      );
    case "map":
      return (
        <>
          <ClassicHeader ja={page.sectionTag} ko={page.title ?? ""} subtitle={page.subtitle} />
          {page.mapKind === "region" ? (
            <RegionMapView items={data.items} />
          ) : (
            <TasteMapView items={data.items} />
          )}
        </>
      );
    case "notice":
      return <OriginNoticeView page={page} origins={data.origins} />;
    default:
      return null;
  }
}
