import Anthropic from "@anthropic-ai/sdk";
import { run } from "./db.js";
import { READ_ONLY } from "./mode.js";
export const MODEL = "claude-opus-5-6";
export const llmReady = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE);
// 달러 / 100만 토큰 (2026-12 공시가: 입력, 출력, 캐시 읽기, 캐시 쓰기)
const PRICE = { input: 4, output: 20, read: 0.2, write: 5 };
let client;
export async function ask({ purpose, system, content, messages, schema, maxTokens = 16000 }) {
  client ??= new Anthropic({ timeout: 120_000 });
  const res = await client.beta.messages.create({
    model: MODEL, max_tokens: maxTokens,
    betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: messages ?? [{ role: "user", content }],
    output_config: { effort: "low", ...(schema && { format: { type: "json_schema", schema } }) },
  });
  const u = res.usage;
  const [i, o, r, w] = [u.input_tokens, u.output_tokens, u.cache_read_input_tokens ?? 0, u.cache_creation_input_tokens ?? 0];
  if (READ_ONLY) console.log("AI 사용", purpose, i, o, r, w);
  else run("insert into llm_usage(purpose,model,input,output,cache_read,cache_write,cost) values(?,?,?,?,?,?,?)", purpose, res.model, i, o, r, w,
    (i * PRICE.input + o * PRICE.output + r * PRICE.read + w * PRICE.write) / 1e6);
  if (res.stop_reason !== "end_turn") throw Object.assign(new Error(`AI 응답을 쓸 수 없습니다 (${res.stop_reason})`), { hold: true });
  const text = res.content.filter(b => b.type === "text").map(b => b.text).join("");
  if (!schema) return text;
  try { return JSON.parse(text); } catch { throw Object.assign(new Error("AI 응답 형식이 올바르지 않습니다"), { hold: true }); }
}
