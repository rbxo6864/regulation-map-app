import http from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { timingSafeEqual, createHash } from "node:crypto";
import { extname } from "node:path";
import { all, get, run, tx, meta } from "./db.js";
import { FIELDS, PRESETS, items, itemOf, scores, kindFrom, invalidate } from "./score.js";
import { gradeOf, allowedValues, UNIT } from "./rules.js";
import { chat } from "./chat.js";
import { llmReady } from "./llm.js";
import { lawReady } from "./law.js";
import { update } from "./update.js";

const env = process.env, PORT = Number(env.PORT ?? 4310), HOST = env.HOST ?? "127.0.0.1";
const pub = new URL("../legacy/", import.meta.url);
const FILES = { "/": "index.html", "/admin": "admin.html", "/app.js": "app.js", "/admin.js": "admin.js", "/style.css": "style.css", "/map.json": "map.json" };
const TYPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8" };
class Bad extends Error { constructor(m, s = 400) { super(m); this.status = s; } }
const ip = req => (env.TRUST_PROXY === "1" ? req.headers["x-forwarded-for"]?.split(",").at(-1).trim() : null) || req.socket.remoteAddress;

// 횟수 제한: 키별 고정 시간창
const buckets = new Map();
function limit(key, max, ms, msg) {
  const now = Date.now(); let b = buckets.get(key);
  if (!b || b.until < now) buckets.set(key, (b = { n: 0, until: now + ms }));
  if (++b.n > max) throw new Bad(msg, 429);
}
setInterval(() => { const n = Date.now(); for (const [k, b] of buckets) if (b.until < n) buckets.delete(k); }, 600_000).unref();

async function body(req, max = 200_000) {
  let n = 0; const c = [];
  for await (const x of req) { if ((n += x.length) > max) throw new Bad("보낸 내용이 너무 큽니다", 413); c.push(x); }
  try { return JSON.parse(Buffer.concat(c).toString("utf8") || "{}"); } catch { throw new Bad("형식이 올바르지 않습니다"); }
}
const sha = s => createHash("sha256").update(String(s)).digest();
function admin(req) {
  if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 12) throw new Bad("ADMIN_PASSWORD(12자 이상)를 .env 에 먼저 설정하세요", 503);
  const k = `adm:${ip(req)}`;
  if ((buckets.get(k)?.n ?? 0) >= 10 && buckets.get(k).until > Date.now()) throw new Bad("잠시 뒤 다시 시도하세요", 429);
  let given = ""; try { given = decodeURIComponent(req.headers["x-admin-password"] ?? ""); } catch {}
  if (!timingSafeEqual(sha(given), sha(env.ADMIN_PASSWORD))) { limit(k, 10, 600_000, "잠시 뒤 다시 시도하세요"); throw new Bad("비밀번호가 맞지 않습니다", 401); }
}
const round = x => Math.round(x * 10) / 10;
const caseCols = "id,law_type,law,title,draft body,agency,field";

