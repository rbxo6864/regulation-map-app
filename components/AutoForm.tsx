"use client";
import { useRouter } from "next/navigation";
import { useRef, type ReactNode } from "react";
/** 조건을 주소에 남기는 GET 폼. 고르면 바로 적용되고, 스크립트가 없어도 일반 폼으로 동작한다 */
export function AutoForm({ action, auto = true, children, label }: { action: string; auto?: boolean; children: ReactNode; label: string }) {
  const router = useRouter(), last = useRef("");
  const go = (f: HTMLFormElement) => {
    const q = new URLSearchParams();
    for (const [k, v] of new FormData(f)) if (typeof v === "string" && v.trim()) q.set(k, q.has(k) ? `${q.get(k)},${v}` : v.trim());
    const url = q.size ? `${action}?${q}` : action;
    (f.closest("[popover]") as HTMLElement | null)?.hidePopover();
    if (url !== last.current || !auto) router.push(url, { scroll: false });
    last.current = url;
  };
  return <form action={action} method="get" role="search" aria-label={label} onSubmit={e => { e.preventDefault(); go(e.currentTarget); }} onChange={auto ? e => { if (e.target instanceof HTMLSelectElement) go(e.currentTarget); } : undefined}>{children}</form>;
}
