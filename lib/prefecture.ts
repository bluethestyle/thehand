/**
 * 일본 47개 도도부현 이름 → JIS 현 코드(geolonia 지도 data-code).
 * 손님 화면 산지 지도와 관리자 메뉴 수정(산지 입력칸)이 함께 쓴다.
 */

/** 관리자 입력칸 추천 목록에 그대로 보여 줄 표준 표기(코드 순) */
export const PREFECTURES: { code: string; ko: string; ja: string }[] = [
  { code: "01", ko: "홋카이도", ja: "北海道" },
  { code: "02", ko: "아오모리", ja: "青森" },
  { code: "03", ko: "이와테", ja: "岩手" },
  { code: "04", ko: "미야기", ja: "宮城" },
  { code: "05", ko: "아키타", ja: "秋田" },
  { code: "06", ko: "야마가타", ja: "山形" },
  { code: "07", ko: "후쿠시마", ja: "福島" },
  { code: "08", ko: "이바라키", ja: "茨城" },
  { code: "09", ko: "도치기", ja: "栃木" },
  { code: "10", ko: "군마", ja: "群馬" },
  { code: "11", ko: "사이타마", ja: "埼玉" },
  { code: "12", ko: "치바", ja: "千葉" },
  { code: "13", ko: "도쿄", ja: "東京" },
  { code: "14", ko: "가나가와", ja: "神奈川" },
  { code: "15", ko: "니가타", ja: "新潟" },
  { code: "16", ko: "도야마", ja: "富山" },
  { code: "17", ko: "이시카와", ja: "石川" },
  { code: "18", ko: "후쿠이", ja: "福井" },
  { code: "19", ko: "야마나시", ja: "山梨" },
  { code: "20", ko: "나가노", ja: "長野" },
  { code: "21", ko: "기후", ja: "岐阜" },
  { code: "22", ko: "시즈오카", ja: "静岡" },
  { code: "23", ko: "아이치", ja: "愛知" },
  { code: "24", ko: "미에", ja: "三重" },
  { code: "25", ko: "시가", ja: "滋賀" },
  { code: "26", ko: "교토", ja: "京都" },
  { code: "27", ko: "오사카", ja: "大阪" },
  { code: "28", ko: "효고", ja: "兵庫" },
  { code: "29", ko: "나라", ja: "奈良" },
  { code: "30", ko: "와카야마", ja: "和歌山" },
  { code: "31", ko: "돗토리", ja: "鳥取" },
  { code: "32", ko: "시마네", ja: "島根" },
  { code: "33", ko: "오카야마", ja: "岡山" },
  { code: "34", ko: "히로시마", ja: "広島" },
  { code: "35", ko: "야마구치", ja: "山口" },
  { code: "36", ko: "도쿠시마", ja: "徳島" },
  { code: "37", ko: "가가와", ja: "香川" },
  { code: "38", ko: "에히메", ja: "愛媛" },
  { code: "39", ko: "고치", ja: "高知" },
  { code: "40", ko: "후쿠오카", ja: "福岡" },
  { code: "41", ko: "사가", ja: "佐賀" },
  { code: "42", ko: "나가사키", ja: "長崎" },
  { code: "43", ko: "구마모토", ja: "熊本" },
  { code: "44", ko: "오이타", ja: "大分" },
  { code: "45", ko: "미야자키", ja: "宮崎" },
  { code: "46", ko: "가고시마", ja: "鹿児島" },
  { code: "47", ko: "오키나와", ja: "沖縄" },
];

/** 자주 쓰는 다른 한글 표기 */
const ALIASES: Record<string, string> = {
  토치기: "09",
  지바: "12",
  동경: "13",
  카나가와: "14",
  토야마: "16",
  키후: "21",
  토쿠시마: "36",
  카가와: "37",
  코치: "39",
  쿠마모토: "43",
  카고시마: "46",
  톳토리: "31",
  돗도리: "31",
};

const LOOKUP = new Map<string, string>();
for (const p of PREFECTURES) {
  LOOKUP.set(p.ko, p.code);
  LOOKUP.set(p.ja, p.code);
}
for (const [name, code] of Object.entries(ALIASES)) LOOKUP.set(name, code);

/**
 * 산지 문구 → 현 코드. 못 찾으면 null.
 * "효고현", "효고 현", "니가타현 우오누마", "京都府", "東京都"처럼 써도 찾는다.
 */
export function prefectureCode(region: string | null | undefined): string | null {
  if (!region) return null;
  const head = region.trim().split(/[\s·,/()]+/)[0] ?? "";
  const compact = region.replace(/\s+/g, "");
  const candidates = [head, compact];
  for (const c of candidates) {
    if (!c) continue;
    const tries = [c, c.replace(/(현|부|県|府|都)$/, ""), c.replace(/도$/, "")];
    for (const t of tries) {
      const code = LOOKUP.get(t);
      if (code) return code;
    }
  }
  return null;
}
