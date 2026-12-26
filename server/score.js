import { all, get } from "./db.js";
import { RULES, POINT, gradeOf } from "./rules.js";

export const FIELDS = ["공장설립", "주택건축", "도시계획시설", "공유재산/세정지원", "부담금", "환경규제", "공공수주납품", "소상공인", "신산업"];
// 종합점수의 분야 가중치: 2026-06-16 발표본(점수계산_가중치 시트)과 같다. 합 87.5 라 만점도 87.5점이다.
export const FIELD_WEIGHT = [10, 7.5, 10, 7.5, 7.5, 10, 10, 12.5, 12.5];

// 업종별 맞춤: 그 업종이 실제로 마주치는 항목만 골라 항목 가중치대로 다시 계산한다.
export const PRESETS = [
  { id: "all", name: "전체", desc: "9개 분야 57개 항목 종합" },
  { id: "factory", name: "제조·공장", desc: "공장 입지, 산업단지, 부담금, 폐수·하수", codes: ["1-*", "3-1", "3-2", "3-6", "5-*", "6-1", "6-2", "6-3", "6-4"] },
  { id: "housing", name: "주택·건축", desc: "주택 건축, 심의, 예치금, 공사장 소음", codes: ["2-*", "1-3", "1-7", "1-8", "1-9", "5-1", "5-2", "5-3", "6-5"] },
  { id: "shop", name: "소상공인·상가", desc: "골목형상점가, 이차보전, 대부료, 주차", codes: ["8-*", "4-2", "4-3", "4-4", "4-5", "4-8", "4-9", "4-10", "6-3", "1-10"] },
  { id: "solar", name: "태양광·에너지", desc: "이격거리, 개발행위허가, 도로점용", codes: ["9-1", "9-2", "9-3", "1-1", "1-6", "1-7", "1-8", "1-11", "3-6", "4-4"] },
  { id: "works", name: "건설·공공납품", desc: "지역업체 우대, 하도급, 굴착, 소음", codes: ["7-*", "6-5", "5-3", "1-9"] },
  { id: "green", name: "미래차·녹색건축", desc: "자율주행, 친환경차, 녹색건축 지원", codes: ["9-4", "9-5", "9-6", "9-7", "1-10"] },
];
export const items = all("select * from items order by ord").map(i => ({ ...i, criteria: JSON.parse(i.criteria) }));
export const itemOf = Object.fromEntries(items.map(i => [i.code, i]));
export const expand = codes => items.map(i => i.code).filter(c => codes.some(p => p === c || (p.endsWith("*") && c.startsWith(p.slice(0, -1)))));

/** 항목이 줄 수 있는 최고 점수 (기준표에 S·A가 없는 항목이 많아 분야 점수를 100점 만점으로 맞출 때 쓴다) */
const MAX = Object.fromEntries(Object.entries(RULES).map(([c, r]) => [c, Math.max(...[...Object.values(r.map ?? {}), ...(r.bands ?? []).map(b => b[0]), r.none].map(g => POINT[g]))]));

/** 엑셀 PERCENTILE(포함) 과 같은 보간 */
export function percentile(sorted, p) {
  const k = (sorted.length - 1) * p, f = Math.floor(k);
  return sorted[f] + (k - f) * ((sorted[f + 1] ?? sorted[f]) - sorted[f]);
}
/** 상대평가: 상위 5% S, 30% A, 70% B, 95% C, 나머지 D. 같은 점수는 같은 순위 */
export function rankAll(list) {
  const s = list.map(x => x.score).sort((a, b) => a - b), eps = 1e-9;
  const cut = [["S", 0.95], ["A", 0.7], ["B", 0.3], ["C", 0.05]].map(([g, p]) => [g, percentile(s, p)]);
  return list.map(x => ({ ...x, rank: 1 + s.filter(v => v > x.score + eps).length, grade: cut.find(([, c]) => x.score >= c - eps)?.[0] ?? "D" }));
}

let snap = null;
export const invalidate = () => { snap = null; };
function points() {
  // 자동 갱신은 다른 프로세스에서 돌 수도 있어 DB 변경 번호로 캐시를 확인한다
  const v = get("select coalesce(max(id),0) v from history").v;
  if (snap?.v === v) return snap;
  const p = new Map();
  for (const r of all("select agency,code,value from results")) {
    if (!p.has(r.agency)) p.set(r.agency, {});
    p.get(r.agency)[r.code] = POINT[gradeOf(r.code, r.value)] ?? 0;
  }
  return (snap = { v, p, memo: new Map() });
}
const ratio = (pt, codes) => {
  let a = 0, b = 0;
  for (const c of codes) { a += pt[c] * itemOf[c].weight; b += MAX[c] * itemOf[c].weight; }
  return (100 * a) / b;
};
const fieldCodes = FIELDS.map((_, i) => items.filter(x => x.field === i + 1).map(x => x.code));

/** kind: "all" | "field:1".."field:9" | "codes:1-1,2-3" */
export function scores(kind = "all") {
  const s = points();
  if (s.memo.has(kind)) return s.memo.get(kind);
  const calc = kind === "all" ? pt => fieldCodes.reduce((t, c, i) => t + (ratio(pt, c) * FIELD_WEIGHT[i]) / 100, 0)
    : kind.startsWith("field:") ? pt => ratio(pt, fieldCodes[kind.slice(6) - 1])
    : pt => ratio(pt, kind.slice(6).split(","));
  const r = rankAll([...s.p].map(([id, pt]) => ({ id, score: calc(pt) })));
  if (s.memo.size > 200) s.memo.clear();
  s.memo.set(kind, r);
  return r;
}
/** 화면에서 온 조건을 검증해 kind 로 바꾼다 */
export function kindFrom(q) {
  const f = Number(q.get("field"));
  if (Number.isInteger(f) && f >= 1 && f <= 9) return `field:${f}`;
  const preset = PRESETS.find(p => p.id === q.get("preset"));
  if (preset?.codes) return `codes:${expand(preset.codes).join(",")}`;
  const picked = (q.get("codes") ?? "").split(",").filter(c => itemOf[c]);
  return picked.length ? `codes:${expand(picked).join(",")}` : "all";
}
