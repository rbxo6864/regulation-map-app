// 횟수 제한 (서버 메모리). Next.js 묶음이 나뉘어도 같은 값을 보게 전역에 둔다.
import { PROXIED } from "./mode.js";
type Bucket = { n: number; until: number };
const store = ((globalThis as any).__regmapLimits ??= new Map<string, Bucket>()) as Map<string, Bucket>;
export class LimitError extends Error {}
export function limit(key: string, max: number, ms: number, msg: string) {
  const now = Date.now();
  if (store.size > 5000) for (const [k, b] of store) if (b.until < now) store.delete(k);
  let b = store.get(key);
  if (!b || b.until < now) store.set(key, (b = { n: 0, until: now + ms }));
  if (++b.n > max) throw new LimitError(msg);
}
export const blocked = (key: string, max: number) => { const b = store.get(key); return !!b && b.until > Date.now() && b.n >= max; };
/** 프록시 뒤가 아니면 이용자 주소를 믿을 수 없으므로 모두 한 묶음으로 센다 */
export const clientKey = (h: Headers) => (PROXIED && h.get("x-forwarded-for")?.split(",").at(-1)?.trim()) || "direct";
