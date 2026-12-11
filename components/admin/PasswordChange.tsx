"use client";
import Link from "next/link";
import { useState } from "react";
import { AdminFrame, useToast } from "./AdminFrame";
import { ChevronLeftIcon } from "./icons";
import f from "./admin-v2.module.css";
import st from "./settings.module.css";

export function PasswordChange() {
  const { show, node } = useToast();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [conf, setConf] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    setError("");
    if (next.length < 4) return setError("새 비밀번호는 4자 이상이어야 합니다.");
    if (next !== conf) return setError("새 비밀번호와 확인 칸이 서로 다릅니다.");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current: cur, next }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        show(data.error ?? "비밀번호를 바꾸지 못했습니다.", { tone: "error" });
        return;
      }
      setCur("");
      setNext("");
      setConf("");
      show("비밀번호를 바꿨어요");
    } catch {
      show("연결이 끊겨 비밀번호를 바꾸지 못했어요.", { tone: "error" });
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
          <div className={f.pageTitle}>비밀번호</div>
          <div className={f.pageSub}>관리자 화면에 들어갈 때 쓰는 비밀번호를 바꿉니다.</div>
        </div>
      </div>

      <form
        className={`${f.card} ${st.narrow}`}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className={st.fieldStack}>
          <div>
            <label className={st.label} htmlFor="pw-current">
              현재 비밀번호
            </label>
            <input
              id="pw-current"
              className={f.input}
              type="password"
              autoComplete="current-password"
              value={cur}
              onChange={(e) => setCur(e.target.value)}
            />
          </div>
          <div>
            <label className={st.label} htmlFor="pw-next">
              새 비밀번호
            </label>
            <input
              id="pw-next"
              className={f.input}
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
            <div className={st.hint}>4자 이상</div>
          </div>
          <div>
            <label className={st.label} htmlFor="pw-confirm">
              새 비밀번호 확인
            </label>
            <input
              id="pw-confirm"
              className={f.input}
              type="password"
              autoComplete="new-password"
              value={conf}
              onChange={(e) => setConf(e.target.value)}
            />
          </div>
        </div>
        {error && (
          <div className={st.error} role="alert">
            {error}
          </div>
        )}
        <button
          type="submit"
          className={`${f.btn} ${f.btnPrimary} ${f.btnBlock}`}
          disabled={busy}
        >
          {busy ? "바꾸는 중…" : "비밀번호 바꾸기"}
        </button>
      </form>
      {node}
    </AdminFrame>
  );
}
