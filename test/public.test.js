import test from "node:test"; import assert from "node:assert/strict"; import { DatabaseSync } from "node:sqlite"; import { mkdtempSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { execFileSync } from "node:child_process";
test("공개용 DB 에는 민원 원문·미공개 건·내부 정보가 없다", () => {
  const dir = mkdtempSync(join(tmpdir(), "regmap-")), src = join(dir, "s.db"), out = join(dir, "p.db"), a = new DatabaseSync(src);
  try {
    a.exec(execFileSync(process.execPath, ["-p", "require('fs').readFileSync('server/schema.sql','utf8')"], { encoding: "utf8" }));
    a.exec("insert into complaints(id,raw,draft,title,published) values(1,'비밀원문1','공개글','제목',1),(2,'비밀원문2','미공개글','숨김',0); insert into holds(agency,code,why) values('a','b','내부사유'); insert into llm_usage(purpose) values('내부기록'); insert into meta values('last_error','내부오류'),('last_update','2026'); insert into items(code,prompt) values('1-1','내부프롬프트')"); a.close();
    execFileSync(process.execPath, ["scripts/build_public.js", src, out]); const p = new DatabaseSync(out, { readOnly: true }), t = JSON.stringify(["complaints", "holds", "llm_usage", "meta", "items"].map(n => p.prepare(`select * from ${n}`).all())); p.close();
    for (const x of ["비밀원문", "미공개글", "숨김", "내부"]) assert.ok(!t.includes(x), x); assert.ok(t.includes("공개글") && t.includes("2026"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
