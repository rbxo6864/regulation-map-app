// AI 사용료 추산: 실제로 보낼 글의 길이를 재서 계산한다 (Claude 를 부르지 않는다). 사용: node scripts/cost.js
import { DatabaseSync } from "node:sqlite"; import { copyFileSync, mkdtempSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const f = join(mkdtempSync(join(tmpdir(), "regmap-")), "c.db"); copyFileSync("data/regmap.db", f); process.env.DB_FILE = f; process.env.ANTHROPIC_API_KEY = "none";
const [TOK, WON] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 1450)]; // 한글 1자당 토큰, 원/달러 (둘 다 가정)
let size = []; globalThis.fetch = async (_, o) => { const b = JSON.parse(o.body); size.push(b.system[0].text.length + b.messages[0].content.length); return new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", stop_reason: "end_turn", content: [{ type: "text", text: '{"value":"규정없음","quote":"","article":"","reason":""}' }], usage: { input_tokens: 0, output_tokens: 0 } }), { headers: { "content-type": "application/json" } }); };
const { chat } = await import("../server/chat.js"), { applyLaw } = await import("../server/update.js"), { all, get } = await import("../server/db.js");
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
for (const q of ["수원시 규제 어때?", "수원시 경사도 기준 알려줘", "태양광 하기 좋은 곳 어디야?", "포천시 태양광 이격거리", "용인시와 화성시 공장 규제 비교", "부산에서 음식점 하기 좋은 곳", "청주시 부담금 분할납부 되나요", "상주시 소상공인 지원 어때"]) await chat(q);
const chatIn = avg(size) * TOK, chatOut = 700, won = (i, o) => (i * 4 + o * 20) / 1e6 * WON, perChat = won(chatIn, chatOut);
console.log(`챗봇 1회: 글자 평균 ${Math.round(avg(size))} (최소 ${Math.min(...size)}, 최대 ${Math.max(...size)}), ${perChat.toFixed(0)}원 (출력 ${chatOut}토큰 가정)`);
for (const u of [100, 1000, 5000, 10000]) console.log(`  월 이용자 ${u}명 × 3회: ${Math.round(perChat * 3 * u).toLocaleString()}원`);
size = []; const cor = new DatabaseSync("data/private/corpus.db", { readOnly: true }), perLaw = [];
for (const l of all("select distinct law_id id,law_name name,law_date date from results where law_id is not null").filter((_, i) => i % 60 === 0)) { const parts = cor.prepare("select head,body from part where law=?").all(l.id); if (!parts.length) continue; const n = size.length; await applyLaw({ id: l.id, mst: "c" + l.id, name: l.name, date: l.date, agency: "" }, { body: async () => parts }).catch(() => {}); perLaw.push(size.slice(n).reduce((a, b) => a + b * TOK, 0) * 4 / 1e6 * WON + (size.length - n) * 400 * 20 / 1e6 * WON); }
const last = get("select max(replace(law_date,'-','')) d from results").d, yr = String(Number(last) - 10000), n = get("select count(distinct law_id) n from results where replace(law_date,'-','')>?", yr).n;
console.log(`조례 갱신: 표본 ${perLaw.length}건, 조례 1건 평균 ${avg(perLaw).toFixed(0)}원, 호출당 글자 평균 ${Math.round(avg(size))}, 최대 ${Math.max(...size)}`);
console.log(`최근 1년(${yr}~${last}) 안에 바뀐 연결 조례 ${n}건 → 월 ${Math.round(n / 12)}건, 월 ${Math.round(n / 12 * avg(perLaw)).toLocaleString()}원 (한 해에 두 번 이상 바뀐 조례는 한 번만 셈)`);
(await import("../server/db.js")).db.close(); rmSync(join(f, ".."), { recursive: true, force: true });
