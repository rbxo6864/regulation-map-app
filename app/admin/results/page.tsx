import { AutoForm } from "@/components/AutoForm";
import { ActionForm } from "@/components/ActionForm";
import { Badge, Empty, Evidence } from "@/components/ui";
import { allowed, hold } from "@/server/admin";
import { agencies, agencyDetail, fields, item, items, show } from "@/server/queries";
import { one, type SP } from "@/lib/params";
import { editResult } from "../actions";
import { requireAdmin } from "../auth";
import a from "../admin.module.css";
import s from "@/components/ui.module.css";
export const metadata = { title: "값 수정", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams, h = hold(Number(one(sp, "hold")) || 0), agency = h?.agency ?? one(sp, "agency"), code = h?.code ?? one(sp, "code"), it = item(code), d = agency ? agencyDetail(agency, "all") : null, r = it && d?.results.get(code);
  return (
    <div className="stack"><h1>평가값 직접 수정</h1>
      <div className={s.filters}><AutoForm action="/admin/results" label="고칠 값 고르기" key={agency + code}><div>
        <label className="label">지자체<select name="agency" defaultValue={agency}><option value="">고르세요</option>{agencies().map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label className="label" data-wide>항목<select name="code" defaultValue={code}><option value="">고르세요</option>{fields.map((f, i) => <optgroup key={f} label={f}>{items.filter(x => x.field === i + 1).map(x => <option key={x.code} value={x.code}>{x.name}</option>)}</optgroup>)}</select></label></div></AutoForm></div>
      {!r || !d ? <section className="surface"><Empty>지자체와 항목을 고르면 현재 값과 근거를 보면서 고칠 수 있습니다.</Empty></section> :
      <div className={a.two}>
        <section className="surface stack"><h2>새 값</h2><ActionForm action={editResult} key={`${agency}${code}${h?.id ?? ""}`}>
          <input type="hidden" name="agency" value={agency} /><input type="hidden" name="code" value={code} />{h && <><input type="hidden" name="hold" value={h.id} /><p className="warn">자동 갱신이 멈춘 이유: {h.why}</p></>}
          <label className="label">값<input name="value" defaultValue={h?.value ?? ""} required aria-describedby="can" /></label><p id="can" className="muted">쓸 수 있는 값: {allowed(code).join(", ")}. 숫자는 단위 없이 적습니다.</p>
          <label className="label">근거 조례 (비우면 지금 것 유지)<input name="law_name" defaultValue={h?.law_name ?? ""} /></label><label className="label">조문 (비우면 지금 것 유지)<textarea name="clause" rows={6} defaultValue={h?.clause ?? ""} /></label>
          <label className="label">수정 사유 (공개됩니다)<input name="reason" required /></label><p className="muted">저장하면 바로 공개되고 변동 이력에 남습니다.</p><button className="btn" data-primary>저장하고 공개</button></ActionForm></section>
        <section className="surface stack"><h2>현재 값</h2><p className="row"><Badge g={r.grade} /> <strong>{show(code, r.value)}</strong> <span>{d.name} · {it.name}</span></p><Evidence r={r} criteria={it.criteria} /></section>
      </div>}
    </div>
  );
}
