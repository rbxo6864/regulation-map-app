import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import s from "./ui.module.css";
import { href, day, type SP } from "@/lib/params";
import { KeepScroll } from "./KeepScroll";
import type { Grade, Row, Result } from "@/server/queries";

const MEAN: Record<Grade, string> = { S: "매우 친화", A: "친화", B: "보통", C: "규제 강함", D: "규제 매우 강함" };
export const Badge = ({ g, big }: { g: Grade; big?: boolean }) => <span className={s.badge} data-g={g} data-big={big || undefined} title={MEAN[g]}>{g}</span>;

export function Spread({ n }: { n: Record<Grade, number> }) {
  const e = Object.entries(n) as [Grade, number][];
  return <span className={s.spread} role="img" aria-label={e.map(([g, c]) => `${g} ${c}곳`).join(", ")}>{e.filter(([, c]) => c).map(([g, c]) => <i key={g} data-g={g} style={{ flexGrow: c }} />)}</span>;
}

export type Col<T> = { label: string; num?: boolean; cell: (r: T) => ReactNode };
/** 넓으면 머리글이 고정된 표, 600px 미만 컨테이너에서는 카드. display 를 바꿔도 표로 읽히게 role 을 붙인다 */
export function DataTable<T extends { id: string | number }>({ caption, cols, rows, empty }: { caption: string; cols: Col<T>[]; rows: T[]; empty: string }) {
  if (!rows.length) return <p className={s.empty}>{empty}</p>;
  return (
    <div className={s.tableBox}>
      <table className={s.table} role="table">
        <caption className="sr">{caption}</caption>
        <thead role="rowgroup"><tr role="row">{cols.map(c => <th key={c.label} role="columnheader" scope="col" data-num={c.num || undefined}>{c.label}</th>)}</tr></thead>
        <tbody role="rowgroup">{rows.map(r => <tr key={r.id} role="row">{cols.map(c => <td key={c.label} role="cell" data-label={c.label} data-num={c.num || undefined}><div>{c.cell(r)}</div></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** 지자체 목록 줄. 고른 줄의 이름은 상세 제목으로 이어진다(View Transition) */
export function AgencyList({ rows, to, selected, morph }: { rows: Row[]; to: (id: string) => string; selected?: string; morph?: boolean }) {
  if (!rows.length) return <p className={s.empty}>조건에 맞는 지자체가 없습니다. 검색어나 필터를 바꿔 보세요.</p>;
  return (
    <ol className={s.list}>{rows.map(r => {
      const name = <span>{r.sigungu || r.name}{r.sigungu && <small>{r.sido}</small>}</span>;
      return <li key={r.id}><Link href={to(r.id)} prefetch={false} aria-current={r.id === selected ? "true" : undefined}>
        <span className="num muted">{r.rank}<span className="sr">위</span></span>
        {morph && r.id !== selected ? <ViewTransition name={`agency-${r.id}`} share="morph" default="none">{name}</ViewTransition> : name}
        <Badge g={r.grade} /><span className="num">{r.score.toFixed(1)}<span className="sr">점</span></span>
      </Link></li>;
    })}</ol>
  );
}

export function ListDetail({ list, detail, open, back, listLabel, id, top }: { top?: ReactNode; list: ReactNode; detail: ReactNode; open: boolean; back: string; listLabel: string; id: string }) {
  return (
    <div className={s.split}>{top && <div className={s.top} data-open={open || undefined}>{top}</div>}<div className={s.panes} data-open={open || undefined}>
      <section id={id} className={`${s.listPane} surface stack`} aria-label={listLabel} tabIndex={-1}><KeepScroll target={id} />{list}</section>
      <div className={`${s.detailPane} stack`}>{open && <Link className={`btn ${s.back}`} href={back} style={{ justifySelf: "start" }}>← 목록</Link>}{detail}</div>
    </div></div>
  );
}

export function Hint({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const anchor = `--hint-${id}`;
  return <><button type="button" className={s.hint} popoverTarget={`hint-${id}`} aria-label={label} style={{ anchorName: anchor } as any}>?</button>
    <div id={`hint-${id}`} popover="auto" className={s.pop} style={{ positionAnchor: anchor } as any}><div className="stack tight">{children}</div></div></>;
}
export const GradeHint = () => <Hint id="grade" label="등급 설명 보기"><strong>등급은 이렇게 봅니다</strong><p>S가 가장 기업친화적이고 D가 규제가 가장 강합니다.</p><p>순위와 종합·분야·업종 등급은 228곳을 견준 상대평가입니다. 상위 5% S, 30%까지 A, 70%까지 B, 95%까지 C, 나머지가 D입니다.</p><p>항목별 등급은 평가기준표에 따른 절대평가입니다.</p></Hint>;

/** 별표를 글자로 그린 표의 선만 걷어 낸다. 글은 바꾸지 않는다 */
const tidy = (t: string) => t.split("\n").map(l => l.replace(/[|│┃\u2500-\u257f]+/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
const HOW: Record<string, string> = { ai: "AI가 판정에 쓴 조문입니다.", admin: "담당자가 확인한 내용입니다.", located: "평가값에 맞춰 조례 원문에서 자동으로 찾은 조문이라 실제 판정 근거와 다를 수 있습니다.", law: "조례는 확인했지만 해당 조문을 찾지 못했습니다.", none: "저장된 근거 조례가 없습니다." };
export function Evidence({ r, criteria, title }: { r: Omit<Result, "agency">; criteria?: (string | null)[]; title?: string }) {
  return (
    <section className={`${s.evidence} stack tight`} data-sure={r.evidence === "ai" || r.evidence === "admin" || undefined} aria-label={title ? `${title} 근거` : "근거"}>
      {title && <h3>{title}</h3>}
      {criteria && <p className="muted">등급 기준: {["S", "A", "B", "C", "D"].map((g, i) => criteria[i] && `${g} ${criteria[i]}`).filter(Boolean).join(" · ")}</p>}
      {r.law_name && <p><a className="link" href={`https://www.law.go.kr/자치법규/${encodeURIComponent(r.law_name.replace(/\s/g, ""))}`} target="_blank" rel="noopener">{r.law_name}<span className="sr"> (법제처 새 창)</span></a><br /><span className="muted">{day(r.law_date)} 공포 · {r.source} {day(r.updated_at)}</span></p>}
      <p className={s.how}>{HOW[r.evidence]}</p>
      {r.reason && <p className="muted">판단: {r.reason}</p>}
      {r.clause && <div className={`${s.clause} pre`} tabIndex={0} role="region" aria-label="조문 원문">{tidy(r.clause)}</div>}
    </section>
  );
}
export function Pager({ path, sp, page, pages }: { path: string; sp: SP; page: number; pages: number }) {
  if (pages < 2) return null;
  return <nav className={`row ${s.pager}`} aria-label="쪽 이동">{page > 1 && <Link className="btn" href={href(path, sp, { page: page - 1 })}>이전</Link>}<span className="num">{page} / {pages}</span>{page < pages && <Link className="btn" href={href(path, sp, { page: page + 1 })}>다음</Link>}</nav>;
}
export const Empty = ({ children }: { children: ReactNode }) => <p className={s.empty}>{children}</p>;
