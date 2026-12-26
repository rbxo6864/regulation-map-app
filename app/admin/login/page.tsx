import { ActionForm } from "@/components/ActionForm";
import { login } from "../actions";
import { onlyFull } from "../auth";
export const metadata = { title: "관리 로그인", robots: { index: false } };
export default function Page() { onlyFull(); return <div className="stack" style={{ maxInlineSize: "24rem", marginInline: "auto" }}><h1>관리 로그인</h1><div className="surface"><ActionForm action={login}><label className="label">비밀번호<input type="password" name="password" autoComplete="current-password" required /></label><button className="btn" data-primary>들어가기</button></ActionForm></div></div>; }
