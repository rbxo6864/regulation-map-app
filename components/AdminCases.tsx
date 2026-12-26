import Link from "next/link";
import { AutoForm } from "./AutoForm";
import { ActionForm } from "./ActionForm";
import { Empty, ListDetail, Pager } from "./ui";
import { adminCase, adminCases } from "@/server/admin";
import { agencies, fields } from "@/server/queries";
import { editCase } from "@/app/admin/actions";
import { href, one, type SP } from "@/lib/params";
import s from "./ui.module.css";
import p from "@/app/page.module.css";
import a from "@/app/admin/admin.module.css";
export function AdminCases({ sp, id }: { sp: SP; id?: number }) {
  const state = one(sp, "state") || "waiting", q = one(sp, "q").trim(), l = adminCases(state, q, Number(one(sp, "page"))), c = id ? adminCase(id) : undefined;
  return (
    <div className="stack"><div><h1>민원 검수</h1><p className="muted">회사명, 이름, 투자금액처럼 누구인지 알 수 있는 내용을 지운 뒤 공개하세요. 연락처와 이메일이 남아 있으면 공개되지 않습니다.</p></div>
      <ListDetail top={<div className={s.filters}><AutoForm action="/admin/cases" label="민원 찾기" key={state + q}><div>
        <label className="label">상태<select name="state" defaultValue={state}><option value="waiting">검수 전</option><option value="published">공개 중</option><option value="all">전체</option></select></label>
        <label className="label" data-wide>낱말 찾기<input type="search" name="q" defaultValue={q} enterKeyHint="search" /></label><button className="btn">찾기</button></div></AutoForm></div>} id="admin-cases" open={!!c} back={href("/admin/cases", sp)} listLabel="민원 목록"
        list={<><p className="muted" role="status">{l.n.toLocaleString()}건</p>{l.rows.length ? <ul>{l.rows.map(r => <li key={r.id}><Link className={p.itemRow} prefetch={false} aria-current={r.id === id ? "true" : undefined} href={href(`/admin/cases/${r.id}`, sp)}><span>{(r.title || r.law || "제목 없음").slice(0, 80)}</span><span className="muted">{[r.law_type, r.published ? "공개 중" : r.reviewed_at ? "비공개" : "검수 전"].filter(Boolean).join(" · ")}</span></Link></li>)}</ul> : <Empty>해당하는 민원이 없습니다.</Empty>}<Pager path="/admin/cases" sp={sp} page={l.page} pages={l.pages} /></>}
        detail={c ? <div className={`${a.two} ${a.three}`}>
          <section className="surface stack"><h2>접수 원문</h2><p className="muted">관리자만 볼 수 있습니다.</p><div className="pre">{c.raw}</div></section>
          <section className="surface stack"><h2>공개할 내용</h2><ActionForm key={c.id} action={editCase} confirm={c.published ? { on: "0", title: "공개 중인 사례를 내릴까요?", body: "민원사례 화면에서 바로 사라집니다. 내용은 남아 있어 다시 공개할 수 있습니다.", yes: "비공개로 바꾸기" } : undefined}>
            <input type="hidden" name="id" value={c.id} /><label className="label">제목<input name="title" defaultValue={c.title ?? ""} /></label><label className="label">관련 법령<input name="law" defaultValue={c.law ?? ""} /></label><label className="label">내용<textarea name="draft" rows={12} defaultValue={c.draft ?? ""} /></label>
            <label className="label">지자체<select name="agency" defaultValue={c.agency ?? ""}><option value="">지역 없음</option>{agencies().map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label className="label">분야<select name="field" defaultValue={c.field ?? ""}><option value="">분야 없음</option>{fields.map((f, i) => <option key={f} value={i + 1}>{f}</option>)}</select></label>
            <div className="row"><button className="btn" data-primary name="published" value="1">{c.published ? "고쳐서 공개" : "공개"}</button><button className="btn" name="published" value="0">{c.published ? "비공개로 바꾸기" : "비공개로 두기"}</button></div></ActionForm></section></div> : <section className="surface"><Empty>목록에서 민원을 고르면 원문을 보면서 다듬을 수 있습니다.</Empty></section>} />
    </div>
  );
}
