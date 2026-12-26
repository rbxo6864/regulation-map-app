export type SP = Record<string, string | string[] | undefined>;
export const one = (sp: SP, k: string) => { const v = sp[k]; return (Array.isArray(v) ? v.join(",") : v) ?? ""; };
/** 지금 주소의 조건에 patch 를 덮어 새 주소를 만든다. 빈 값은 뺀다 */
export function href(path: string, sp: SP, patch: Record<string, string | number | null | undefined> = {}, keep?: string[]) {
  const q = new URLSearchParams();
  for (const k of keep ?? Object.keys(sp)) if (!(k in patch) && one(sp, k)) q.set(k, one(sp, k));
  for (const [k, v] of Object.entries(patch)) if (v) q.set(k, String(v));
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}
/** 점수 계산 기준을 정하는 조건들 */
export const SCOPE = ["preset", "field", "codes"];
export const day = (d?: string | null) => (d ? d.replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3").slice(0, 10) : "");
