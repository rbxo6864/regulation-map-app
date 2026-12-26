const $ = s => document.querySelector(s), esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const api = async (p, o) => { const r = await fetch(p, o), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
const COLOR = { S: "#0b6e6e", A: "#6db9b2", B: "#d5dadb", C: "#eda468", D: "#b5471f" }, badge = g => `<span class="g g${g}">${g}</span>`;
const st = { preset: "all", field: "", codes: [], sido: "", id: null, view: "map" };
const val = (c, v) => /^\d/.test(v) && !/[^\d.]/.test(v) ? Number(v).toLocaleString("ko") + (M.items.find(i => i.code === c)?.unit ?? "") : v === "O" ? "기준 준수" : v === "X" ? "기준 강화" : v;
const day = d => d ? String(d).replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3").slice(0, 10) : "";
let M, geo, rows = [], by = {}, max = 100, seq = 0; const paths = {};

function drawMap() {
  const svg = $("#map"), NS = "http://www.w3.org/2000/svg";
  for (const f of geo.features) {
    const a = M.agencies.find(x => x.name === f.properties.name), polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    let box = [1e9, 1e9, -1e9, -1e9], big = 0, c;
    const d = polys.map(p => p.map(r => "M" + r.map(([x, y]) => { y = 2100000 - y; box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]; return `${Math.round(x)} ${Math.round(y)}`; }).join("L") + "Z").join("")).join("");
    for (const p of polys) { let s = 0, cx = 0, cy = 0; const r = p[0]; for (let i = 0; i < r.length - 1; i++) { const k = r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; s += k; cx += (r[i][0] + r[i + 1][0]) * k; cy += (r[i][1] + r[i + 1][1]) * k; } if (Math.abs(s) > big) { big = Math.abs(s); c = [cx / (3 * s), 2100000 - cy / (3 * s)]; } }
    const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); p.setAttribute("tabindex", "0"); p.dataset.id = a.id; svg.append(p); paths[a.id] = { p, box, c, a };
    p.onclick = () => select(a.id); p.onkeydown = e => { if (e.key === "Enter") select(a.id); };
    p.onmousemove = e => { const r = by[a.id], t = $("#tip"); if (!r) return; t.textContent = `${a.name}  ${r.grade}등급  ${r.rank}위`; t.hidden = false; t.style.left = Math.min(e.clientX + 14, innerWidth - t.offsetWidth - 8) + "px"; t.style.top = e.clientY + 14 + "px"; }; p.onmouseleave = () => { $("#tip").hidden = true; };
  }
  svg.append(Object.assign(document.createElementNS(NS, "g"), { id: "labels" }));
}
function paint() {
  const inS = a => !st.sido || a.sido === st.sido; let b = [1e9, 1e9, -1e9, -1e9];
  for (const { p, box, a } of Object.values(paths)) {
    const r = by[a.id]; p.style.fill = COLOR[r.grade]; p.setAttribute("aria-label", `${a.name} ${r.grade}등급 ${r.rank}위`); p.classList.toggle("dim", !inS(a)); p.classList.toggle("on", a.id === st.id);
    if (inS(a) && !(st.sido && a.sigungu === "울릉군") && !(st.sido === "인천광역시" && /옹진군/.test(a.sigungu))) b = [Math.min(b[0], box[0]), Math.min(b[1], box[1]), Math.max(b[2], box[2]), Math.max(b[3], box[3])];
  }
  const m = (b[2] - b[0]) * .04; $("#map").setAttribute("viewBox", `${b[0] - m} ${b[1] - m} ${b[2] - b[0] + 2 * m} ${b[3] - b[1] + 2 * m}`);
  if (st.id) $("#map").insertBefore(paths[st.id].p, $("#labels"));
  const h = $("#map").getBoundingClientRect(), size = 12.5 * Math.max((b[2] - b[0] + 2 * m) / (h.width || 600), (b[3] - b[1] + 2 * m) / (h.height || 600));
  $("#labels").innerHTML = st.sido ? Object.values(paths).filter(x => x.a.sido === st.sido).map(({ c, a }) => `<text x="${c[0]}" y="${c[1]}" font-size="${size}" stroke-width="${size * .22}">${esc(a.sigungu || a.name)} ${by[a.id].grade}</text>`).join("") : "";
  $("#back").hidden = !st.sido;
}
const label = () => st.codes.length ? `직접 고른 ${st.codes.length}개 항목` : st.field ? M.fields[st.field - 1] : M.presets.find(p => p.id === st.preset).name;
async function load() {
  const my = ++seq, r = await api(`/api/scores?${st.codes.length ? "codes=" + st.codes : st.field ? "field=" + st.field : "preset=" + st.preset}`); if (my !== seq) return;
  rows = r.rows; max = r.max; by = Object.fromEntries(rows.map(x => [x.id, x]));
  document.querySelectorAll("#presets button").forEach(b => { const on = !st.field && !st.codes.length && b.dataset.p === st.preset; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  $("#title").textContent = `${label()} 규제 지도`; paint(); side(); if (st.view === "rank") rank();
}
const filtered = () => rows.filter(r => !st.sido || paths[r.id].a.sido === st.sido).sort((a, b) => a.rank - b.rank);
const line = r => `<tr class="go" data-id="${r.id}"><td class="n">${r.rank}</td><td><button class="link" style="border:0;background:none;padding:0;min-height:0;text-align:left">${esc(paths[r.id].a.name)}</button></td><td>${badge(r.grade)}</td><td class="n">${r.score.toFixed(1)}</td></tr>`;
const table = l => `<div class="wrap"><table><thead><tr><th class="n">순위</th><th>지자체</th><th>등급</th><th class="n">점수</th></tr></thead><tbody>${l.map(line).join("")}</tbody></table></div>`;
function bind(el) { el.querySelectorAll("tr.go").forEach(t => { t.onclick = () => { show("map"); select(t.dataset.id); }; }); }
async function side() {
  const el = $("#side");
  if (!st.id) { const l = filtered(); el.innerHTML = `<h2>${esc(st.sido || "전국")} 상위 지역</h2><p class="note">지도에서 지역을 누르면 항목별 기준과 근거 조례를 볼 수 있습니다.</p>${table(l.slice(0, 10))}${l.length > 15 ? `<h3>규제가 강한 지역</h3>${table(l.slice(-5).reverse())}` : ""}`; return bind(el); }
  const id = st.id; let a; try { a = await api(`/api/agency?id=${id}`); } catch (e) { el.textContent = e.message; return; } if (id !== st.id) return;
  const r = by[id], res = Object.fromEntries(a.items.map(i => [i.code, i]));
  el.innerHTML = `<button id="unsel">목록으로</button><h2 style="margin-top:12px">${esc(a.name)}</h2><div class="hero">${badge(r.grade)}<div><b>${esc(label())} ${r.rank}위</b><br><span class="note">${r.score.toFixed(1)}점 / ${max}점 · 종합 ${a.total.rank}위 ${a.total.grade}등급</span></div></div>
  <div class="fields">${M.fields.map((f, i) => `<div><span>${esc(f)}</span><span>${badge(a.fields[i].grade)} <span class="note">${a.fields[i].rank}위</span></span></div>`).join("")}</div>
  <h3>참고: 기업체감도</h3><p class="note">${a.sentiment ? `${a.sentiment.year}년 조사 ${a.sentiment.score}점${a.sentiment.grade ? ` (${a.sentiment.grade}등급)` : ""}. 규제 점수에는 반영하지 않습니다.` : "아직 등록된 조사 결과가 없습니다."}</p>
  ${a.history.length ? `<h3>최근 변동</h3>${a.history.slice(0, 5).map(h => `<p class="note">${day(h.at)} ${esc(M.items.find(i => i.code === h.code).name)}: ${esc(val(h.code, h.old_value))} → ${esc(val(h.code, h.new_value))} (${esc(h.source)})</p>`).join("")}` : ""}
  ${a.cases.length ? `<h3>이 지역 민원사례</h3>${a.cases.map(caseHtml).join("")}` : ""}
  ${M.fields.map((f, i) => { const its = M.items.filter(x => x.field === i + 1 && (!st.codes.length || st.codes.includes(x.code)) && (!st.field || +st.field === x.field)); return its.length ? `<h3>${esc(f)}</h3>${its.map(x => itemHtml(x, res[x.code])).join("")}` : ""; }).join("")}`;
  $("#unsel").onclick = () => { st.id = null; paint(); side(); }; el.scrollTop = 0;
}
function itemHtml(x, r) {
  const link = r.law_name && `https://www.law.go.kr/자치법규/${encodeURIComponent(r.law_name.replace(/\s/g, ""))}`;
  const how = { ai: "AI가 판정에 쓴 조문입니다.", located: "평가값에 맞춰 조례 원문에서 자동으로 찾은 조문이라 실제 판정 근거와 다를 수 있습니다.", admin: "담당자가 확인한 내용입니다.", law: "조례는 확인했지만 해당 조문을 찾지 못했습니다.", none: "저장된 근거 조례가 없습니다." }[r.evidence];
  return `<details><summary>${badge(r.grade)}<b>${esc(x.name)}</b><span>${esc(val(x.code, r.value))}</span></summary><div class="ev"><p class="note">등급 기준: ${["S", "A", "B", "C", "D"].map((g, i) => x.criteria[i] && `<b>${g}</b> ${esc(x.criteria[i])}`).filter(Boolean).join(" · ")}</p>
  ${r.law_name ? `<p style="margin-top:6px"><a href="${link}" target="_blank" rel="noopener">${esc(r.law_name)}</a> <span class="note">${day(r.law_date)} 공포 · ${esc(r.source)} ${day(r.updated_at)}</span></p>` : ""}<p class="${r.evidence === "ai" || r.evidence === "admin" ? "note" : "warn"}">${how}</p>${r.reason ? `<p class="note">판단: ${esc(r.reason)}</p>` : ""}${r.clause ? `<pre>${esc(r.clause)}</pre>` : ""}</div></details>`;
}
const caseHtml = c => `<details><summary><b>${esc(c.title)}</b><span>${esc(M.fields[c.field - 1] ?? "")}</span></summary><div class="ev">${c.law ? `<p class="note">관련 법령: ${esc(c.law)}</p>` : ""}<pre>${esc(c.body)}</pre></div></details>`;
function rank() { const l = filtered(); $("#v-rank").innerHTML = `<h2>${esc(label())} 순위표 (${esc(st.sido || "전국")} ${l.length}곳)</h2><p class="note">${max}점 만점, 순위와 등급은 전국 228곳 기준</p>${table(l)}`; bind($("#v-rank")); }
async function changes() { const l = await api("/api/changes"); $("#v-changes").innerHTML = `<h2>변동 이력</h2>${l.length ? `<div class="wrap wide"><table><thead><tr><th>날짜</th><th>지자체</th><th>항목</th><th>변동</th><th>근거</th></tr></thead><tbody>${l.map(h => `<tr class="go" data-id="${h.agency}"><td>${day(h.at)}</td><td>${esc(h.name)}</td><td>${esc(M.items.find(i => i.code === h.code).name)}</td><td>${badge(h.old_grade)} ${esc(val(h.code, h.old_value))} → ${badge(h.new_grade)} ${esc(val(h.code, h.new_value))}</td><td>${esc(h.law_name)}<br><span class="note">${esc(h.source)}</span></td></tr>`).join("")}</tbody></table></div>` : `<p class="note">2025년 평가 이후 반영된 변동이 아직 없습니다.</p>`}`; bind($("#v-changes")); }
async function cases() { const l = await api(`/api/cases?field=${st.field || 0}`); $("#v-cases").innerHTML = `<h2>주요 민원사례</h2><p class="note">대한상공회의소가 조사·접수한 사례입니다. 규제 점수에는 반영하지 않습니다.</p>${l.map(caseHtml).join("") || `<p style="margin-top:12px">아직 공개된 사례가 없습니다.</p>`}`; }
function show(v) { st.view = v; document.querySelectorAll("nav button").forEach(b => b.classList.toggle("on", b.dataset.view === v)); for (const k of ["map", "rank", "changes", "cases"]) $(`#v-${k}`).hidden = k !== v; $("#bar").hidden = v === "changes"; if (v === "map") paint(); else ({ rank, changes, cases })[v](); }
function select(id) { st.id = id; const s = paths[id].a.sido; if (st.sido && st.sido !== s) setSido(s); paint(); side(); if (innerWidth <= 900) $("#side").scrollIntoView({ behavior: "smooth" }); }
function setSido(s) { st.sido = s; $("#sido").value = s; }

const log = []; let busy = false;
function say(role, text, sources = []) { log.push({ role, text }); const d = document.createElement("div"); d.className = `m ${role}`; d.textContent = text; const used = sources.map((s, i) => [i + 1, s]).filter(([n]) => text.includes(`[${n}]`)); if (used.length) d.insertAdjacentHTML("beforeend", `<details><summary>근거 ${used.length}건 보기</summary>${used.map(([n, s]) => `<p>[${n}] ${esc(s.agency)} ${esc(s.item)}: ${esc(s.law)}</p>`).join("")}</details>`); $("#log").append(d); d.scrollIntoView({ block: "end" }); return d; }
$("#chatopen").onclick = () => { $("#chat").hidden = false; $("#chatopen").hidden = true; if (!log.length) say("bot", `지역이나 업종을 넣어 물어보세요.${M.ai ? "" : "\n(AI 키가 연결되지 않아 지금은 저장된 자료를 그대로 보여 드립니다)"}`); $("#q").focus(); };
$("#chatclose").onclick = () => { $("#chat").hidden = true; $("#chatopen").hidden = false; };
$("#ask").onsubmit = async e => { e.preventDefault(); const q = $("#q").value.trim(); if (!q || busy) return; busy = true; const history = log.slice(1).slice(-6); $("#q").value = ""; say("user", q); const w = say("bot", "찾아보는 중입니다…"); log.pop(); try { const r = await api("/api/chat", { method: "POST", body: JSON.stringify({ question: q, history }) }); w.remove(); say("bot", r.answer, r.sources); } catch (x) { w.textContent = x.message; } busy = false; };

try {
  [M, geo] = await Promise.all([api("/api/meta"), api("/map.json")]);
  $("#stamp").textContent = M.lastUpdate ? `최근 자동 확인 ${new Date(M.lastUpdate).toLocaleDateString("ko")}` : `2025년 평가 결과 (${M.base} 기준)`;
  $("#presets").innerHTML = M.presets.map(p => `<button data-p="${p.id}" title="${esc(p.desc)}">${esc(p.name)}</button>`).join(""); $("#presets").onclick = e => { const p = e.target.dataset.p; if (!p) return; Object.assign(st, { preset: p, field: "", codes: [] }); $("#field").value = ""; load(); };
  $("#field").insertAdjacentHTML("beforeend", M.fields.map((f, i) => `<option value="${i + 1}">${esc(f)}</option>`).join("")); $("#field").onchange = e => { st.field = e.target.value; st.codes = []; load(); if (st.view === "cases") cases(); };
  $("#sido").insertAdjacentHTML("beforeend", [...new Set(M.agencies.map(a => a.sido))].map(s => `<option>${esc(s)}</option>`).join("")); $("#sido").onchange = e => { st.sido = e.target.value; st.id = null; paint(); side(); if (st.view === "rank") rank(); }; $("#back").onclick = () => { setSido(""); st.id = null; paint(); side(); };
  $("#names").innerHTML = M.agencies.map(a => `<option value="${esc(a.name)}">`).join("");
  $("#find").onchange = e => { const w = e.target.value.trim().split(/\s+/).filter(Boolean); if (!w.length) return; const hit = M.agencies.filter(a => w.every(x => a.name.includes(x) || a.sido.replace(/^(.)..?(.)도$/, "$1$2").includes(x))); const ex = hit.filter(a => a.name === e.target.value || a.sigungu === w.at(-1)); const f = ex.length === 1 ? ex[0] : hit.length === 1 ? hit[0] : null; e.target.setCustomValidity(f ? "" : hit.length ? "여러 곳이 있습니다. 시·도까지 적어 주세요" : "찾을 수 없습니다"); if (f) { show("map"); setSido(f.sido); select(f.id); e.target.value = ""; } else e.target.reportValidity(); }; $("#find").oninput = e => e.target.setCustomValidity("");
  $("#legend").innerHTML = [["S", "상위 5%"], ["A", "5~30%"], ["B", "30~70%"], ["C", "70~95%"], ["D", "하위 5%"]].map(([g, t]) => `<span><i style="background:${COLOR[g]}"></i>${g} ${t}</span>`).join("");
  $("#picklist").innerHTML = M.fields.map((f, i) => `<fieldset><legend>${esc(f)}</legend>${M.items.filter(x => x.field === i + 1).map(x => `<label><input type="checkbox" value="${x.code}"><span>${esc(x.name)}</span></label>`).join("")}</fieldset>`).join("");
  $("#custom").onclick = () => { document.querySelectorAll("#picklist input").forEach(c => { c.checked = st.codes.includes(c.value); }); $("#pick").returnValue = ""; $("#pick").showModal(); }; $("#pick").addEventListener("close", () => { if ($("#pick").returnValue !== "ok") return; st.codes = [...document.querySelectorAll("#picklist input:checked")].map(c => c.value); st.field = ""; $("#field").value = ""; load(); });
  document.querySelector("nav").onclick = e => e.target.dataset.view && show(e.target.dataset.view); addEventListener("resize", () => st.view === "map" && rows.length && paint());
  drawMap(); await load();
} catch (e) { $("#main").textContent = `자료를 불러오지 못했습니다: ${e.message}`; }
