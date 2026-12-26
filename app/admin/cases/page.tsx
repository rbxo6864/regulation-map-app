import { AdminCases } from "@/components/AdminCases";
import { requireAdmin } from "../auth";
import type { SP } from "@/lib/params";
export const metadata = { title: "민원 검수", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) { await requireAdmin(); return <AdminCases sp={await searchParams} />; }
