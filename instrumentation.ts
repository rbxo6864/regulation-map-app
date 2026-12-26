/** 서버가 켜져 있는 동안 매일 한 번 조례 변동을 확인한다 (기본 05시, 한국 시각) */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  if (process.env.VERCEL || process.env.PUBLIC_ONLY === "1") return; // 보기 전용
  if (process.env.UPDATE_HOUR === "off") return;
  const { update } = await import("./server/update.js"), { lawReady } = await import("./server/law.js"), { llmReady } = await import("./server/llm.js");
  let ranOn = "";
  setInterval(() => {
    const now = new Date(Date.now() + 9 * 36e5).toISOString(), day = now.slice(0, 10);
    if (Number(now.slice(11, 13)) !== Number(process.env.UPDATE_HOUR || 5) || ranOn === day || !lawReady() || !llmReady()) return;
    ranOn = day;
    update().catch((e: Error) => console.error("갱신 실패:", e.message));
  }, 60_000).unref();
}
