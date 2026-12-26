"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type PointerEvent, type MouseEvent } from "react";
import raw from "@/lib/map-shapes.json";
import s from "./RegionMap.module.css";
const shapes = raw as unknown as Record<string, { d: string; b: number[]; c: number[] }>;
export type Spot = { id: string; n: string; sido: string; g: string; r: number };
const LEGEND = [["S", "상위 5%"], ["A", "5~30%"], ["B", "30~70%"], ["C", "70~95%"], ["D", "하위 5%"]];
/** 색으로 보는 지도. 같은 정보가 옆 목록에 링크로 있으므로 키보드·낭독기는 목록을 쓴다 */
export function RegionMap({ spots, sido, selected, base, label }: { spots: Spot[]; sido: string; selected: string; base: string; label: string }) {
  const router = useRouter(), tip = useRef<HTMLDivElement>(null), byId = new Map(spots.map(x => [x.id, x]));
  // 멀리 떨어진 섬(울릉·옹진)까지 넣으면 시·도 지도가 지나치게 작아져 화면 범위를 정할 때만 뺀다
  const frame = spots.filter(x => !sido || (x.sido === sido && !/울릉군|옹진군/.test(x.n))).map(x => shapes[x.id].b);
  const b = [Math.min(...frame.map(f => f[0])), Math.min(...frame.map(f => f[1])), Math.max(...frame.map(f => f[2])), Math.max(...frame.map(f => f[3]))];
  const m = Math.max(b[2] - b[0], b[3] - b[1]) * 0.03, x = b[0] - m, y = b[1] - m, w = b[2] - b[0] + 2 * m, h = b[3] - b[1] + 2 * m;
  const at = (e: { target: EventTarget }) => byId.get((e.target as SVGElement).dataset?.id ?? "");
  const move = (e: PointerEvent) => {
    const t = tip.current, r = at(e); if (!t || e.pointerType === "touch") return;
    if (!r) { if (t.matches(":popover-open")) t.hidePopover(); return; }
    t.textContent = `${r.n} ${r.g}등급 ${r.r}위`; if (!t.matches(":popover-open")) t.showPopover();
    t.style.translate = `${Math.min(e.clientX + 14, document.documentElement.clientWidth - t.offsetWidth - 8)}px ${Math.min(e.clientY + 16, innerHeight - t.offsetHeight - 8)}px`;
  };
  const pick = (e: MouseEvent) => { const r = at(e); if (r) { const q = new URLSearchParams(base); if (sido && r.sido !== sido) q.set("sido", r.sido); q.set("id", r.id); router.push(`/?${q}`, { scroll: false }); } };
  // 휴대전화에서는 결과가 지도 아래에 있어, 고르면 그 자리로 옮긴다
  const before = useRef(selected);
  useEffect(() => { if (selected && selected !== before.current && matchMedia("(width < 37.5rem)").matches) document.getElementById("summary")?.scrollIntoView({ block: "start" }); before.current = selected; }, [selected]);
  const order = [...spots].sort((p, q) => Number(p.id === selected) - Number(q.id === selected));
  return (
    <div className="stack tight">
      <ul className={`${s.legend} muted`}>{LEGEND.map(([g, t]) => <li key={g}><i style={{ background: `var(--grade-${g.toLowerCase()})` }} />{g} {t}</li>)}</ul>
      <div className={s.box} style={{ "--ratio": (w / h).toFixed(4) } as React.CSSProperties}>
        <svg className={s.svg} viewBox={`${x} ${y} ${w} ${h}`} role="img" aria-label={`${label} 등급 지도. 같은 내용이 목록에 있습니다.`} onClick={pick} onPointerMove={move} onPointerLeave={() => tip.current?.matches(":popover-open") && tip.current.hidePopover()}>
          {order.map(p => <path key={p.id} d={shapes[p.id].d} data-id={p.id} data-g={p.g} data-off={(sido && p.sido !== sido) || undefined} data-on={p.id === selected || undefined} />)}
        </svg>
        {sido && spots.filter(p => p.sido === sido).map(p => { const [cx, cy] = shapes[p.id].c; return <div key={p.id} aria-hidden="true" className={s.tag} style={{ insetInlineStart: `${((cx - x) / w * 100).toFixed(2)}%`, insetBlockStart: `${((cy - y) / h * 100).toFixed(2)}%` }}><span>{p.n.split(" ").slice(1).join(" ") || p.n} </span>{p.g}</div>; })}
      </div>
      <div ref={tip} popover="manual" className={s.tip} aria-hidden="true" />
    </div>
  );
}
