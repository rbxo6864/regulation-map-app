import { chat } from "@/server/chat.js";
import { PROXIED } from "@/server/mode.js";
import { clientKey, limit, LimitError } from "@/server/limits";
const fail = (error: string, status: number) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(req: Request) {
  // 다른 사이트의 화면이 이용자 브라우저로 AI 사용료를 쓰지 못하게 한다
  const site = req.headers.get("sec-fetch-site");
  if ((site && site !== "same-origin") || !req.headers.get("content-type")?.startsWith("application/json")) return fail("허용하지 않는 요청입니다", 403);
  const text = await req.text(); if (text.length > 20_000) return fail("보낸 내용이 너무 큽니다", 413);
  let b: any; try { b = JSON.parse(text); } catch { return fail("형식이 올바르지 않습니다", 400); }
  const q = typeof b?.question === "string" ? b.question.trim() : ""; if (!q || q.length > 500) return fail("질문은 1~500자로 적어 주세요", 400);
  try {
    const who = clientKey(req.headers), proxied = PROXIED;
    limit(`chat:${who}`, proxied ? 10 : 60, 60_000, "질문이 너무 잦습니다. 1분 뒤 다시 물어봐 주세요");
    if (proxied) limit(`chatday:${who}`, Number(process.env.CHAT_PER_IP_DAILY || 50), 864e5, "오늘 질문 한도를 다 쓰셨습니다");
    limit("chatall", Number(process.env.CHAT_DAILY_CAP || 1000), 864e5, "오늘 챗봇 이용량이 모두 찼습니다. 지도와 표는 계속 쓸 수 있습니다");
    const history = (Array.isArray(b.history) ? b.history : []).slice(-6).filter((x: any) => ["user", "bot"].includes(x?.role) && typeof x.text === "string").map((x: any) => ({ role: x.role, text: x.text.slice(0, 1500) }));
    const r: any = await chat(q, history as any);
    return Response.json({ ...r, sources: r.sources.map((s: any) => ({ agency: s.agency, item: s.item, law: s.law })) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof LimitError) return fail(e.message, 429);
    console.error("챗봇:", (e as Error).message); return fail("답변을 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요", 500);
  }
}
