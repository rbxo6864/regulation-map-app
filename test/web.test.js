import test from "node:test"; import assert from "node:assert/strict"; import { copyFileSync, mkdtempSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const f = join(mkdtempSync(join(tmpdir(), "regmap-")), "t.db"); copyFileSync(new URL("../data/regmap.db", import.meta.url), f); process.env.DB_FILE = f; process.env.ADMIN_PASSWORD = "test-password-1";
const { get, run } = await import("../server/db.js"), S = await import("../server/score.js"), Q = await import("../server/queries.ts"), A = await import("../server/admin.ts"), N = await import("../server/session.ts");
test("로그인 표식은 위조하거나 시간이 지나면 거절된다", () => {
  const t = N.newToken(); assert.ok(N.validToken(t)); for (const x of [undefined, "", "a.b", t + "x", t.replace(/^\d/, "9"), N.newToken(Date.now() - 9 * 36e5)]) assert.ok(!N.validToken(x), String(x));
});
test("비밀번호가 틀리면 막고 여러 번 틀리면 잠근다", () => {
  assert.equal(N.checkPassword("test-password-1", "a"), null); for (let i = 0; i < 10; i++) assert.ok(N.checkPassword("wrong", "b")); assert.ok(N.checkPassword("test-password-1", "b"), "잠긴 동안은 맞아도 거절");
});
test("공개 조회는 민원 원문과 미공개 사례를 내보내지 않는다", () => {
  const { id, raw } = get("select id,raw from complaints where raw is not null and published=0 limit 1"); assert.equal(Q.publicCase(id), undefined); assert.ok(!Q.cases({}).some(c => c.id === id));
  run("update complaints set published=1,title='제목',draft='다듬은 글',agency='4111000000' where id=?", id);
  for (const o of [Q.publicCase(id), Q.cases({}).find(c => c.id === id), Q.agencyDetail("4111000000", "all")]) { assert.ok(o); assert.ok(!("raw" in o)); assert.ok(!JSON.stringify(o).includes(JSON.stringify(raw).slice(1, 60))); }
});
test("공개할 글에 연락처가 있으면 막는다", () => { for (const d of ["전화 010-1234-5678", "a@b.co.kr 로"]) assert.throws(() => A.saveCase({ id: 1, title: "제목", draft: d, published: true }), A.Invalid); });
test("화면 목록은 계산 결과와 228곳 모두 같고 거르기가 맞다", () => {
  const m = new Map(S.scores("all").map(x => [x.id, x])), rows = Q.agencyRows("all"); assert.equal(rows.length, 228); for (const r of rows) assert.deepEqual([r.rank, r.grade, r.score], [m.get(r.id).rank, m.get(r.id).grade, m.get(r.id).score]);
  assert.equal(Q.agencyRows("all", { sido: "경기도" }).length, 31); assert.ok(Q.agencyRows("all", { q: "수원" }).some(r => r.id === "4111000000")); assert.equal(Q.agencyRows("all", { sort: "worst" })[0].rank, 228);
  for (const c of ["1-1", "9-1"]) assert.equal(Object.values(Q.spread(c).get(c)).reduce((a, b) => a + b), 228);
});
test("직접 수정은 바로 반영되고 사유가 없거나 쓸 수 없는 값이면 막는다", () => {
  const b = { agency: "4111000000", code: "1-1", law_name: "", clause: "" }; assert.throws(() => A.saveResult({ ...b, value: "20", reason: "" }), A.Invalid); assert.throws(() => A.saveResult({ ...b, value: "아무말", reason: "x" }), A.Invalid);
  assert.equal(A.saveResult({ ...b, value: "26", reason: "시험" }), "S"); assert.equal(Q.agencyDetail(b.agency, "all").results.get("1-1").value, "26"); assert.equal(Q.changes({ agency: b.agency }).rows[0].reason, "시험");
});
// 복사본에는 민원 원문이 들어 있어 남기지 않는다
test.after(async () => { (await import("../server/db.js")).db.close(); rmSync(join(f, ".."), { recursive: true, force: true }); });
