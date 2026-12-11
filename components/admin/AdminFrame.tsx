"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand/Logo";
import s from "./admin-v2.module.css";

export type AdminTab = "menu" | "pages" | "origins" | "notices" | "settings";

const TABS: { key: AdminTab; label: string; href: string }[] = [
  { key: "menu", label: "메뉴 관리", href: "/admin/items" },
  { key: "pages", label: "페이지·순서", href: "/admin" },
  { key: "origins", label: "원산지", href: "/admin/origins" },
  { key: "notices", label: "공지·이벤트", href: "/admin/notices" },
  { key: "settings", label: "영업 정보", href: "/admin/settings" },
];

export function AdminFrame({
  tab,
  breadcrumb,
  logoUrl,
  children,
}: {
  tab?: AdminTab;
  breadcrumb?: string; // 수정 서브페이지: 탭 대신 브레드크럼
  logoUrl?: string | null;
  children: React.ReactNode;
}) {
  const router = useRouter();

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/";
  }

  return (
    <div className={s.root}>
      <header className={s.topbar}>
        {logoUrl ? (
          <div className={s.logoMark}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoUrl} alt="" />
          </div>
        ) : (
          <LogoMark size={26} title="" />
        )}
        <span className={s.brand}>더핸드 관리</span>
        <div className={s.topRight}>
          <button onClick={() => router.push("/admin/password")}>비밀번호 변경</button>
          <span>·</span>
          <button onClick={logout}>로그아웃</button>
        </div>
      </header>

      {breadcrumb ? (
        <div className={s.breadcrumb}>{breadcrumb}</div>
      ) : (
        <nav className={s.tabs} aria-label="관리 영역">
          {TABS.map((t) => (
            <button
              key={t.key}
              className={`${s.tab} ${t.key === tab ? s.tabActive : ""}`}
              onClick={() => router.push(t.href)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      )}

      <div className={s.content}>{children}</div>
    </div>
  );
}

/** 토스트 훅 (v2)
 * show("저장됨") · show("저장 실패", { tone: "error" })
 * show("품절로 바꿈", { action: { label: "되돌리기", onClick: undo } })
 * flash("저장됨") 은 다음 화면으로 넘어간 뒤에 보여 줄 메시지(sessionStorage 경유).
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
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={`${s.toggle} ${on ? s.toggleOn : ""}`}
      onClick={() => !disabled && onChange(!on)}
      disabled={disabled}
      aria-pressed={on}
    >
      <span className={s.toggleKnob} />
    </button>
  );
}
