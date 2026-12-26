// 법제처 국가법령정보 Open API (자치법규 목록·본문)
const BASE = "https://www.law.go.kr/DRF";
export const lawReady = () => !!process.env.LAW_OC;
async function call(path, params) {
  const q = new URLSearchParams({ OC: process.env.LAW_OC, target: "ordin", ...params });
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`${BASE}/${path}?${q}`, { signal: AbortSignal.timeout(30_000) });
      const t = await r.text();
      if (r.ok && t.trim() && !/^\s*<(!doctype|html)/i.test(t)) return t;
      last = `HTTP ${r.status}, 자료 아님`;
    } catch (e) { last = e.name; }
    await new Promise(s => setTimeout(s, 1000 * (i + 1)));
  }
  // 주소에는 인증키가 들어 있으므로 오류 문구에 넣지 않는다
  throw new Error(`법제처 조회 실패: ${path} (${last})`);
}
const decode = s => s.replace(/^<!\[CDATA\[|\]\]>$/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&amp;/g, "&").trim();
export function parseList(xml) {
  if (!/<totalCnt>/.test(xml)) throw new Error("법제처 목록 형식이 다릅니다 (인증키·IP 등록을 확인하세요)");
  const tag = (s, t) => decode(s.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))?.[1] ?? "");
  return {
    total: Number(tag(xml, "totalCnt")),
    rows: [...xml.matchAll(/<law[^>]*>([\s\S]*?)<\/law>/g)].map(([, s]) => ({
      id: tag(s, "자치법규ID"), mst: tag(s, "자치법규일련번호"), name: tag(s, "자치법규명"), agency: tag(s, "지자체기관명"),
      date: tag(s, "공포일자").replace(/\D/g, ""), eff: tag(s, "시행일자").replace(/\D/g, ""), kind: tag(s, "제개정구분명"),
    })),
  };
}
export const listPage = async (page, kind) => parseList(await call("lawSearch.do", { type: "XML", query: "*", sort: "ddes", display: "100", page: String(page), knd: kind }));
const arr = x => (x == null ? [] : Array.isArray(x) ? x : [x]);
const str = x => arr(x).flat(9).filter(v => typeof v === "string").join("\n");
export function parseBody(json) {
  const s = JSON.parse(json).LawService;
  if (!s) throw new Error("법제처 본문 형식이 다릅니다");
  const parts = arr(s.조문?.조).map(a => ({ head: (str(a.조내용).match(/^\s*제\d+조(의\d+)?(\([^)]*\))?/)?.[0] ?? str(a.조제목)).trim(), body: str(a.조내용) }));
  for (const b of arr(s.별표?.별표단위 ?? s.별표)) if (str(b.별표내용)) parts.push({ head: `[별표 ${Number(str(b.별표번호)) || ""}] ${str(b.별표제목)}`, body: str(b.별표내용) });
  if (!parts.some(p => p.body)) throw Object.assign(new Error("조문이 비어 있습니다"), { hold: true });
  return parts;
}
export const getBody = async mst => parseBody(await call("lawService.do", { type: "JSON", MST: mst }));
