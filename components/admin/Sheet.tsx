"use client";
import { useEffect, useId, useRef } from "react";
import { CloseIcon } from "./icons";
import { isAdminLeaving } from "./AdminFrame";
import s from "./sheet.module.css";

export type SheetAction = {
  label: string;
  onClick: () => void;
  /** primary = 주 동작, danger = 삭제처럼 되돌리기 어려운 동작 */
  tone?: "default" | "primary" | "danger";
  disabled?: boolean;
};

/**
 * 하단 시트 / 대화상자.
 * - 좁은 화면(600px 이하)에서는 아래에서 올라오는 시트, 넓은 화면에서는 가운데 대화상자
 * - 바깥(어두운 배경) 탭, Esc, 닫기 버튼으로 닫힘
 * - 열리면 대화상자에 포커스, Tab 은 시트 안에서만 돎, 닫히면 원래 자리로 포커스 복귀
 * - 하단 버튼은 actions(간단) 또는 footer(직접 구성) 중 하나로 넘김
 */
export function Sheet({
  open,
  title,
  description,
  onClose,
  actions,
  footer,
  closeDisabled,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  actions?: SheetAction[];
  footer?: React.ReactNode;
  /** 저장 중처럼 닫으면 안 되는 동안 true */
  closeDisabled?: boolean;
  children?: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const closeRef = useRef(onClose);
  const lockedRef = useRef(!!closeDisabled);
  useEffect(() => {
    closeRef.current = onClose;
    lockedRef.current = !!closeDisabled;
  });

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (!lockedRef.current) closeRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className={s.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget && !closeDisabled) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={s.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
      >
        <div className={s.head}>
          <h2 id={titleId} className={s.title}>
            {title}
          </h2>
          <button
            type="button"
            className={s.close}
            onClick={onClose}
            disabled={closeDisabled}
            aria-label="닫기"
          >
            <CloseIcon size={20} />
          </button>
        </div>
        {description && (
          <p id={descId} className={s.desc}>
            {description}
          </p>
        )}
        {children && <div className={s.body}>{children}</div>}
        {(footer || (actions && actions.length > 0)) && (
          <div className={s.foot}>
            {footer ??
              actions?.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  className={`${s.btn} ${
                    a.tone === "primary" ? s.btnPrimary : a.tone === "danger" ? s.btnDanger : ""
                  }`}
                  onClick={a.onClick}
                  disabled={a.disabled}
                >
                  {a.label}
                </button>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * 저장하지 않은 변경이 있을 때 새로고침·창 닫기 전에 브라우저 기본 확인(beforeunload).
 * 관리 화면 안의 이동(뒤로·탭·손님 화면·로그아웃)은 AdminFrame 의 onBeforeBack 으로 확인한다.
 */
export function useLeaveGuard(dirty: boolean, _message?: string) {
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isAdminLeaving()) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);
}
