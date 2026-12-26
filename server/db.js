import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { join } from "node:path";
const file = process.env.DB_FILE || join(/* turbopackIgnore: true */ process.cwd(), "data", "regmap.db");
if (!existsSync(file)) throw new Error(`${file} 이 없습니다. README 의 '처음 한 번' 절차로 자료를 먼저 옮기세요.`);
export const db = new DatabaseSync(file);
db.exec("pragma busy_timeout=5000; pragma journal_mode=wal;");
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
