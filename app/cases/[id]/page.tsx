import { notFound } from "next/navigation";
import { CaseWorkspace } from "@/components/CaseWorkspace";
import { publicCase } from "@/server/queries";
import type { SP } from "@/lib/params";
type P = { params: Promise<{ id: string }>; searchParams: Promise<SP> };
export async function generateMetadata({ params }: P) { return { title: publicCase(Number((await params).id) || 0)?.title ?? "민원사례" }; }
export default async function Page({ params, searchParams }: P) { const id = Number((await params).id) || 0; if (!publicCase(id)) notFound(); return <CaseWorkspace sp={await searchParams} id={id} />; }
