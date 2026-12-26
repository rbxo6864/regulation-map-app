"use server";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { State } from "@/components/ActionForm";
import { closeHold, Invalid, saveCase, saveResult, saveSentiment } from "@/server/admin";
import { checkPassword, COOKIE, HOURS, newToken } from "@/server/session";
import { clientKey } from "@/server/limits";
import { lawReady } from "@/server/law.js";
import { llmReady } from "@/server/llm.js";
import { update } from "@/server/update.js";
import { onlyFull, requireAdmin } from "./auth";
const str = (f: FormData, k: string) => { const v = f.get(k); return typeof v === "string" ? v : ""; };
async function guarded(fn: () => string): Promise<State> {
  await requireAdmin();
  try { const msg = fn(); revalidatePath("/", "layout"); return { ok: true, msg }; }
  catch (e) { if (e instanceof Invalid) return { ok: false, msg: e.message }; console.error("관리:", (e as Error).message); return { ok: false, msg: "저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요" }; }
}
export async function login(_: State, f: FormData): Promise<State> {
  onlyFull();
  const err = checkPassword(str(f, "password"), clientKey(await headers()));
  if (err) return { ok: false, msg: err };
  (await cookies()).set(COOKIE, newToken(), { httpOnly: true, sameSite: "strict", secure: process.env.TRUST_PROXY === "1", path: "/", maxAge: HOURS * 3600 });
  redirect("/admin");
}
export async function logout() { (await cookies()).delete(COOKIE); redirect("/admin/login"); }
export async function editResult(_: State, f: FormData) { return guarded(() => `저장했습니다. 새 등급은 ${saveResult({ agency: str(f, "agency"), code: str(f, "code"), value: str(f, "value"), law_name: str(f, "law_name"), clause: str(f, "clause"), reason: str(f, "reason"), hold: Number(str(f, "hold")) || undefined })}이고 바로 공개되었습니다`); }
export async function keepOld(_: State, f: FormData) { return guarded(() => { closeHold(Number(str(f, "id"))); return "이전 값을 유지했습니다"; }); }
export async function editCase(_: State, f: FormData) { return guarded(() => { const published = str(f, "published") === "1"; saveCase({ id: Number(str(f, "id")), title: str(f, "title"), draft: str(f, "draft"), law: str(f, "law"), agency: str(f, "agency"), field: Number(str(f, "field")), published }); return published ? "공개했습니다" : "비공개로 저장했습니다"; }); }
export async function importSentiment(_: State, f: FormData) { return guarded(() => `${saveSentiment(str(f, "csv"), Number(str(f, "year")))}곳을 저장했습니다`); }
export async function runUpdate(): Promise<State> {
  await requireAdmin();
  if (!lawReady() || !llmReady()) return { ok: false, msg: ".env 에 LAW_OC 와 ANTHROPIC_API_KEY 를 먼저 넣으세요" };
  update().catch((e: Error) => console.error("갱신 실패:", e.message));
  return { ok: true, msg: "갱신을 시작했습니다. 몇 분 뒤 이 화면을 새로 고쳐 결과를 확인하세요" };
}
