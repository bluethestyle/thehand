"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminFrame, useToast } from "./AdminFrame";
import { ChevronLeftIcon, UndoIcon, UploadIcon } from "./icons";
import { LogoMark } from "@/components/brand/Logo";
import f from "./admin-v2.module.css";
import st from "./settings.module.css";

export function BrandingSettings({ initialLogoUrl }: { initialLogoUrl: string | null }) {
  const router = useRouter();
  const { show, node } = useToast();
  const [logoUrl, setLogoUrl] = useState<string | null>(initialLogoUrl);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function saveBranding(url: string | null) {
    try {
      const res = await fetch("/api/admin/branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logoUrl: url }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        show(data.error ?? "로고를 저장하지 못했습니다.", { tone: "error" });
        return false;
      }
      return true;
    } catch {
      show("연결이 끊겨 로고를 저장하지 못했어요.", { tone: "error" });
      return false;
    }
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "logo");
      const up = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = (await up.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!up.ok || !data.url) {
        show(data.error ?? "이미지를 올리지 못했습니다.", { tone: "error" });
        return;
      }
      if (await saveBranding(data.url)) {
        setLogoUrl(data.url);
        show("로고를 바꿨어요");
        router.refresh();
      }
    } catch {
      show("연결이 끊겨 이미지를 올리지 못했어요.", { tone: "error" });
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function reset() {
    setBusy(true);
    try {
      if (await saveBranding(null)) {
        setLogoUrl(null);
        show("기본 로고로 되돌렸어요");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminFrame tab="settings" logoUrl={logoUrl}>
      <Link href="/admin/settings" className={st.backLink}>
        <ChevronLeftIcon size={20} />
        <span>설정</span>
      </Link>
      <div className={f.pageHead}>
        <div>
          <div className={f.pageTitle}>로고</div>
          <div className={f.pageSub}>
            손님 화면 상단과 표지에 나오는 로고입니다. 바꾸면 모든 태블릿에 바로 반영됩니다.
          </div>
        </div>
      </div>

      <div className={`${f.card} ${st.narrow}`}>
        <div className={`${st.logoBox} ${logoUrl ? "" : st.logoBoxDefault}`}>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="현재 로고" />
          ) : (
            <LogoMark size={126} title="기본 로고" />
          )}
        </div>
        <div className={st.logoState}>
          {logoUrl ? "올린 로고를 쓰는 중" : "기본 로고를 쓰는 중"}
        </div>

        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPick} />
        <div className={st.actions}>
          <button
            type="button"
            className={`${f.btn} ${f.btnPrimary} ${f.btnBlock}`}
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            <UploadIcon size={18} />
            <span>{busy ? "처리 중…" : "이미지 골라 바꾸기"}</span>
          </button>
          {logoUrl && (
            <button
              type="button"
              className={`${f.btn} ${f.btnBlock}`}
              disabled={busy}
              onClick={reset}
            >
              <UndoIcon size={18} />
              <span>기본 로고로 되돌리기</span>
            </button>
          )}
        </div>
        <div className={f.footNote}>
          정사각형 PNG(투명 배경)를 권장합니다. 8MB 이하 이미지만 올릴 수 있습니다.
        </div>
      </div>
      {node}
    </AdminFrame>
  );
}
