"use client";
import { useLayoutEffect } from "react";
const pos = new Map<string, number>();
/** 상세로 이동해도 옆 목록의 스크롤 위치를 지킨다. 처음 열 때는 고른 줄이 보이게 한다 */
export function KeepScroll({ target }: { target: string }) {
  useLayoutEffect(() => {
    const el = document.getElementById(target); if (!el) return;
    const kept = pos.get(target), row = el.querySelector<HTMLElement>("[aria-current]");
    if (kept !== undefined) el.scrollTop = kept;
    else if (row && el.scrollHeight > el.clientHeight) el.scrollTop = row.offsetTop - el.clientHeight / 2;
    const save = () => pos.set(target, el.scrollTop);
    el.addEventListener("scroll", save, { passive: true });
    return () => el.removeEventListener("scroll", save);
  }, [target]);
  return null;
}