const routes = {
  "GET /api/meta": () => ({
    agencies: all("select id,name,sido,sigungu from agencies order by name"), fields: FIELDS,
    presets: PRESETS.map(({ id, name, desc }) => ({ id, name, desc })), items: items.map(i => ({ code: i.code, field: i.field, name: i.name, criteria: i.criteria, unit: UNIT[i.code] ?? "" })),
    lastUpdate: meta("last_update") ?? null, base: "2026-06-16", ai: llmReady(), sentimentYear: get("select max(year) y from sentiment").y, cases: get("select count(*) n from complaints where published=1").n,
  }),
  "GET /api/scores": (q) => ({ rows: scores(kindFrom(q)).map(r => ({ ...r, score: round(r.score) })), max: kindFrom(q) === "all" ? 87.5 : 100 }),
  "GET /api/agency": (q) => {
    const a = get("select * from agencies where id=?", q.get("id") ?? ""); if (!a) throw new Bad("지자체를 찾을 수 없습니다", 404);
    const pick = k => { const r = scores(k).find(x => x.id === a.id); return { rank: r.rank, grade: r.grade, score: round(r.score) }; };
    return { ...a, total: pick("all"), fields: FIELDS.map((_, i) => pick(`field:${i + 1}`)),
      items: all("select code,value,law_name,clause,reason,evidence,law_date,source,updated_at from results where agency=?", a.id).map(r => ({ ...r, grade: gradeOf(r.code, r.value) })),
      history: all("select code,old_value,new_value,law_name,law_date,source,at from history where agency=? order by id desc limit 20", a.id),
      cases: all(`select ${caseCols} from complaints where published=1 and agency=? order by id desc limit 20`, a.id), sentiment: get("select year,score,grade from sentiment where agency=?", a.id) ?? null };
  },
  "GET /api/changes": () => all("select h.agency,a.name,h.code,h.old_value,h.new_value,h.law_name,h.law_date,h.source,h.at from history h join agencies a on a.id=h.agency order by h.id desc limit 50").map(h => ({ ...h, old_grade: gradeOf(h.code, h.old_value), new_grade: gradeOf(h.code, h.new_value) })),
  "GET /api/cases": q => all(`select ${caseCols} from complaints where published=1 and (?1=0 or field=?1) order by id desc limit 100`, Number(q.get("field")) || 0),
  "POST /api/chat": async (_, req) => {
    const b = await body(req, 20_000), t = typeof b.question === "string" ? b.question.trim() : "";
    if (!t || t.length > 500) throw new Bad("질문은 1~500자로 적어 주세요");
    limit(`chat:${ip(req)}`, 10, 60_000, "질문이 너무 잦습니다. 1분 뒤 다시 물어봐 주세요");
    limit(`chatday:${ip(req)}`, Number(env.CHAT_PER_IP_DAILY ?? 50), 864e5, "오늘 질문 한도를 다 쓰셨습니다");
    limit("chatall", Number(env.CHAT_DAILY_CAP ?? 1000), 864e5, "오늘 챗봇 이용량이 모두 찼습니다. 지도와 표는 계속 쓸 수 있습니다");
    const h = (Array.isArray(b.history) ? b.history : []).slice(-6).filter(x => ["user", "bot"].includes(x?.role) && typeof x.text === "string").map(x => ({ role: x.role, text: x.text.slice(0, 1500) }));
    return chat(t, h);
  },
  "GET /api/admin/home": () => ({
    lawReady: lawReady(), llmReady: llmReady(), lastUpdate: meta("last_update"), lastError: meta("last_error"), since: meta("law_since"),
    pending: get("select count(*) n from pending").n, holds: all("select h.*,a.name from holds h join agencies a on a.id=h.agency where done=0 order by id desc limit 200").map(h => ({ ...h, item: itemOf[h.code].name })),
    usage: all("select substr(at,1,7) month,purpose,count(*) n,sum(input+cache_read+cache_write) input,sum(output) output,round(sum(cost),4) cost from llm_usage group by 1,2 order by 1 desc"),
    items: items.map(i => ({ code: i.code, field: i.field_name, name: i.name, criteria: i.criteria, allowed: allowedValues(i.code) })),
    counts: get("select count(*) total,sum(published) published,sum(reviewed_at is null) waiting from complaints"),
    diffs: all("select a.name,r.code,r.value,r.published_grade from results r join agencies a on a.id=r.agency where r.source='2025년 평가'").map(r => ({ ...r, grade: gradeOf(r.code, r.value) })).filter(r => r.grade !== r.published_grade),
  }),
  "GET /api/admin/cases": q => all("select * from complaints where (?1='all' or (?1='waiting' and reviewed_at is null) or (?1='published' and published=1)) and (?2='' or raw like '%'||?2||'%' or law like '%'||?2||'%') order by agency is null,law_type<>'자치법규',id limit 50", q.get("state") ?? "waiting", q.get("q") ?? ""),
  "POST /api/admin/case": async (_, req) => {
    const b = await body(req);
    if (b.published && (!b.title?.trim() || !b.draft?.trim())) throw new Bad("공개하려면 제목과 내용이 필요합니다");
    if (b.published && /01\d[-.\s]?\d{3,4}[-.\s]?\d{4}|[\w.]+@[\w-]+\.\w+/.test(b.title + b.draft + (b.law ?? ""))) throw new Bad("연락처나 이메일이 남아 있어 공개하지 않았습니다");
    if (b.agency && !get("select 1 x from agencies where id=?", b.agency)) throw new Bad("지자체가 올바르지 않습니다");
    const r = run("update complaints set title=?,draft=?,law=?,agency=?,field=?,published=?,reviewed_at=datetime('now','localtime') where id=?", b.title ?? "", b.draft ?? "", b.law ?? "", b.agency || null, Number(b.field) || null, b.published ? 1 : 0, Number(b.id));
    if (!r.changes) throw new Bad("사례를 찾을 수 없습니다", 404); return { ok: true };
  },
  "POST /api/admin/result": async (_, req) => {
    const b = await body(req), old = get("select * from results where agency=? and code=?", String(b.agency), String(b.code)); if (!old) throw new Bad("항목을 찾을 수 없습니다", 404);
    const v = String(b.value ?? "").trim(), g = gradeOf(b.code, v); if (!g) throw new Bad("기준표로 등급을 정할 수 없는 값입니다");
    if (!b.reason?.trim()) throw new Bad("수정 사유를 적어 주세요");
    tx(() => {
      run("update results set value=?,law_name=?,clause=?,reason=?,evidence='admin',source='직접 수정',updated_at=datetime('now','localtime') where agency=? and code=?", v, b.law_name?.trim() || old.law_name, b.clause?.trim() || old.clause, b.reason.trim(), old.agency, old.code);
      run("insert into history(agency,code,old_value,new_value,law_name,reason,source) values(?,?,?,?,?,?,'직접 수정')", old.agency, old.code, old.value, v, b.law_name?.trim() || old.law_name, b.reason.trim());
      if (b.hold) run("update holds set done=1 where id=? and agency=? and code=?", Number(b.hold), old.agency, old.code);
    });
    invalidate(); return { ok: true, grade: g };
  },
  "POST /api/admin/hold": async (_, req) => { run("update holds set done=1 where id=?", Number((await body(req)).id)); return { ok: true }; },
  "POST /api/admin/sentiment": async (_, req) => {
    const { csv, year } = await body(req, 500_000), names = new Map(all("select id,name from agencies").map(a => [a.name.replace(/\s/g, ""), a.id])), bad = [], ok = [];
    if (!(year >= 2014 && year <= 2100)) throw new Bad("조사 연도를 적어 주세요");
    for (const l of String(csv ?? "").replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim())) {
      const [n, s, g] = l.split(/[,\t]/).map(x => x.trim()); if (n === "지자체명") continue;
      const id = names.get(n.replace(/\s/g, "")); if (!id || !s || !Number.isFinite(Number(s)) || (g && !/^[SABCD]$/.test(g))) bad.push(l.slice(0, 60)); else ok.push([id, Number(s), g || null]);
    }
    if (bad.length || !ok.length) throw new Bad(`저장하지 않았습니다. 확인할 줄: ${bad.slice(0, 5).join(" | ") || "자료 없음"}`);
    tx(() => { run("delete from sentiment"); for (const [i, s, g] of ok) run("insert or replace into sentiment values(?,?,?,?)", i, Number(year), s, g); });
    return { ok: true, n: ok.length };
  },
  "POST /api/admin/update": () => { if (!lawReady() || !llmReady()) throw new Bad(".env 에 LAW_OC 와 ANTHROPIC_API_KEY 를 먼저 넣으세요"); update().catch(e => console.error("갱신 실패:", e.message)); return { ok: true }; },
};

