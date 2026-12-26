// 화면이 쓰는 조회. 공개 화면용 함수는 민원 원문(raw)과 미공개 사례를 절대 돌려주지 않는다.
import * as D from "./db.js";
import { FIELDS, PRESETS, items as rawItems, itemOf, scores as rawScores, kindFrom, expand } from "./score.js";
import { gradeOf as rawGrade, show as rawShow } from "./rules.js";
import { SIDO } from "./chat.js";
import { one, type SP } from "../lib/params.ts";

const all = <T>(sql: string, ...a: any[]) => D.all(sql, ...a) as unknown as T[];
const get = <T>(sql: string, ...a: any[]) => D.get(sql, ...a) as unknown as T | undefined;
export type Grade = "S" | "A" | "B" | "C" | "D";
export const GRADES: Grade[] = ["S", "A", "B", "C", "D"];
export type Agency = { id: string; name: string; sido: string; sigungu: string };
export type Item = { code: string; field: number; field_name: string; name: string; weight: number; criteria: (string | null)[] };
export type Score = { id: string; score: number; rank: number; grade: Grade };
export type Result = { agency: string; code: string; value: string; law_name: string | null; clause: string | null; reason: string | null; evidence: string; law_date: string | null; source: string; updated_at: string };
export type Change = { id: number; agency: string; name: string; code: string; old_value: string; new_value: string; law_name: string | null; law_date: string | null; reason: string | null; source: string; at: string };
export type Case = { id: number; law_type: string; law: string | null; title: string; body: string; agency: string | null; name: string | null; field: number | null };

export const items = rawItems as unknown as Item[];
export const item = (c: string) => (itemOf as Record<string, Item>)[c];
export const grade = (c: string, v: string) => rawGrade(c, v) as Grade;
export const show = (c: string, v: string) => rawShow(c, v) as string;
export const fields = FIELDS as string[];
export const presets = (PRESETS as { id: string; name: string; desc: string }[]).map(({ id, name, desc }) => ({ id, name, desc }));
export const agencies = () => all<Agency>("select id,name,sido,sigungu from agencies order by name");
export const agency = (id: string) => get<Agency>("select id,name,sido,sigungu from agencies where id=?", id);
export const sidos = () => all<{ sido: string }>("select distinct sido from agencies order by sido").map(r => r.sido);
const scores = (k: string) => rawScores(k) as Score[];

/** 주소의 조건(업종·분야·고른 항목)을 점수 계산 기준으로 바꾼다 */
export function scope(sp: SP) {
  const q = new URLSearchParams({ field: one(sp, "field"), preset: one(sp, "preset"), codes: one(sp, "codes") }), kind = kindFrom(q) as string;
  const f = kind.startsWith("field:") ? Number(kind.slice(6)) : 0, preset = f ? undefined : presets.find(p => p.id === one(sp, "preset") && p.id !== "all");
  const codes = kind === "all" ? items.map(i => i.code) : f ? items.filter(i => i.field === f).map(i => i.code) : kind.slice(6).split(",");
  const picked = !f && !preset && kind !== "all";
  return { kind, field: f, preset: preset?.id ?? "", codes, picked, max: kind === "all" ? 87.5 : 100, label: f ? fields[f - 1] : preset?.name ?? (picked ? `직접 고른 ${codes.length}개 항목` : "종합") };
}
export type Row = Agency & Score;
export const presetCodes = (id: string) => expand((PRESETS as any[]).find(p => p.id === id)?.codes ?? []) as string[];

