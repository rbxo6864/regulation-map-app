import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { DataTable, Empty } from "@/components/ui";
import { overview } from "@/server/admin";
import { item, show } from "@/server/queries";
import { keepOld, logout, runUpdate } from "./actions";
import { requireAdmin } from "./auth";
import p from "../page.module.css";
import a from "./admin.module.css";
export const metadata = { title: "할 일", robots: { index: false } };
export default async function Page() {
  await requireAdmin();
  const o = overview(), dollars = o.usage.reduce((t, u) => t + u.cost, 0), when = o.lastUpdate ? new Date(o.lastUpdate).toLocaleString("ko", { timeZone: "Asia/Seoul" }) : "아직 없음";
  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "space-between" }}><h1>할 일</h1><form action={logout}><button className="btn">로그아웃</button></form></div>
      <div className={a.two}>
        <section className="surface stack" aria-labelledby="h"><h2 id="h">확인할 값 {o.holds.length}건</h2><p className="muted">자동 판정을 믿을 수 없어 이전 값을 유지하고 있는 항목입니다.</p>
          {o.holds.length ? <ul className="stack">{o.holds.map(h => <li key={h.id} className={a.task}><strong>{h.name} · {item(h.code).name}</strong><span>{h.law_name}</span><span className="muted">{h.why}</span>
            <div className="row"><Link className="btn" data-primary href={`/admin/results?hold=${h.id}`}>값 확인</Link><ActionForm action={keepOld} className={a.inline}><input type="hidden" name="id" value={h.id} /><button className="btn">이전 값 유지</button></ActionForm></div></li>)}</ul> : <Empty>확인할 값이 없습니다.</Empty>}</section>
        <div className="stack">
          <section className="surface stack tight"><h2>검수할 민원 {o.cases.waiting.toLocaleString()}건</h2><p className="muted">전체 {o.cases.total.toLocaleString()}건 중 {o.cases.published}건을 공개하고 있습니다.</p><p><Link className="btn" href="/admin/cases">검수하기</Link></p></section>
          <section className="surface stack tight"><h2>자동 갱신</h2>{process.env.UPDATE_HOUR === "off" && <p><strong>꺼져 있습니다.</strong> 아래 버튼을 누를 때만 갱신합니다. 다시 켜려면 .env 의 UPDATE_HOUR 를 시각(예: 5)으로 바꾸고 서버를 다시 시작하세요.</p>}{(!o.lawReady || !o.llmReady) && <p className="warn">{[!o.lawReady && "법제처 인증키(LAW_OC)", !o.llmReady && "Claude 키(ANTHROPIC_API_KEY)"].filter(Boolean).join("와 ")}가 없어 갱신이 멈춰 있습니다. .env 에 넣고 다시 시작하세요.</p>}
            {o.lastError && <p className="warn">최근 오류: {o.lastError}</p>}<p>최근 완료 {when}, 처리할 조례 {o.pending}건</p><ActionForm action={runUpdate}><button className="btn" style={{ justifySelf: "start" }}>지금 갱신</button></ActionForm></section>
          <section className="surface stack tight"><h2>AI 사용료 누적 ${dollars.toFixed(2)}</h2><DataTable caption="월별 AI 사용료" empty="아직 사용 기록이 없습니다." rows={o.usage.map(u => ({ ...u, id: u.month + u.purpose }))} cols={[{ label: "월", cell: u => u.month }, { label: "용도", cell: u => u.purpose }, { label: "호출", num: true, cell: u => u.n.toLocaleString() }, { label: "토큰", num: true, cell: u => (u.input + u.output).toLocaleString() }, { label: "달러", num: true, cell: u => u.cost.toFixed(2) }]} /></section>
        </div>
      </div>
      <section className="surface"><details><summary><strong>발표본과 등급이 다른 값 {o.diffs.length}건</strong></summary><p className="muted">이 앱은 평가기준표를 그대로 적용합니다. 2025년 엑셀의 등급과 다른 곳입니다.</p>
        <DataTable caption="발표본과 등급이 다른 값" empty="없습니다." rows={o.diffs.map(d => ({ ...d, id: d.agency + d.code }))} cols={[{ label: "지자체", cell: d => <Link className="link" prefetch={false} href={`/admin/results?agency=${d.agency}&code=${d.code}`}>{d.name}</Link> }, { label: "항목", cell: d => item(d.code).name }, { label: "값", cell: d => show(d.code, d.value) }, { label: "발표", cell: d => d.published_grade }, { label: "기준표", cell: d => d.grade }]} /></details></section>
    </div>
  );
}
