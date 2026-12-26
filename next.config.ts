import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  // 공개용 DB 는 코드에서 import 하지 않아 배포 묶음에 직접 넣어 준다. 원본 자료는 어떤 경우에도 넣지 않는다
  outputFileTracingIncludes: { "/*": ["./db-public/regmap.db"] },
  outputFileTracingExcludes: { "/*": ["./data/**/*", "./.env*", "./legacy/**/*"] },
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "same-origin" }] }];
  },
};
export default config;
