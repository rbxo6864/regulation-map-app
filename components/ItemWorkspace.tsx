import Link from "next/link";
import { AutoForm } from "./AutoForm";
import { Badge, DataTable, Empty, GradeHint, ListDetail, Spread } from "./ui";
import { fields, GRADES, item, itemRows, items, show, sidos, spread } from "@/server/queries";
import { day, href, one, type SP } from "@/lib/params";
import s from "./ui.module.css";
import p from "@/app/page.module.css";
export function ItemWorkspace({ sp, code }: { sp: SP; code?: string }) {
  const field = Number(one(sp, "fd")) || 0, q = one(sp, "iq").trim(), dist = spread(), it = code ? item(code) : null;
  const shown = items.filter(i => (!field || i.field === field) && (!q || i.name.replace(/\s/g, "").includes(q.replace(/\s/g, ""))));
  const keep = { fd: one(sp, "fd"), iq: q };
  return (
    <div className="stack">
      <div className="row"><h1>평가항목 {items.length}개</h1><GradeHint /></div>
      <ListDetail top={<div className={s.filters}><AutoForm action="/items" label="평가항목 찾기" key={JSON.stringify(keep)}><div>
        <label className="label">분야<select name="fd" defaultValue={keep.fd}><option value="">모든 분야</option>{fields.map((f, i) => <option key={f} value={i + 1}>{f}</option>)}</select></label>
        <label className="label" data-wide>항목 찾기<input type="search" name="iq" defaultValue={q} placeholder="예: 경사도, 용적률" enterKeyHint="search" /></label><button className="btn">찾기</button></div></AutoForm></div>} id="item-list" open={!!it} back={href("/items", keep)} listLabel="평가항목 목록"
        list={shown.length ? <>{fields.map((f, i) => { const l = shown.filter(x => x.field === i + 1); return l.length > 0 && <div key={f}><h2>{f}</h2><ul>{l.map(x => <li key={x.code}><Link className={p.itemRow} prefetch={false} aria-current={x.code === code ? "true" : undefined} href={href(`/items/${x.code}`, keep)}><span>{x.name}</span><Spread n={dist.get(x.code)!} /></Link></li>)}</ul></div>; })}</> : <Empty>조건에 맞는 항목이 없습니다.</Empty>}
        detail={it ? <Detail code={it.code} sp={sp} keep={keep} /> : <section className="surface"><Empty>항목을 고르면 전국 분포와 지자체별 값을 볼 수 있습니다.</Empty></section>} />
    </div>
  );
}
function Detail({ code, sp, keep }: { code: string; sp: SP; keep: SP }) {
  const it = item(code), n = spread(code).get(code)!, max = Math.max(...Object.values(n)), path = `/items/${code}`, f = { sido: one(sp, "sido"), grade: one(sp, "grade"), q: one(sp, "q") }, rows = itemRows(code, f);
  return (
    <>
      <section className="surface stack"><div><p className="muted">{it.field_name}</p><h2>{it.name}</h2></div>
        <ul className={p.dist} aria-label="전국 등급 분포">{GRADES.map((g, i) => (it.criteria[i] || n[g] > 0) && <li key={g}><Badge g={g} /><div><span>{it.criteria[i] ?? "기준표에 없음"}</span><div className={p.bar} style={{ inlineSize: `${n[g] / max * 100}%`, background: `var(--grade-${g.toLowerCase()})` }} /></div><span className="num">{n[g]}곳</span></li>)}</ul></section>
      <section className="surface stack"><h2>지자체별 값</h2>
        <div className={s.filters}><AutoForm action={path} label="지자체 값 거르기" key={JSON.stringify(sp)}><div>{Object.entries(keep).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={String(v)} />)}
          <label className="label">시·도<select name="sido" defaultValue={f.sido}><option value="">전국</option>{sidos().map(x => <option key={x}>{x}</option>)}</select></label>
          <label className="label">등급<select name="grade" defaultValue={f.grade}><option value="">모든 등급</option>{GRADES.map(g => <option key={g}>{g}</option>)}</select></label>
          <label className="label">지자체<input type="search" name="q" defaultValue={f.q} enterKeyHint="search" /></label><button className="btn">찾기</button></div></AutoForm></div>
        <p className="muted" role="status">{rows.length}곳</p>
        <DataTable caption={`${it.name} 지자체별 값`} empty="조건에 맞는 지자체가 없습니다." rows={rows} cols={[
          { label: "지자체", cell: r => <Link className="link" prefetch={false} href={`/agencies/${r.id}?item=${code}#i-${code}`}>{r.name}</Link> }, { label: "등급", cell: r => <Badge g={r.grade} /> }, { label: "값", cell: r => show(code, r.value) },
          { label: "근거 조례", cell: r => r.law_name ? <>{r.law_name} <span className="muted" style={{ whiteSpace: "nowrap" }}>{day(r.law_date)}</span></> : <span className="muted">없음</span> }]} /></section>
    </>
  );
}
