import Link from "next/link";
import { ViewTransition } from "react";
import { AgencyList, Badge, Empty, Evidence, GradeHint, ListDetail } from "./ui";
import { ScopeBar } from "./ScopeBar";
import { agencyDetail, agencyRows, fields, GRADES, item, items, scope, show, weakest } from "@/server/queries";
import { day, href, one, type SP } from "@/lib/params";
import p from "@/app/page.module.css";

export function AgencyWorkspace({ sp, id }: { sp: SP; id?: string }) {
  const sc = scope(sp), rows = agencyRows(sc.kind, { q: one(sp, "q"), sido: one(sp, "sido"), grade: one(sp, "grade"), sort: one(sp, "sort") }), d = id ? agencyDetail(id, sc.kind) : null, path = id ? `/agencies/${id}` : "/agencies";
  const list = { ...sp, item: "" };
  return (
    <div className="stack">
      <div className="row"><h1>지자체 비교: {sc.label}</h1><GradeHint /></div>
      <ListDetail top={<ScopeBar path="/agencies" sp={list}>
        <label className="label">등급<select name="grade" defaultValue={one(sp, "grade")}><option value="">모든 등급</option>{GRADES.map(g => <option key={g}>{g}</option>)}</select></label>
        <label className="label">정렬<select name="sort" defaultValue={one(sp, "sort")}><option value="">친화적인 순</option><option value="worst">규제가 강한 순</option><option value="name">이름순</option></select></label>
        <label className="label" data-wide>지자체 찾기<input type="search" name="q" defaultValue={one(sp, "q")} placeholder="예: 수원, 부산 중구" enterKeyHint="search" /></label>
        <button className="btn">찾기</button>
      </ScopeBar>} id="agency-list" open={!!d} back={href("/agencies", list)} listLabel="지자체 목록"
        list={<><p className="muted" role="status">{rows.length}곳</p><AgencyList rows={rows} selected={id} morph to={x => href(`/agencies/${x}`, list)} /></>}
        detail={d ? <Detail d={d} sp={sp} path={path} /> : <section className="surface"><Empty>목록에서 지자체를 고르면 항목별 값과 근거 조례가 여기에 나옵니다.</Empty></section>} />
    </div>
  );
}
function Detail({ d, sp, path }: { d: NonNullable<ReturnType<typeof agencyDetail>>; sp: SP; path: string }) {
  const sc = scope(sp), open = one(sp, "item"), weak = weakest(d, sc.codes, 3);
  return (
    <>
      <section className="surface stack" aria-labelledby="who">
        <div className={p.hero}><Badge g={d.scoped.grade} big /><div><ViewTransition name={`agency-${d.id}`} share="morph" default="none"><h2 id="who" style={{ inlineSize: "fit-content" }}>{d.name}</h2></ViewTransition>
          <p>{sc.label} <strong>{d.scoped.rank}위</strong> <span className="muted">{d.scoped.score.toFixed(1)}점 / {sc.max}점{sc.kind !== "all" && ` · 종합 ${d.total.rank}위 ${d.total.grade}`}</span></p>
          {weak.length > 0 && <p className="muted">규제가 강한 항목: {weak.map(w => w.name).join(", ")}</p>}</div></div>
        <div className={p.cards} role="group" aria-label="분야별 등급">{d.byField.map(f => <Link key={f.field} className={p.card} scroll={false} href={href(path, sp, { field: sc.field === f.field ? "" : f.field, item: "", codes: "", preset: "" })} aria-current={sc.field === f.field ? "true" : undefined}><span>{f.name}</span><span className="row"><Badge g={f.grade} /><span className="muted num">{f.rank}위</span></span></Link>)}</div>
        <p className="muted">참고 · 기업체감도: {d.sentiment ? `${d.sentiment.year}년 조사 ${d.sentiment.score}점${d.sentiment.grade ? ` (${d.sentiment.grade}등급)` : ""}, 규제 점수에는 반영하지 않습니다.` : "등록된 조사 결과가 없습니다."}</p>
      </section>
      <section className="surface" aria-labelledby="vals"><h2 id="vals">항목별 값과 근거</h2><p className="muted">항목을 누르면 등급 기준과 조문이 나옵니다.</p>
        <div className={p.itemsBox}><div className={p.items}>
          {fields.map((f, i) => { const its = items.filter(x => x.field === i + 1 && sc.codes.includes(x.code)); return its.length ? [<h3 key={f}>{f}</h3>, ...its.map(x => {
            const r = d.results.get(x.code)!, on = open === x.code;
            return [<Link key={x.code} id={`i-${x.code}`} className={p.item} scroll={false} prefetch={false} aria-current={on ? "true" : undefined} href={href(path, sp, { item: on ? "" : x.code })}><Badge g={r.grade} /><span>{x.name}</span><span className="muted">{show(x.code, r.value)}</span></Link>,
              on && <div key={`${x.code}-ev`} className={p.ev}><Evidence r={r} criteria={item(x.code).criteria} title={x.name} /><p><Link className="link" href={`/items/${x.code}?sido=${encodeURIComponent(d.sido)}`}>{d.sido} 다른 곳과 비교</Link></p></div>];
          })] : null; })}
        </div></div>
      </section>
      {d.changes.length > 0 && <section className="surface stack tight"><h2>최근 변동</h2><ul>{d.changes.map(h => <li key={h.id}><span className="muted">{day(h.at)}</span> {item(h.code).name}: {show(h.code, h.old_value)} → {show(h.code, h.new_value)} <span className="muted">({h.source})</span></li>)}</ul></section>}
      {d.cases.length > 0 && <section className="surface stack tight"><h2>이 지역 민원사례</h2><ul>{d.cases.map(c => <li key={c.id}><Link className="link" href={`/cases/${c.id}`}>{c.title}</Link></li>)}</ul></section>}
    </>
  );
}
