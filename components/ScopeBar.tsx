import Link from "next/link";
import s from "./ui.module.css";
import { AutoForm } from "./AutoForm";
import { fields, items, presets, sidos, scope } from "@/server/queries";
import { href, one, type SP } from "@/lib/params";
/** 무엇을 기준으로 볼지(업종·분야·고른 항목)와 어디를 볼지(시·도)를 고른다 */
export function ScopeBar({ path, sp, children, wide }: { path: string; sp: SP; children?: React.ReactNode; wide?: boolean }) {
  const sc = scope(sp), sido = one(sp, "sido"), keep = Object.keys(sp).filter(k => !["preset", "field", "codes", "page"].includes(k));
  return (
    <div className="stack">
      <div className="row" role="group" aria-label="업종으로 보기">
        {presets.map(p => <Link key={p.id} className={s.chip} title={p.desc} scroll={false} href={href(path, sp, { preset: p.id === "all" ? "" : p.id }, keep)} aria-current={!sc.field && !sc.picked && (sc.preset || "all") === p.id ? "true" : undefined}>{p.name}</Link>)}
      </div>
      <div className={s.filters}>
        <AutoForm action={path} label="조건 고르기" key={JSON.stringify(sp)}><div>
          {sc.preset && <input type="hidden" name="preset" value={sc.preset} />}{sc.picked && <input type="hidden" name="codes" value={sc.codes.join(",")} />}
          <label className="label">분야<select name="field" defaultValue={sc.field || ""}><option value="">{sc.field ? "분야 선택 안 함" : "선택 안 함"}</option>{fields.map((f, i) => <option key={f} value={i + 1}>{f}</option>)}</select></label>
          <label className="label">시·도<select name="sido" defaultValue={sido}><option value="">전국</option>{sidos().map(x => <option key={x}>{x}</option>)}</select></label>
          {children}
          <button type="button" className="btn" popoverTarget="picker" style={{ anchorName: "--picker" } as any}>항목 직접 고르기{sc.picked ? ` (${sc.codes.length})` : ""}</button>
        </div></AutoForm>
      </div>
      <div id="picker" popover="auto" className={s.pop} data-wide style={{ positionAnchor: "--picker" } as any}>
        <AutoForm action={path} auto={false} label="비교할 항목 고르기" key={sc.kind}>
          {sido && <input type="hidden" name="sido" value={sido} />}
          <div className="stack"><p>고른 항목만으로 점수와 순위를 다시 계산합니다.</p>
            <div className={s.picks}>{fields.map((f, i) => <fieldset key={f}><legend>{f}</legend>{items.filter(x => x.field === i + 1).map(x => <label key={x.code}><input type="checkbox" name="codes" value={x.code} defaultChecked={sc.picked && sc.codes.includes(x.code)} />{x.name}</label>)}</fieldset>)}</div>
            <div className={`row ${s.sticky}`}><button type="button" className="btn" popoverTarget="picker" popoverTargetAction="hide">닫기</button><button className="btn" data-primary>적용</button></div></div>
        </AutoForm>
      </div>
    </div>
  );
}
