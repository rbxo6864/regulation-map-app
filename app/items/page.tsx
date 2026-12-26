import { ItemWorkspace } from "@/components/ItemWorkspace";
import type { SP } from "@/lib/params";
export const metadata = { title: "평가항목" };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) { return <ItemWorkspace sp={await searchParams} />; }
