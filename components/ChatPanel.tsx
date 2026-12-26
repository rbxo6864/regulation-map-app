"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import s from "./ChatPanel.module.css";
type Src = { agency: string; item: string; law: string };
type Msg = { role: "user" | "bot"; text: string; sources?: Src[]; note?: boolean };
export function ChatPanel({ ai }: { ai: boolean }) {
  const [log, setLog] = useState<Msg[]>([]), [busy, setBusy] = useState(false), [open, setOpen] = useState(false), path = usePathname();
  const panel = useRef<HTMLElement>(null), input = useRef<HTMLInputElement>(null), btn = useRef<HTMLButtonElement>(null), end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [log, busy]);
  const close = () => { panel.current?.hidePopover(); btn.current?.focus(); };
  if (path.startsWith("/admin")) return null;
  const send = async (q: string) => {
    if (!q || busy) return;
    const history = log.filter(m => !m.note).slice(-6).map(({ role, text }) => ({ role, text }));
    setBusy(true); setLog(l => [...l, { role: "user", text: q }]);
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q, history }) }), j = await r.json();
      setLog(l => [...l, r.ok ? { role: "bot", text: j.answer, sources: j.sources } : { role: "bot", text: j.error, note: true }]);
    } catch { setLog(l => [...l, { role: "bot", text: "연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.", note: true }]); }
    setBusy(false);
  };
  return (
    <>
      <button ref={btn} className="btn" popoverTarget="chat" aria-expanded={open}>물어보기</button>
      <section ref={panel} id="chat" popover="manual" role="dialog" aria-label="규제 물어보기" className={s.panel} onToggle={e => setOpen(e.newState === "open")} onKeyDown={e => { if (e.key === "Escape") { e.stopPropagation(); close(); } }}>
        <div className="row" style={{ justifyContent: "space-between" }}><h2>규제 물어보기</h2><button className="btn" onClick={close}>닫기</button></div>
        <div className={s.log} role="log" aria-label="대화" tabIndex={0}>
          <p className={s.msg}>지역이나 업종을 넣어 물어보세요. 예: 태양광 하기 좋은 곳은 어디야?{!ai && "\n지금은 AI 가 연결되지 않아 저장된 자료를 그대로 보여 드립니다."}</p>
          {log.map((m, i) => { const used = (m.sources ?? []).map((x, n) => [n + 1, x] as const).filter(([n]) => m.text.includes(`[${n}]`)); return <div key={i} className={s.msg} data-me={m.role === "user" || undefined}>{m.text}{used.length > 0 && <details><summary>근거 {used.length}건</summary><ul>{used.map(([n, x]) => <li key={n}>[{n}] {x.agency} {x.item}: {x.law}</li>)}</ul></details>}</div>; })}
          {busy && <p className={s.msg}>찾아보는 중입니다…</p>}<div ref={end} />
        </div>
        <form className="stack tight" onSubmit={e => { e.preventDefault(); const q = input.current!.value.trim(); if (!busy && q) { input.current!.value = ""; send(q); } }}>
          <div className={s.ask}><input ref={input} aria-label="질문" maxLength={500} autoComplete="off" enterKeyHint="send" /><button className="btn" data-primary aria-disabled={busy}>보내기</button></div>
          <p className="muted">저장된 평가자료와 조례를 바탕으로 한 안내이며 법률 자문이 아닙니다. 개인정보는 적지 마세요.</p>
        </form>
      </section>
    </>
  );
}
