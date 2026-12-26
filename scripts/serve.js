// .env 의 HOST·PORT 를 반영해 Next.js 를 띄운다. 기본은 이 컴퓨터에서만 열린다.
// node 옵션(--env-file)으로 읽으면 next dev 가 그 옵션을 자식에게 넘기다 멈추므로 여기서 읽는다.
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
const mode = process.argv[2] === "dev" ? "dev" : "start";
process.argv = [process.argv[0], "next", mode, "-H", process.env.HOST || "127.0.0.1", "-p", process.env.PORT || "4310"];
const { createRequire } = await import("node:module");
createRequire(import.meta.url)("next/dist/bin/next");
