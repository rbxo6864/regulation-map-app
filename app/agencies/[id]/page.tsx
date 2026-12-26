import { notFound } from "next/navigation";
import { AgencyWorkspace } from "@/components/AgencyWorkspace";
import { agency } from "@/server/queries";
import type { SP } from "@/lib/params";
type P = { params: Promise<{ id: string }>; searchParams: Promise<SP> };
export async function generateMetadata({ params }: P) { return { title: agency((await params).id)?.name ?? "지자체" }; }
export default async function Page({ params, searchParams }: P) { const { id } = await params; if (!agency(id)) notFound(); return <AgencyWorkspace sp={await searchParams} id={id} />; }
