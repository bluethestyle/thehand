import { LogoMark } from "@/components/brand/Logo";
import h from "./classic-header.module.css";

/**
 * 피그마 v2 공통 클래식 헤더.
 * THE HAND / [한자 + 한글 병기] (좌우 괘선) / 부제
 */
export function ClassicHeader({
  ja,
  ko,
  subtitle,
}: {
  ja?: string | null; // 日本酒 (없거나 ko와 같으면 한글만 표시)
  ko: string; // 니혼슈
  subtitle?: string | null;
}) {
  const showJa = Boolean(ja && ja.trim() !== ko.trim());
  return (
    <header className={h.head}>
      <div className={h.brand}>
        <LogoMark size={18} variant="line" title="" />
        <span className={h.brandText}>THE HAND</span>
      </div>
      <div className={h.titleRow}>
        <span className={h.rule} />
        <h2 className={h.title}>
          {showJa ? (
            <>
              <span className={h.ja}>{ja}</span>
              <span className={h.ko}>{ko}</span>
            </>
          ) : (
            <span className={h.jaSolo}>{ko}</span>
          )}
        </h2>
        <span className={h.rule} />
      </div>
      {subtitle && <p className={h.sub}>{subtitle}</p>}
    </header>
  );
}
