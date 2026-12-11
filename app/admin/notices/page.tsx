import Link from "next/link";
import { getMenuData } from "@/lib/data";
import { AdminFrame } from "@/components/admin/AdminFrame";
import { ChevronRightIcon, ImageIcon } from "@/components/admin/icons";
import f from "@/components/admin/admin-v2.module.css";
import s from "@/components/admin/admin.module.css";

export const dynamic = "force-dynamic";

export default async function AdminNotices() {
  const data = await getMenuData();
  const pages = data.pages
    .filter((p) => p.type === "image" || p.type === "event")
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <AdminFrame tab="notices">
      <div className={f.pageHead}>
        <div>
          <div className={f.pageTitle}>공지 · 이벤트</div>
          <div className={f.pageSub}>
            사진 위에 가격·문구 스티커를 붙이는 페이지입니다. 새 페이지는 ‘페이지·순서’에서 추가합니다.
          </div>
        </div>
      </div>

      {pages.length === 0 ? (
        <div className={s.noticeEmpty}>
          <ImageIcon size={28} />
          <p className={s.noticeEmptyText}>아직 공지·이벤트 페이지가 없어요.</p>
          <Link href="/admin" className={s.noticeEmptyLink}>
            페이지·순서에서 추가하기
          </Link>
        </div>
      ) : (
        <ul className={s.noticeList}>
          {pages.map((p) => {
            const count = p.stickers?.length ?? 0;
            const meta = [
              p.type === "event" ? "이벤트" : "이미지",
              `스티커 ${count}개`,
              p.imageUrl ? null : "배경 이미지 없음",
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <li key={p.id}>
                <Link
                  href={`/admin/page/${p.id}/stickers`}
                  className={`${s.noticeRow} ${p.isHidden ? s.noticeRowHidden : ""}`}
                >
                  <span className={`${s.noticeThumb} ${p.type === "event" ? s.thumbEvent : s.thumbImage}`}>
                    {p.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.imageUrl} alt="" />
                    ) : (
                      <ImageIcon size={20} />
                    )}
                  </span>
                  <span className={s.noticeBody}>
                    <span className={s.noticeTitleRow}>
                      <span className={s.noticeTitle}>{p.title || "이름 없음"}</span>
                      {p.isHidden && <span className={`${s.typeBadge} ${s.badgeHidden}`}>숨김</span>}
                    </span>
                    <span className={s.noticeMeta}>{meta}</span>
                  </span>
                  <ChevronRightIcon size={20} className={s.noticeChevron} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </AdminFrame>
  );
}
