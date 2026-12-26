import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { READ_ONLY } from "./mode.js";
// 보기 전용에서는 DB_FILE 도 무시한다. 설정 실수로 원본이 공개되지 않게 하기 위해서다
const file = (!READ_ONLY && process.env.DB_FILE) || join(/* turbopackIgnore: true */ process.cwd(), READ_ONLY ? "db-public" : "data", "regmap.db");
if (!existsSync(file)) throw new Error(`${file} 이 없습니다. ${READ_ONLY ? "node scripts/build_public.js 로 공개용 DB 를 만드세요" : "README 의 '자료' 절을 보세요"}.`);
export const db = new DatabaseSync(file, { readOnly: READ_ONLY });
if (!READ_ONLY) db.exec("pragma busy_timeout=5000; pragma journal_mode=wal;");
const cache = new Map();
const st = sql => cache.get(sql) ?? cache.set(sql, db.prepare(sql)).get(sql);
export const all = (sql, ...a) => st(sql).all(...a);
export const get = (sql, ...a) => st(sql).get(...a);
export const run = (sql, ...a) => st(sql).run(...a);
export function tx(fn) {
  db.exec("begin immediate");
  try { const r = fn(); db.exec("commit"); return r; } catch (e) { db.exec("rollback"); throw e; }
}
export const meta = k => get("select v from meta where k=?", k)?.v;
export const setMeta = (k, v) => run("insert into meta values(?,?) on conflict(k) do update set v=excluded.v", k, String(v));
