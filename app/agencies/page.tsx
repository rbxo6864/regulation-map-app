import { AgencyWorkspace } from "@/components/AgencyWorkspace";
import type { SP } from "@/lib/params";
export const metadata = { title: "지자체" };
export default async function Page({ searchParams }: { searchParams: Promise<SP> }) { return <AgencyWorkspace sp={await searchParams} />; }
