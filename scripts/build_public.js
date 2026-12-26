// 공개용 DB 를 만든다: node scripts/build_public.js
// 원본에서 지우는 대신, 공개해도 되는 열만 골라 새 파일에 담는다. 민원 원문은 읽지도 않는다.
import { DatabaseSync } from "node:sqlite"; import { mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
const SRC = process.argv[2] ?? "data/regmap.db", OUT = process.argv[3] ?? "db-public/regmap.db";
const COPY = {
  agencies: ["id,name,sido,sigungu"],
  items: ["code,field,field_name,name,weight,criteria,text_kw,law_kw,excl_kw,ord"],
  results: ["agency,code,value,law_name,clause,reason,evidence,law_date,source,updated_at"],
  history: ["id,agency,code,old_value,new_value,law_name,law_date,reason,source,at"],
  complaints: ["id,law_type,law,draft,agency,field,title,published", "where published=1"],
  sentiment: ["agency,year,score,grade"],
  meta: ["k,v", "where k in ('last_update','law_since')"],
};
mkdirSync("db-public", { recursive: true }); rmSync(OUT, { force: true });
const src = new DatabaseSync(SRC, { readOnly: true }), out = new DatabaseSync(OUT);
out.exec(readFileSync("server/schema.sql", "utf8")); out.exec("begin");
for (const [t, [cols, where = ""]] of Object.entries(COPY)) {
  const put = out.prepare(`insert into ${t}(${cols}) values(${cols.replace(/\w+/g, "?")})`); let n = 0;
  for (const r of src.prepare(`select ${cols} from ${t} ${where}`).iterate()) { put.run(...Object.values(r)); n++; }
  console.log(t, n);
}
out.exec("commit"); out.exec("vacuum"); out.close(); src.close();
console.log(`${OUT} ${(statSync(OUT).size / 1e6).toFixed(1)}MB`);
