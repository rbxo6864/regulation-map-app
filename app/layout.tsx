import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { ChatPanel } from "@/components/ChatPanel";
import { READ_ONLY } from "@/server/mode.js";
import { llmReady } from "@/server/llm.js";
import s from "@/components/scaffold.module.css";
import "./globals.css";
// 자료가 매일 바뀌고 보안 nonce 가 요청마다 달라 모든 페이지를 요청 때 그린다
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "전국 규제지도", template: "%s | 전국 규제지도" }, description: "지자체 228곳의 규제 수준을 57개 평가항목으로 비교합니다." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#1b2122" }] };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko"><body>
      <a className={s.skip} href="#main">본문 바로가기</a>
      <div className={s.shell}>
        <header className={s.head}><Link className={s.brand} href="/">전국 규제지도</Link><ChatPanel ai={llmReady()} /></header>
        <Nav />
        <main id="main" className={s.main} tabIndex={-1}>{children}</main>
        <footer className={`${s.foot} muted`}><span>참고자료이며 실제 인허가는 해당 지자체에 확인하세요. 자료: 법제처 국가법령정보, 대한상공회의소</span>{!READ_ONLY && <Link className="link" style={{ minInlineSize: "var(--target-size)" }} href="/admin">관리</Link>}</footer>
      </div>
    </body></html>
  );
}