export function matches(name: string, q: string) {
  return q.trim().split(/\s+/).filter(Boolean).every(w => name.includes(w) || name.startsWith((SIDO as Record<string, string>)[w] ?? "\0"));
}
export function agencyRows(kind: string, f: { q?: string; sido?: string; grade?: string; sort?: string } = {}): Row[] {
  const by = new Map(scores(kind).map(s => [s.id, s]));
  const l = agencies().map(a => ({ ...a, ...by.get(a.id)! })).filter(a => (!f.sido || a.sido === f.sido) && (!f.grade || a.grade === f.grade) && (!f.q || matches(a.name, f.q)));
  if (f.sort === "name") return l;
  return l.sort((a, b) => (f.sort === "worst" ? b.rank - a.rank : a.rank - b.rank) || a.name.localeCompare(b.name, "ko"));
}
const caseCols = "c.id,c.law_type,c.law,c.title,c.draft body,c.agency,a.name,c.field";
export function agencyDetail(id: string, kind: string) {
  const a = agency(id); if (!a) return null;
  const pick = (k: string) => scores(k).find(x => x.id === id)!;
  return { ...a, total: pick("all"), scoped: pick(kind), byField: fields.map((name, i) => ({ name, field: i + 1, ...pick(`field:${i + 1}`) })),
    results: new Map(all<Result>("select agency,code,value,law_name,clause,reason,evidence,law_date,source,updated_at from results where agency=?", id).map(r => [r.code, { ...r, grade: grade(r.code, r.value) }])),
    changes: changes({ agency: id }).rows.slice(0, 5), cases: cases({ agency: id }),
    sentiment: get<{ year: number; score: number; grade: string | null }>("select year,score,grade from sentiment where agency=?", id) };
}
/** 규제가 강한(D·C) 항목을 가중치가 큰 순서로 */
export const weakest = (d: NonNullable<ReturnType<typeof agencyDetail>>, codes: string[], n = 5) =>
  codes.map(c => ({ ...item(c), r: d.results.get(c)! })).filter(x => x.r && "DC".includes(x.r.grade)).sort((a, b) => (a.r.grade === b.r.grade ? b.weight - a.weight : a.r.grade === "D" ? -1 : 1)).slice(0, n);

export function spread(code?: string) {
  const out = new Map<string, Record<Grade, number>>();
  for (const r of all<{ code: string; value: string; n: number }>("select code,value,count(*) n from results where (?1='' or code=?1) group by code,value", code ?? "")) {
    const o = out.get(r.code) ?? { S: 0, A: 0, B: 0, C: 0, D: 0 }; o[grade(r.code, r.value)] += r.n; out.set(r.code, o);
  }
  return out;
}
export function itemRows(code: string, f: { sido?: string; grade?: string; q?: string } = {}) {
  return all<Result & Agency>("select r.*,a.id,a.name,a.sido,a.sigungu from results r join agencies a on a.id=r.agency where r.code=? order by a.name", code)
    .map(({ id, name, sido, value, law_name, law_date }) => ({ id, name, sido, value, law_name, law_date, grade: grade(code, value) }))
    .filter(r => (!f.sido || r.sido === f.sido) && (!f.grade || r.grade === f.grade) && (!f.q || matches(r.name, f.q)))
    .sort((a, b) => GRADES.indexOf(a.grade) - GRADES.indexOf(b.grade) || a.name.localeCompare(b.name, "ko"));
}
const PAGE = 50;
export function changes(f: { agency?: string; sido?: string; field?: number; page?: number } = {}) {
  const w = "from history h join agencies a on a.id=h.agency join items i on i.code=h.code where (?1='' or h.agency=?1) and (?2='' or a.sido=?2) and (?3=0 or i.field=?3)", p = [f.agency ?? "", f.sido ?? "", f.field ?? 0], page = Math.max(1, f.page || 1);
  return { page, pages: Math.max(1, Math.ceil(get<{ n: number }>(`select count(*) n ${w}`, ...p)!.n / PAGE)), rows: all<Change>(`select h.id,h.agency,a.name,h.code,h.old_value,h.new_value,h.law_name,h.law_date,h.reason,h.source,h.at ${w} order by h.id desc limit ${PAGE} offset ?4`, ...p, (page - 1) * PAGE) };
}
export const cases = (f: { agency?: string; field?: number; q?: string } = {}) =>
  all<Case>(`select ${caseCols} from complaints c left join agencies a on a.id=c.agency where c.published=1 and (?1='' or c.agency=?1) and (?2=0 or c.field=?2) and (?3='' or instr(c.title||c.draft||coalesce(c.law,''),?3)>0) order by c.id desc limit 200`, f.agency ?? "", f.field ?? 0, f.q ?? "");
export const publicCase = (id: number) => get<Case>(`select ${caseCols} from complaints c left join agencies a on a.id=c.agency where c.published=1 and c.id=?`, id);
export const lastUpdate = () => D.meta("last_update") as string | undefined;
