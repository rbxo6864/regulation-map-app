import { CaseWorkspace } from "@/components/CaseWorkspace";
import type { SP } from "@/lib/params";
export const metadata = { title: "민원사례" };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) { return <CaseWorkspace sp={await searchParams} />; }
