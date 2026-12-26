// 보기 전용 공개판. Vercel 에서는 저절로 켜지고, 다른 곳에서는 PUBLIC_ONLY=1 로 켠다.
// 민원 원문이 없는 db-public/regmap.db 만 읽고, 관리 화면·저장·자동 갱신을 끈다.
export const READ_ONLY = !!process.env.VERCEL || process.env.PUBLIC_ONLY === "1";
/** 앞단 프록시가 넣어 준 이용자 주소를 믿어도 되는지 */
export const PROXIED = !!process.env.VERCEL || process.env.TRUST_PROXY === "1";
