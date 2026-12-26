import Link from "next/link";
import { ScopeBar } from "@/components/ScopeBar";
import { RegionMap } from "@/components/RegionMap";
import { AgencyList, Badge, GradeHint } from "@/components/ui";
import { agencyDetail, agencyRows, lastUpdate, scope, show, weakest } from "@/server/queries";
import { href, one, SCOPE, type SP } from "@/lib/params";
import p from "./page.module.css";

export default async function Home({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams, sc = scope(sp), all = agencyRows(sc.kind), sido = all.some(r => r.sido === one(sp, "sido")) ? one(sp, "sido") : "", rows = sido ? all.filter(r => r.sido === sido) : all;
  const d = one(sp, "id") ? agencyDetail(one(sp, "id"), sc.kind) : null, to = (id: string) => href("/", sp, { id }), upd = lastUpdate();
  const clean = { ...sp, sido, id: "" };
  return (
    <div className="stack">
      <div className="row"><h1>{sido || "전국"} 규제 지도: {sc.label}</h1><GradeHint /><span className="muted">{upd ? `${new Date(upd).toLocaleDateString("ko", { timeZone: "Asia/Seoul" })} 조례 확인` : "2025년 평가 결과"}</span></div>
      <ScopeBar path="/" sp={{ ...clean }} />
      <div className={p.box}><div className={p.grid}>
        <section className="surface" aria-label="지도"><RegionMap label={sc.label} sido={sido} selected={d?.id ?? ""} base={href("", clean).slice(1)} spots={all.map(r => ({ id: r.id, n: r.name, sido: r.sido, g: r.grade, r: r.rank }))} /></section>
        <section className="surface stack" id="summary" aria-label="요약" aria-live="polite">
          {d ? <Brief d={d} sp={sp} /> : <>
            <h2>{sido ? `${sido} ${rows.length}곳` : "기업친화적인 곳"}</h2>
            <AgencyList rows={sido ? rows : rows.slice(0, 7)} to={to} />
            {!sido && <><h2>규제가 강한 곳</h2><AgencyList rows={rows.slice(-5).reverse()} to={to} /></>}
            <Link className="btn" href={href("/agencies", sp, { id: "" })}>전체 목록에서 찾기</Link></>}
        </section>
      </div></div>
    </div>
  );
}
function Brief({ d, sp }: { d: NonNullable<ReturnType<typeof agencyDetail>>; sp: SP }) {
  const sc = scope(sp), weak = weakest(d, sc.codes), page = `/agencies/${d.id}`;
  return (
    <>
      <div className={p.hero}><Badge g={d.scoped.grade} big /><div><h2>{d.name}</h2><p>{sc.label} <strong>{d.scoped.rank}위</strong> <span className="muted">{d.scoped.score.toFixed(1)}점 / {sc.max}점</span></p></div></div>
      {weak.length ? <><h3>먼저 확인할 규제</h3><ul>{weak.map(w => <li key={w.code}><Link className={p.item} href={`${href(page, sp, { item: w.code }, SCOPE)}#i-${w.code}`}><Badge g={w.r.grade} /><span>{w.name}</span><span className="muted">{show(w.code, w.r.value)}</span></Link></li>)}</ul></> : <p>C·D 등급 항목이 없습니다.</p>}
      <div className="row"><Link className="btn" data-primary href={href(page, sp, {}, SCOPE)}>항목별 근거 보기</Link><Link className="btn" scroll={false} href={href("/", sp, { id: "" })}>목록으로</Link></div>
    </>
  );
}
