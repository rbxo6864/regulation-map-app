import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { READ_ONLY } from "@/server/mode.js";
import { COOKIE, validToken } from "@/server/session";
/** 관리 페이지와 관리 동작이 시작할 때마다 부른다 */
export async function requireAdmin() { onlyFull(); if (!validToken((await cookies()).get(COOKIE)?.value)) redirect("/admin/login"); }
/** 보기 전용 공개판에서는 관리 기능이 아예 없는 것으로 답한다 */
export function onlyFull() { if (READ_ONLY) notFound(); }
