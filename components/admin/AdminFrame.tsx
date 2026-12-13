"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { ChevronLeftIcon, LogoutIcon, TabletIcon } from "./icons";
import { useAdminLogoUrl } from "./AdminBrand";
import s from "./admin-v2.module.css";

export type AdminTab = "menu" | "pages" | "origins" | "notices" | "settings";

const TABS: { key: AdminTab; label: string; href: string }[] = [
  { key: "menu", label: "메뉴 관리", href: "/admin/items" },
  { key: "pages", label: "페이지·순서", href: "/admin" },
  { key: "origins", label: "원산지", href: "/admin/origins" },
  { key: "notices", label: "공지·이벤트", href: "/admin/notices" },
  { key: "settings", label: "설정", href: "/admin/settings" },
];

export function AdminFrame({
  tab,
  breadcrumb,
  back,
  onBeforeBack,
  logoUrl,
  children,
}: {
  tab?: AdminTab;
  /** 수정 서브페이지: 탭 대신 뒤로 버튼 + 브레드크럼 */
  breadcrumb?: string;
  back?: { label: string; href: string };
  /** 뒤로·탭·손님 화면·로그아웃으로 떠나기 전에 호출. false 를 돌려주면 이동하지 않음(저장 안 한 변경 확인용) */
  onBeforeBack?: () => boolean;
  /** 지정하면 레이아웃에서 받은 로고보다 우선 */
  logoUrl?: string | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const contextLogo = useAdminLogoUrl();
  // null 을 넘기면(기본 로고로 되돌림) 레이아웃 값으로 돌아가지 않고 기본 마크를 보여 준다
  const logo = logoUrl !== undefined ? logoUrl : contextLogo;
  // 누른 탭을 바로 표시 — 다음 화면이 서버에서 올 때까지 기다리는 동안에도 반응이 보이게
  const [pendingTab, setPendingTab] = useState<AdminTab | null>(null);
  useEffect(() => {
    if (!pendingTab) return;
    // 이동이 실패했을 때 표시가 남아 있지 않도록
    const id = window.setTimeout(() => setPendingTab(null), 15000);
    return () => window.clearTimeout(id);
  }, [pendingTab]);

  /** 저장 안 한 변경 확인을 거쳐 이동 */
  function leave(go: () => void) {
    if (onBeforeBack && onBeforeBack() === false) return;
    markAdminLeaving();
    go();
  }

  async function logout() {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      window.location.href = "/";
    }
  }

  function goBack() {
    if (!back) return;
    leave(() => router.push(back.href));
  }

  return (
    <div className={s.root}>
      <div className={s.chrome}>
        <header className={s.topbar}>
          <div className={s.topLeft}>
            {logo ? (
              <div className={s.logoMark}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logo} alt="" />
              </div>
            ) : (
              <LogoMark size={28} title="" />
            )}
            <span className={s.brand}>더핸드 관리</span>
          </div>
          <div className={s.topRight}>
            <button type="button" className={s.topBtn} onClick={() => leave(() => router.push("/"))}>
              <TabletIcon size={18} />
              <span>손님 화면</span>
            </button>
            <button type="button" className={s.topBtn} onClick={() => leave(logout)}>
              <LogoutIcon size={18} />
              <span>로그아웃</span>
            </button>
          </div>
        </header>

        {breadcrumb ? (
          <div className={s.subbar}>
            {back && (
              <button type="button" className={s.backBtn} onClick={goBack}>
                <ChevronLeftIcon size={20} />
                <span>{back.label}</span>
              </button>
            )}
            <span className={s.breadcrumb}>{breadcrumb}</span>
          </div>
        ) : (
          <nav className={s.tabs} aria-label="관리 영역">
            {TABS.map((t) => {
              const current = t.key === tab;
              const shown = pendingTab ? t.key === pendingTab : current;
              return (
                // <a> 링크라 화면이 다 준비되기 전에도 눌리고, 미리 불러오기도 된다
                <Link
                  key={t.key}
                  href={t.href}
                  className={`${s.tab} ${shown ? s.tabActive : ""} ${
                    t.key === pendingTab ? s.tabPending : ""
                  }`}
                  aria-current={current ? "page" : undefined}
                  onClick={(e) => {
                    // 새 탭으로 열기(⌘·Ctrl 클릭 등)는 브라우저에 맡긴다
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    if (current) {
                      e.preventDefault();
                      return;
                    }
                    if (onBeforeBack && onBeforeBack() === false) {
                      e.preventDefault();
                      return;
                    }
                    markAdminLeaving();
                    setPendingTab(t.key);
                  }}
                >
                  {t.label}
                </Link>
              );
            })}
          </nav>
        )}
      </div>

      <div className={s.content}>{children}</div>
    </div>
  );
}

/** 확인을 거쳐 떠나는 중이면 beforeunload 경고를 다시 띄우지 않도록 표시 */
let adminLeaving = false;
export function markAdminLeaving() {
  adminLeaving = true;
  window.setTimeout(() => {
    adminLeaving = false;
  }, 3000);
}
export function isAdminLeaving() {
  return adminLeaving;
}

/** 토스트 훅 (v2)
 * show("저장했어요") · show("저장하지 못했어요", { tone: "error" })
 * show("품절로 바꿨어요", { action: { label: "되돌리기", onClick: undo } })
 * flash("저장했어요") 은 다음 화면으로 넘어간 뒤에 보여 줄 메시지(sessionStorage 경유).
 */
type ToastTone = "ok" | "error";
type ToastAction = { label: string; onClick: () => void };
type ToastState = { msg: string; tone: ToastTone; action?: ToastAction } | null;
const FLASH_KEY = "thehand.admin.flash";

export function useToast() {
  const [t, setT] = useState<ToastState>(null);
  const timer = useRef<number | null>(null);

  const show = useCallback(
    (msg: string, opts?: { tone?: ToastTone; action?: ToastAction }) => {
      if (timer.current) window.clearTimeout(timer.current);
      setT({ msg, tone: opts?.tone ?? "ok", action: opts?.action });
      const ms = opts?.action ? 5000 : opts?.tone === "error" ? 3200 : 1800;
      timer.current = window.setTimeout(() => setT(null), ms);
    },
    [],
  );

  const flash = useCallback((msg: string) => {
    try {
      window.sessionStorage.setItem(FLASH_KEY, msg);
    } catch {
      /* 저장 못 하면 생략 */
    }
  }, []);

  useEffect(() => {
    try {
      const m = window.sessionStorage.getItem(FLASH_KEY);
      if (m) {
        window.sessionStorage.removeItem(FLASH_KEY);
        show(m);
      }
    } catch {
      /* noop */
    }
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [show]);

  const node = t ? (
    <div
      className={`${s.toast} ${t.tone === "error" ? s.toastError : ""}`}
      role={t.tone === "error" ? "alert" : "status"}
    >
      <span>{t.msg}</span>
      {t.action && (
        <button
          type="button"
          className={s.toastAction}
          onClick={() => {
            t.action?.onClick();
            setT(null);
          }}
        >
          {t.action.label}
        </button>
      )}
    </div>
  ) : null;
  return { show, flash, node };
}

/** 토글 스위치 (v2) */
export function Toggle({
  on,
  onChange,
  disabled,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  /** 화면 낭독용 이름(선택) */
  label?: string;
}) {
  return (
    <button
      type="button"
      className={`${s.toggle} ${on ? s.toggleOn : ""}`}
      onClick={() => !disabled && onChange(!on)}
      disabled={disabled}
      aria-pressed={on}
      aria-label={label}
    >
      <span className={s.toggleKnob} />
    </button>
  );
}
