"use client";
import { useEffect, useRef } from "react";
import type { Branding, MenuPage } from "@/lib/types";
import { LogoMark } from "@/components/brand/Logo";
import s from "./customer.module.css";

export interface DeckTab {
  id: string;
  label: string;
  index: number; // 이 섹션의 첫 렌더 페이지 인덱스
}

export interface DeckNav {
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  onDot: (i: number) => void;
  tabs: DeckTab[];
  activeTabId?: string;
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="14" height="26" viewBox="0 0 14 26" fill="none" aria-hidden="true">
      <path
        d={dir === "left" ? "M11 3 L3 13 L11 23" : "M3 3 L11 13 L3 23"}
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 하단 섹션 바로가기 — 점 대신 섹션 이름으로 위치를 알려 줌 */
function SectionNav({ nav }: { nav: DeckNav }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    // 좁은 화면에서 현재 섹션 탭이 보이도록 가로 위치만 맞춤(페이지 스크롤은 건드리지 않음)
    const el = ref.current;
    const active = el?.querySelector<HTMLElement>("[aria-current='true']");
    if (!el || !active) return;
    el.scrollLeft = active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2;
  }, [nav.activeTabId]);

  return (
    <nav className={s.sectionNav} aria-label="메뉴 섹션" ref={ref}>
      {nav.tabs.map((t) => {
        const active = t.id === nav.activeTabId;
        return (
          <button
            key={t.id}
            className={`${s.sectionTab} ${active ? s.sectionTabActive : ""}`}
            aria-current={active ? "true" : undefined}
            onClick={() => nav.onDot(t.index)}
          >
            {t.label}
          </button>
        );
      })}
    </nav>
  );
}

export function PageShell({
  page,
  nav,
  branding,
  showTitleBand,
  chromeless,
  children,
}: {
  page: MenuPage;
  nav: DeckNav;
  branding?: Branding;
  showTitleBand?: boolean;
  chromeless?: boolean; // 피그마 클래식 헤더 화면: 글로벌 다크헤더·탭 숨김
  children: React.ReactNode;
}) {
  // 표지는 크롬 없이 풀블리드 — 탭/화살표로 다음(메뉴)으로
  if (page.type === "cover") {
    return (
      <div
        className={s.frame}
        style={{ position: "relative", cursor: "pointer" }}
        onClick={nav.onNext}
      >
        {children}
        {nav.index < nav.total - 1 && (
          <button
            className={`${s.arrow} ${s.arrowRight} ${s.arrowOnDark}`}
            onClick={(e) => {
              e.stopPropagation();
              nav.onNext();
            }}
            aria-label="다음 페이지"
          >
            <Chevron dir="right" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={s.frame} style={{ position: "relative" }}>
      {!chromeless && (
        <header className={s.header}>
          {branding?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={s.logoImg} src={branding.logoUrl} alt="THE HAND" />
          ) : (
            <LogoMark size={28} />
          )}
          <div className={s.logoText}>
            <span className={s.brand}>THE HAND</span>
            <span className={s.brandSub}>사케 바 · 디지털 메뉴판</span>
          </div>
          {page.sectionTag && <span className={s.sectionTag}>{page.sectionTag}</span>}
        </header>
      )}

      {!chromeless && showTitleBand && (page.title || page.subtitle) && (
        <div className={s.titleBand}>
          {page.title && <h2>{page.title}</h2>}
          {page.subtitle && <p>{page.subtitle}</p>}
        </div>
      )}

      {children}

      <button
        className={`${s.arrow} ${s.arrowLeft}`}
        onClick={nav.onPrev}
        disabled={nav.index === 0}
        aria-label="이전 페이지"
      >
        <Chevron dir="left" />
      </button>
      <button
        className={`${s.arrow} ${s.arrowRight}`}
        onClick={nav.onNext}
        disabled={nav.index === nav.total - 1}
        aria-label="다음 페이지"
      >
        <Chevron dir="right" />
      </button>

      <footer className={s.pager}>
        {nav.tabs.length > 1 ? (
          <SectionNav nav={nav} />
        ) : (
          <div className={s.dots}>
            {Array.from({ length: nav.total }).map((_, i) => (
              <button
                key={i}
                className={`${s.dot} ${i === nav.index ? s.dotActive : ""}`}
                onClick={() => nav.onDot(i)}
                aria-label={`${i + 1}번째 페이지`}
              />
            ))}
          </div>
        )}
        <span className={s.counter}>
          {nav.index + 1} / {nav.total}
        </span>
      </footer>
    </div>
  );
}
