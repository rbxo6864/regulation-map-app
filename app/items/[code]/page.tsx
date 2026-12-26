import { notFound } from "next/navigation";
import { ItemWorkspace } from "@/components/ItemWorkspace";
import { item } from "@/server/queries";
import type { SP } from "@/lib/params";
type P = { params: Promise<{ code: string }>; searchParams: Promise<SP> };
export async function generateMetadata({ params }: P) { return { title: item((await params).code)?.name ?? "평가항목" }; }
export default async function Page({ params, searchParams }: P) { const { code } = await params; if (!item(code)) notFound(); return <ItemWorkspace sp={await searchParams} code={code} />; }
