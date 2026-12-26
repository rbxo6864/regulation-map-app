import Link from "next/link";
import { AutoForm } from "./AutoForm";
import { Empty, ListDetail } from "./ui";
import { cases, fields, publicCase } from "@/server/queries";
import { href, one, type SP } from "@/lib/params";
import s from "./ui.module.css";
import p from "@/app/page.module.css";
export function CaseWorkspace({ sp, id }: { sp: SP; id?: number }) {
  const field = Number(one(sp, "field")) || 0, q = one(sp, "q").trim(), rows = cases({ field, q }), c = id ? publicCase(id) : undefined;
  const top = <div className={s.filters}><AutoForm action="/cases" label="민원사례 찾기" key={JSON.stringify(sp)}><div>
        <label className="label">분야<select name="field" defaultValue={field || ""}><option value="">모든 분야</option>{fields.map((f, i) => <option key={f} value={i + 1}>{f}</option>)}</select></label>
        <label className="label" data-wide>낱말 찾기<input type="search" name="q" defaultValue={q} enterKeyHint="search" /></label><button className="btn">찾기</button></div></AutoForm></div>;
  return (
    <div className="stack"><div><h1>민원사례</h1><p className="muted">대한상공회의소가 조사·접수한 사례입니다. 규제 점수에는 반영하지 않습니다.</p></div>
      {!rows.length && !c && top}
      {!rows.length && !c ? <section className="surface"><Empty>{field || q ? "조건에 맞는 사례가 없습니다." : "아직 공개된 사례가 없습니다."}</Empty></section> :
      <ListDetail top={top} id="case-list" open={!!c} back={href("/cases", sp)} listLabel="민원사례 목록" list={<ul>{rows.map(r => <li key={r.id}><Link className={p.itemRow} aria-current={r.id === id ? "true" : undefined} href={href(`/cases/${r.id}`, sp)}><span>{r.title}</span><span className="muted">{[r.name, r.field && fields[r.field - 1]].filter(Boolean).join(" · ")}</span></Link></li>)}</ul>}
        detail={c ? <article className="surface stack"><h2>{c.title}</h2><p className="muted">{[c.name, c.field && fields[c.field - 1], c.law && `관련 법령 ${c.law}`].filter(Boolean).join(" · ")}</p><p className="pre">{c.body}</p>{c.agency && <p><Link className="link" href={href(`/agencies/${c.agency}`, {}, { field: c.field })}>{c.name} 규제 보기</Link></p>}</article> : <section className="surface"><Empty>사례를 고르면 내용이 여기에 나옵니다.</Empty></section>} />}
    </div>
  );
}
