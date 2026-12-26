import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, validToken } from "@/server/session";
/** 관리 페이지와 관리 동작이 시작할 때마다 부른다 */
export async function requireAdmin() { if (!validToken((await cookies()).get(COOKIE)?.value)) redirect("/admin/login"); }
