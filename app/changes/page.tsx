import Link from "next/link";
import { AutoForm } from "@/components/AutoForm";
import { Badge, DataTable, Pager } from "@/components/ui";
import { changes, fields, grade, item, show, sidos } from "@/server/queries";
import { day, one, type SP } from "@/lib/params";
import s from "@/components/ui.module.css";
export const metadata = { title: "변동 이력" };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams, sido = one(sp, "sido"), field = Number(one(sp, "field")) || 0, c = changes({ sido, field, page: Number(one(sp, "page")) });
  return (
    <div className="stack"><h1>변동 이력</h1>
      <div className={s.filters}><AutoForm action="/changes" label="변동 거르기" key={JSON.stringify(sp)}><div>
        <label className="label">시·도<select name="sido" defaultValue={sido}><option value="">전국</option>{sidos().map(x => <option key={x}>{x}</option>)}</select></label>
        <label className="label">분야<select name="field" defaultValue={field || ""}><option value="">모든 분야</option>{fields.map((f, i) => <option key={f} value={i + 1}>{f}</option>)}</select></label></div></AutoForm></div>
      <section className="surface"><DataTable caption="평가값 변동 이력" rows={c.rows} empty={sido || field ? "조건에 맞는 변동이 없습니다." : "2025년 평가 이후 반영된 변동이 아직 없습니다. 조례가 바뀌거나 담당자가 값을 고치면 여기에 쌓입니다."} cols={[
        { label: "날짜", cell: h => <span className="num">{day(h.at)}</span> }, { label: "지자체", cell: h => <Link className="link" href={`/agencies/${h.agency}?item=${h.code}#i-${h.code}`}>{h.name}</Link> }, { label: "항목", cell: h => item(h.code).name },
        { label: "변동", cell: h => <span className="row"><span><Badge g={grade(h.code, h.old_value)} /> {show(h.code, h.old_value)}</span><span><span aria-hidden="true">→ </span><span className="sr">에서 </span><Badge g={grade(h.code, h.new_value)} /> {show(h.code, h.new_value)}</span></span> },
        { label: "근거", cell: h => <>{h.law_name}<br /><span className="muted">{h.source}{h.reason && `: ${h.reason}`}</span></> }]} /></section>
      <Pager path="/changes" sp={sp} page={c.page} pages={c.pages} /></div>
  );
}
