import test from "node:test"; import assert from "node:assert/strict"; import { copyFileSync, mkdtempSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
// 실제 DB 를 건드리지 않게 복사본에서 돌린다
const f = join(mkdtempSync(join(tmpdir(), "regmap-")), "t.db"); copyFileSync(new URL("../data/regmap.db", import.meta.url), f); process.env.DB_FILE = f;
const { all, get, run } = await import("../server/db.js"); const { gradeOf, RULES } = await import("../server/rules.js"); const S = await import("../server/score.js"); const U = await import("../server/update.js"); const L = await import("../server/law.js"); const C = await import("../server/chat.js");

test("모든 저장값이 기준표로 채점된다", () => { const bad = all("select code,value from results").filter(r => !gradeOf(r.code, r.value)); assert.deepEqual(bad, []); assert.equal(Object.keys(RULES).length, 57); });
test("기준표 경계값", () => { for (const [c, v, g] of [["1-1", 26, "S"], ["1-1", 17.5, "C"], ["1-1", 13, "D"], ["1-2", 20, "A"], ["1-11", 10, "C"], ["4-2", 50, "S"], ["9-1", 500, "D"], ["9-1", 100, "B"], ["1-6", 10000, "D"], ["7-5", "규정있음", "C"], ["1-1", "모름", null]]) assert.equal(gradeOf(c, v), g, `${c} ${v}`); });
test("발표 등급을 넣으면 발표본 점수·순위·등급이 그대로 나온다", async () => {
  const { POINT } = await import("../server/rules.js"); const w = Object.fromEntries(S.items.map(i => [i.code, i])); const fc = S.FIELDS.map((_, i) => S.items.filter(x => x.field === i + 1));
  const max = c => Math.max(...[...Object.values(RULES[c].map ?? {}), ...(RULES[c].bands ?? []).map(b => b[0]), RULES[c].none].map(g => POINT[g]));
  const by = new Map(); for (const r of all("select agency,code,published_grade g from results")) by.set(r.agency, { ...by.get(r.agency), [r.code]: POINT[r.g] });
  const l = S.rankAll([...by].map(([id, p]) => ({ id, score: fc.reduce((t, its, i) => t + its.reduce((a, x) => a + p[x.code] * x.weight, 0) / its.reduce((a, x) => a + max(x.code) * x.weight, 0) * S.FIELD_WEIGHT[i], 0) })));
  for (const x of l) { const a = get("select * from agencies where id=?", x.id); assert.ok(Math.abs(a.pub_score - x.score) < 1e-6, `${a.name} ${a.pub_score} ${x.score}`); assert.equal(x.rank, a.pub_rank); assert.equal(x.grade, a.pub_grade); }
});
test("업종 맞춤은 있는 항목만 쓰고 228곳을 모두 매긴다", () => { for (const p of S.PRESETS) { const r = S.scores(S.kindFrom(new URLSearchParams({ preset: p.id }))); assert.equal(r.length, 228); assert.ok(r.every(x => x.score >= 0 && x.score <= 100)); } });
test("개편된 이름을 평가 단위로 잇는다", () => { assert.equal(U.agencyOf("전남광주통합특별시 영암군").name, "전라남도 영암군"); assert.equal(U.agencyOf("전남광주통합특별시 광산구").name, "광주광역시 광산구"); assert.equal(U.agencyOf("인천광역시 제물포구"), null); });
test("법제처 목록·본문 파싱", () => {
  const x = L.parseList("<OrdinSearch><totalCnt>1</totalCnt><law id='1'><자치법규일련번호>9</자치법규일련번호><자치법규명><![CDATA[가 조례]]></자치법규명><자치법규ID>7</자치법규ID><지자체기관명>경기도 수원시</지자체기관명><공포일자>20261224</공포일자><시행일자>20270101</시행일자></law></OrdinSearch>");
  assert.deepEqual([x.rows[0].id, x.rows[0].name, x.rows[0].eff], ["7", "가 조례", "20270101"]); assert.throws(() => L.parseList("<Response>인증 실패</Response>"));
  assert.equal(L.parseBody(JSON.stringify({ LawService: { 조문: { 조: { 조문번호: "000100", 조제목: "목적", 조내용: "제1조(목적) 가" } } } }))[0].head, "제1조(목적)");
});
const target = get("select r.*,a.name from results r join agencies a on a.id=r.agency where r.code='1-1' and r.value='17' and r.law_id is not null and (select count(*) from results x where x.law_id=r.law_id and x.code='1-1')=1");
const parts = [{ head: "제20조(개발행위허가의 기준)", body: "제20조(개발행위허가의 기준) 1. 평균경사도가 25도 미만인 토지" }];
const row = { id: target.law_id, mst: "T1", name: target.law_name, agency: target.name, date: "20261224", eff: "20261224" };
const reply = (value, quote) => async ({ content }) => /항목: 공장설립 > 경사도/.test(content) ? { value, quote, article: "제20조", reason: "시험" } : { value: "규정없음", quote: "", article: "", reason: "" };
const now = () => get("select value,law_date,source from results where agency=? and code='1-1'", target.agency);
test("원문에 없는 근거면 이전 값을 지키고 확인 대기로 보낸다", async () => { await U.applyLaw({ ...row, mst: "T0" }, { body: async () => parts, asker: reply("30", "평균경사도가 30도 미만인 토지") }); assert.equal(now().value, "17"); assert.ok(get("select 1 x from holds where mst='T0' and code='1-1'")); });
test("조례가 바뀌면 값·등급·순위·이력이 바로 바뀐다", async () => {
  const before = S.scores("field:1").find(x => x.id === target.agency).score; await U.applyLaw(row, { body: async () => parts, asker: reply("25", "평균경사도가 25도 미만인 토지") });
  assert.deepEqual({ ...now() }, { value: "25", law_date: "20261224", source: "자동 갱신" }); S.invalidate(); assert.ok(S.scores("field:1").find(x => x.id === target.agency).score > before);
  assert.equal(get("select old_value o from history where agency=? order by id desc", target.agency).o, "17");
});
test("챗봇 자료 찾기", () => {
  assert.deepEqual(C.understand("남양주시 규제 어때?").ag.map(a => a.name), ["경기도 남양주시"]); assert.ok(C.gather("중구 규제 알려줘").ambiguous.length > 3); assert.equal(C.understand("부산 중구").ag[0].name, "부산광역시 중구");
  assert.match(C.gather("태양광 하기 좋은 곳 어디야?").facts[0], /태양광/); assert.ok(C.gather("수원시 경사도 기준").facts.some(x => x.includes("경사도")));
});

test("전체 갱신: 목록 → 본문 → AI → 공개, 시행 전 조례는 기다리고 고장 난 조례는 보류", async () => {
  Object.assign(process.env, { LAW_OC: "test", ANTHROPIC_API_KEY: "test" });
  const t2 = all("select r.agency,r.law_id,r.law_name,a.name from results r join agencies a on a.id=r.agency where r.code='1-1' and r.law_id is not null and r.agency<>? limit 3", target.agency);
  const xml = (r, mst, eff) => `<law id="1"><자치법규일련번호>${mst}</자치법규일련번호><자치법규명>${r.law_name}</자치법규명><자치법규ID>${r.law_id}</자치법규ID><지자체기관명>${r.name}</지자체기관명><공포일자>20261220</공포일자><시행일자>${eff}</시행일자></law>`;
  const sent = [], real = globalThis.fetch;
  globalThis.fetch = async (u, o) => {
    u = String(u.url ?? u);
    if (u.includes("lawSearch")) return new Response(`<r><totalCnt>3</totalCnt>${/page=1&/.test(u) && u.includes("30001") ? xml(t2[0], "9001", "20261221") + xml(t2[1], "9002", "20991231") + xml(t2[2], "9003", "20261221") : ""}</r>`);
    if (u.includes("lawService")) return new Response(JSON.stringify({ LawService: u.includes("MST=9003") ? { 조문: { 조: [] } } : { 조문: { 조: [{ 조제목: "기준", 조내용: "제20조(개발행위허가의 기준) 평균경사도가 25도 미만인 토지" }] } } }));
    const b = JSON.parse(o.body); sent.push(b);
    const x = /공장설립 > 경사도/.test(b.messages[0].content) ? { value: "25", quote: "평균경사도가 25도 미만인 토지", article: "제20조", reason: "시험" } : { value: "규정없음", quote: "", article: "", reason: "" };
    return new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: b.model, stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(x) }], usage: { input_tokens: 1000, output_tokens: 100 } }), { headers: { "content-type": "application/json" } });
  };
  try {
    const r = await U.update(() => {}); assert.equal(r.n, 2);
    const v = i => get("select value from results where agency=? and code='1-1'", t2[i].agency).value;
    assert.equal(v(0), "25"); assert.ok(get("select 1 x from pending where mst='9002'"), "시행 전"); assert.ok(get("select 1 x from holds where mst='9003'"), "본문 없음");
    assert.ok(sent.every(b => b.model === "claude-opus-5-6" && b.output_config.format.type === "json_schema")); assert.ok(get("select sum(cost) c from llm_usage").c > 0);
    const n = sent.length; await U.update(() => {}); assert.equal(sent.length, n, "두 번째 실행은 같은 조례를 다시 묻지 않는다");
  } finally { globalThis.fetch = real; }
});
// 복사본에는 민원 원문이 들어 있어 남기지 않는다
test.after(async () => { (await import("../server/db.js")).db.close(); rmSync(join(f, ".."), { recursive: true, force: true }); });
