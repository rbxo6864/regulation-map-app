import { ActionForm } from "@/components/ActionForm";
import { sentimentInfo } from "@/server/admin";
import { importSentiment } from "../actions";
import { requireAdmin } from "../auth";
export const metadata = { title: "체감도", robots: { index: false } };
export default async function Page() {
  await requireAdmin();
  const i = sentimentInfo();
  return <div className="stack" style={{ maxInlineSize: "46rem" }}><div><h1>기업체감도 등록</h1><p className="muted">{i.n ? `지금 ${i.year}년 자료 ${i.n}곳이 올라 있습니다.` : "올라 있는 자료가 없습니다."} 참고로만 보여 주고 점수 계산에는 쓰지 않습니다.</p></div>
    <section className="surface"><ActionForm action={importSentiment} confirm={i.n ? { on: "", title: "지금 자료를 새 자료로 바꿀까요?", body: `${i.year}년 자료 ${i.n}곳이 지워지고 새 자료로 바뀝니다. 되돌릴 수 없습니다.`, yes: "바꾸기" } : undefined}>
      <label className="label">조사 연도<input name="year" type="number" min={2014} max={2100} inputMode="numeric" required defaultValue={i.year ?? ""} /></label>
      <label className="label">자료<textarea name="csv" rows={14} required aria-describedby="fmt" placeholder={"경기도 수원시,71.2,A"} /></label><p id="fmt" className="muted">한 줄에 지자체명, 점수, 등급 순서로 적습니다. 엑셀에서 복사해 붙여도 되고 등급은 없어도 됩니다. 한 줄이라도 틀리면 저장하지 않습니다.</p><button className="btn" data-primary>저장</button></ActionForm></section></div>;
}
