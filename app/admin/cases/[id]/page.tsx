import { notFound } from "next/navigation";
import { AdminCases } from "@/components/AdminCases";
import { adminCase } from "@/server/admin";
import { requireAdmin } from "../../auth";
import type { SP } from "@/lib/params";
export const metadata = { title: "민원 검수", robots: { index: false } };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) { await requireAdmin(); const id = Number((await params).id) || 0; if (!adminCase(id)) notFound(); return <AdminCases sp={await searchParams} id={id} />; }
