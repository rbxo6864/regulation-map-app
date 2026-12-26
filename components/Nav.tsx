"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import s from "./scaffold.module.css";
const ICON: Record<string, React.ReactNode> = {
  map: <path d="M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7 9 4Zm0 0v13m6-10v13" />,
  place: <path d="M4 20V9l6-4v15M10 20h10V10h-6M7 10v.01M7 14v.01M14 14h2m-2 3h2" />,
  item: <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 1.5-2M4 12l1 1 1.5-2M4 18l1 1 1.5-2" />,
  change: <path d="M12 7v5l3 2M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5" />,
  talk: <path d="M4 5h16v11H11l-4 4v-4H4V5Zm4 4h8m-8 3h5" />,
  todo: <path d="M5 4h14v16H5zM9 9l1.5 1.5L14 7.5M9 15h6" />,
  edit: <path d="m4 20 1-4L16 5l3 3L8 19l-4 1ZM14 7l3 3" />,
  chart: <path d="M4 20h16M7 16v-5m5 5V6m5 10v-8" />,
};
const PUBLIC = [["/", "지도", "map"], ["/agencies", "지자체", "place"], ["/items", "평가항목", "item"], ["/changes", "변동 이력", "change"], ["/cases", "민원사례", "talk"]];
const ADMIN = [["/admin", "할 일", "todo"], ["/admin/results", "값 수정", "edit"], ["/admin/cases", "민원 검수", "talk"], ["/admin/sentiment", "체감도", "chart"], ["/", "공개 화면", "map"]];
export function Nav() {
  const path = usePathname(), admin = path.startsWith("/admin");
  if (path === "/admin/login") return null;
  return (
    <nav className={s.nav} aria-label={admin ? "관리 메뉴" : "주 메뉴"}>
      <ul>{(admin ? ADMIN : PUBLIC).map(([to, name, icon]) => {
        const on = to === "/" || to === "/admin" ? path === to : path.startsWith(to);
        return <li key={to}><Link href={to} aria-current={on ? "page" : undefined}><svg viewBox="0 0 24 24" aria-hidden="true">{ICON[icon]}</svg>{name}</Link></li>;
      })}</ul>
    </nav>
  );
}
