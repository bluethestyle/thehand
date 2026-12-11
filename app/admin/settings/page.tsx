import Link from "next/link";
import { AdminFrame } from "@/components/admin/AdminFrame";
import { ChevronRightIcon } from "@/components/admin/icons";
import f from "@/components/admin/admin-v2.module.css";
import st from "@/components/admin/settings.module.css";

export const dynamic = "force-dynamic";

const LINKS = [
  { href: "/admin/branding", title: "로고", sub: "손님 화면 상단과 표지에 나오는 로고" },
  { href: "/admin/density", title: "글자 크기", sub: "손님 화면 메뉴 목록의 글자 크기" },
  { href: "/admin/password", title: "비밀번호", sub: "관리자 화면에 들어갈 때 쓰는 비밀번호" },
];

export default function AdminSettings() {
  return (
    <AdminFrame tab="settings">
      <div className={f.pageHead}>
        <div className={f.pageTitle}>설정</div>
      </div>
      <nav className={st.list} aria-label="설정 항목">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={st.row}>
            <span className={st.rowText}>
              <span className={st.rowTitle}>{l.title}</span>
              <span className={st.rowSub}>{l.sub}</span>
            </span>
            <ChevronRightIcon size={20} className={st.rowChevron} />
          </Link>
        ))}
      </nav>
    </AdminFrame>
  );
}