export const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try {
    if (req.method === "GET" && FILES[u.pathname]) {
      const f = new URL(FILES[u.pathname], pub); if (!existsSync(f)) throw new Bad("없음", 404);
      res.writeHead(200, { "Content-Type": TYPE[extname(FILES[u.pathname])], "Cache-Control": "no-cache" }); return res.end(readFileSync(f));
    }
    const h = routes[`${req.method} ${u.pathname}`]; if (!h) throw new Bad("없는 주소입니다", 404);
    if (u.pathname.startsWith("/api/admin/")) admin(req);
    const out = await h(u.searchParams, req);
    res.writeHead(200, { "Content-Type": TYPE[".json"], "Cache-Control": "no-store" }); res.end(JSON.stringify(out));
  } catch (e) {
    if (!e.status || !(e instanceof Bad)) console.error(req.method, u.pathname, e.message);
    if (!res.headersSent) res.writeHead(e instanceof Bad ? e.status : 500, { "Content-Type": TYPE[".json"] });
    res.end(JSON.stringify({ error: e instanceof Bad ? e.message : "일시적인 오류입니다. 잠시 뒤 다시 시도해 주세요" }));
  }
});
server.listen(PORT, HOST, () => console.log(`규제지도 http://${HOST}:${PORT}  (관리 /admin)`));

// 매일 한 번 자동 갱신 (기본 05시, 한국 시각)
let ranOn = "";
setInterval(() => {
  const k = new Date(Date.now() + 9 * 36e5).toISOString(), day = k.slice(0, 10);
  if (Number(k.slice(11, 13)) !== Number(env.UPDATE_HOUR ?? 5) || ranOn === day || !lawReady() || !llmReady()) return;
  ranOn = day; update().catch(e => console.error("갱신 실패:", e.message));
}, 60_000).unref();
