/**
 * THE HAND 로고 마크 — 手 획을 도형으로 다시 그린 것(글꼴에 기대지 않음).
 * SVG 속성에는 CSS 변수가 안 먹으므로 색은 style로 지정.
 * 첫 획(丿)만 호박색으로 두어 "따르는 술"을 떠올리게 함.
 *  - solid: 어두운 둥근 사각 + 밝은 획 (앱 아이콘·표지·관리자 상단)
 *  - line : 배경 없이 획만 (밝은 크림 바탕 헤더용)
 */
export function LogoMark({
  size = 32,
  variant = "solid",
  className,
  title = "THE HAND",
}: {
  size?: number;
  variant?: "solid" | "line";
  className?: string;
  title?: string;
}) {
  const ink = variant === "solid" ? "var(--c-on-dark, #f3ede2)" : "var(--c-dark, #1c1f26)";
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role={title ? "img" : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      style={{ flex: "none", display: "block" }}
    >
      {variant === "solid" && <rect width="100" height="100" rx="22" style={{ fill: "var(--c-dark, #1c1f26)" }} />}
      <g fill="none" strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M65 21 Q52 27.5 36 29" style={{ stroke: "var(--c-brand, #e2a04f)" }} />
        <path d="M32 43 H68" style={{ stroke: ink }} />
        <path d="M26 59 H74" style={{ stroke: ink }} />
        <path d="M50 30 V74 Q50 82 42 80 L37 78" style={{ stroke: ink }} />
      </g>
    </svg>
  );
}

/** 마크 + 글자 로고 (가로 배치) */
export function LogoLockup({
  size = 28,
  tone = "dark",
  sub,
  className,
}: {
  size?: number;
  tone?: "dark" | "light"; // dark: 크림 바탕용(어두운 글자), light: 어두운 바탕용
  sub?: string;
  className?: string;
}) {
  const color = tone === "dark" ? "var(--c-text)" : "var(--c-on-dark)";
  const subColor = tone === "dark" ? "var(--c-muted-2)" : "var(--c-on-dark-muted)";
  return (
    <span
      className={className}
      style={{ display: "inline-flex", alignItems: "center", gap: Math.round(size * 0.36) }}
    >
      <LogoMark size={size} variant={tone === "dark" ? "line" : "solid"} />
      <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.1 }}>
        <span
          style={{
            fontSize: Math.round(size * 0.5),
            fontWeight: 600,
            letterSpacing: "0.2em",
            color,
          }}
        >
          THE HAND
        </span>
        {sub && (
          <span style={{ fontSize: Math.max(11, Math.round(size * 0.36)), color: subColor, marginTop: 2 }}>
            {sub}
          </span>
        )}
      </span>
    </span>
  );
}
