import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { blocked, limit } from "./limits.ts";
// 서명 열쇠는 서버를 켤 때마다 새로 만든다. 서버를 다시 켜면 관리자는 다시 로그인한다.
const secret: Buffer = ((globalThis as any).__regmapSecret ??= randomBytes(32));
export const COOKIE = "regmap_admin", HOURS = 8;
const sign = (s: string) => createHmac("sha256", secret).update(s).digest("base64url");
const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
export const newToken = (now = Date.now()) => { const exp = String(now + HOURS * 36e5); return `${exp}.${sign(exp)}`; };
export function validToken(t: string | undefined, now = Date.now()) {
  const [exp, sig] = (t ?? "").split(".");
  return !!exp && !!sig && same(sig, sign(exp)) && Number(exp) > now;
}
/** 맞으면 null, 아니면 안내 문구 */
export function checkPassword(given: string, who: string): string | null {
  const pw = process.env.ADMIN_PASSWORD ?? "", key = `adm:${who}`;
  if (pw.length < 12) return ".env 에 ADMIN_PASSWORD(12자 이상)를 먼저 설정하세요";
  if (blocked(key, 10)) return "여러 번 틀려 잠시 막았습니다. 10분 뒤 다시 시도하세요";
  if (same(given, pw)) return null;
  limit(key, 10, 600_000, "");
  return "비밀번호가 맞지 않습니다";
}
