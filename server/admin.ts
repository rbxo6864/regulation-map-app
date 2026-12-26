// 관리 화면의 조회와 저장. 부르는 쪽(app/admin/actions.ts, 관리 페이지)이 먼저 로그인을 확인한다.
import * as D from "./db.js";
import { invalidate, itemOf } from "./score.js";
import { gradeOf, allowedValues } from "./rules.js";
import { lawReady } from "./law.js";
import { llmReady } from "./llm.js";
import { items } from "./queries.ts";
const all = <T>(sql: string, ...a: any[]) => D.all(sql, ...a) as unknown as T[];
const get = <T>(sql: string, ...a: any[]) => D.get(sql, ...a) as unknown as T | undefined;
export class Invalid extends Error {}
export type Hold = { id: number; agency: string; name: string; code: string; law_name: string; value: string | null; clause: string | null; why: string; at: string };
export type AdminCase = { id: number; law_type: string; law: string | null; raw: string; draft: string | null; agency: string | null; field: number | null; title: string | null; published: number; reviewed_at: string | null };

export const hold = (id: number) => get<Hold>("select h.*,a.name from holds h join agencies a on a.id=h.agency where h.id=? and done=0", id);
export function overview() {
  const diffs = all<{ name: string; agency: string; code: string; value: string; published_grade: string }>("select a.name,r.agency,r.code,r.value,r.published_grade from results r join agencies a on a.id=r.agency where r.source='2025년 평가'").map(r => ({ ...r, grade: gradeOf(r.code, r.value) as string })).filter(r => r.grade !== r.published_grade);
  return { lawReady: lawReady(), llmReady: llmReady(), lastUpdate: D.meta("last_update") as string | undefined, lastError: D.meta("last_error") as string | undefined,
    pending: get<{ n: number }>("select count(*) n from pending")!.n, holds: all<Hold>("select h.*,a.name from holds h join agencies a on a.id=h.agency where done=0 order by h.id desc limit 200"),
    usage: all<{ month: string; purpose: string; n: number; input: number; output: number; cost: number }>("select substr(at,1,7) month,purpose,count(*) n,sum(input+cache_read+cache_write) input,sum(output) output,sum(cost) cost from llm_usage group by 1,2 order by 1 desc"),
    cases: get<{ total: number; published: number; waiting: number }>("select count(*) total,coalesce(sum(published),0) published,coalesce(sum(reviewed_at is null),0) waiting from complaints")!, diffs };
}
export const allowed = (code: string) => { const a = allowedValues(code) as { words: string[]; numeric: boolean }; return [...a.words, ...(a.numeric ? ["숫자"] : [])]; };

export function saveResult(b: { agency: string; code: string; value: string; law_name?: string; clause?: string; reason: string; hold?: number }) {
  const old = get<any>("select * from results where agency=? and code=?", b.agency, b.code);
  if (!old || !(itemOf as any)[b.code]) throw new Invalid("지자체와 항목을 먼저 고르세요");
  const v = b.value.trim(), g = gradeOf(b.code, v) as string | null, law = b.law_name?.trim() || old.law_name;
  if (!g) throw new Invalid("기준표로 등급을 정할 수 없는 값입니다. 쓸 수 있는 값을 확인하세요");
  if (!b.reason.trim()) throw new Invalid("수정 사유를 적어 주세요");
  D.tx(() => {
    D.run("update results set value=?,law_name=?,clause=?,reason=?,evidence='admin',source='직접 수정',updated_at=datetime('now','localtime') where agency=? and code=?", v, law, b.clause?.trim() || old.clause, b.reason.trim(), b.agency, b.code);
    D.run("insert into history(agency,code,old_value,new_value,law_name,reason,source) values(?,?,?,?,?,?,'직접 수정')", b.agency, b.code, old.value, v, law, b.reason.trim());
    if (b.hold) D.run("update holds set done=1 where id=? and agency=? and code=?", b.hold, b.agency, b.code);
  });
  invalidate();
  return g;
}
export const closeHold = (id: number) => { D.run("update holds set done=1 where id=?", id); };

const PAGE = 50;
export function adminCases(state: string, q: string, page: number) {
  const w = "from complaints where (?1='all' or (?1='waiting' and reviewed_at is null) or (?1='published' and published=1)) and (?2='' or instr(raw||coalesce(law,'')||coalesce(title,''),?2)>0)", n = get<{ n: number }>(`select count(*) n ${w}`, state, q)!.n, pg = Math.max(1, page || 1);
  return { n, page: pg, pages: Math.max(1, Math.ceil(n / PAGE)), rows: all<AdminCase>(`select * ${w} order by agency is null,law_type<>'자치법규',id limit ${PAGE} offset ?3`, state, q, (pg - 1) * PAGE) };
}
export const adminCase = (id: number) => get<AdminCase>("select * from complaints where id=?", id);
export function saveCase(b: { id: number; title: string; draft: string; law: string; agency: string; field: number; published: boolean }) {
  if (b.published && (!b.title.trim() || !b.draft.trim())) throw new Invalid("공개하려면 제목과 내용이 필요합니다");
  if (b.published && /01\d[-.\s]?\d{3,4}[-.\s]?\d{4}|[\w.]+@[\w-]+\.\w+/.test(`${b.title} ${b.draft} ${b.law}`)) throw new Invalid("연락처나 이메일이 남아 있어 공개하지 않았습니다");
  if (b.agency && !get("select 1 x from agencies where id=?", b.agency)) throw new Invalid("지자체가 올바르지 않습니다");
  const r = D.run("update complaints set title=?,draft=?,law=?,agency=?,field=?,published=?,reviewed_at=datetime('now','localtime') where id=?", b.title.trim(), b.draft.trim(), b.law.trim(), b.agency || null, b.field >= 1 && b.field <= 9 ? b.field : null, b.published ? 1 : 0, b.id);
  if (!r.changes) throw new Invalid("사례를 찾을 수 없습니다");
}
export const sentimentInfo = () => get<{ n: number; year: number | null }>("select count(*) n,max(year) year from sentiment")!;
export function saveSentiment(csv: string, year: number) {
  if (!(year >= 2014 && year <= 2100)) throw new Invalid("조사 연도를 적어 주세요");
  const names = new Map(all<{ id: string; name: string }>("select id,name from agencies").map(a => [a.name.replace(/\s/g, ""), a.id])), bad: string[] = [], ok: [string, number, string | null][] = [];
  for (const l of csv.replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim())) {
    const [n, s, g] = l.split(/[,\t]/).map(x => x.trim()); if (n === "지자체명") continue;
    const id = names.get(n.replace(/\s/g, ""));
    if (!id || !s || !Number.isFinite(Number(s)) || (g && !/^[SABCD]$/.test(g))) bad.push(l.slice(0, 60)); else ok.push([id, Number(s), g || null]);
  }
  if (bad.length || !ok.length) throw new Invalid(`저장하지 않았습니다. 확인할 줄: ${bad.slice(0, 5).join(" | ") || "자료 없음"}`);
  D.tx(() => { D.run("delete from sentiment"); for (const [i, s, g] of ok) D.run("insert or replace into sentiment values(?,?,?,?)", i, year, s, g); });
  return ok.length;
}
export { items };
