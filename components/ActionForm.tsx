"use client";
import { startTransition, useActionState, useEffect, useId, useRef, type ReactNode } from "react";
import s from "./ui.module.css";
export type State = { ok?: boolean; msg?: string };
type Confirm = { on: string; title: string; body: string; yes: string };
/** 저장 폼. 실패해도 적은 내용이 남고, 결과를 화면 낭독기에도 알린다. confirm.on 값의 버튼은 먼저 확인을 받는다 */
export function ActionForm({ action, children, confirm, className = "stack" }: { action: (p: State, f: FormData) => Promise<State>; children: ReactNode; confirm?: Confirm; className?: string }) {
  const [state, run, pending] = useActionState(action, {}), dlg = useRef<HTMLDialogElement>(null), data = useRef<FormData>(null), msg = useRef<HTMLParagraphElement>(null), id = useId();
  const send = (f: FormData) => startTransition(() => run(f));
  useEffect(() => { if (state.msg) msg.current?.scrollIntoView({ block: "nearest" }); }, [state]);
  return (
    <>
      <form className={className} aria-busy={pending} onSubmit={e => {
        e.preventDefault();
        const by = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null, f = new FormData(e.currentTarget, by);
        if (confirm && (by?.value ?? "") === confirm.on) { data.current = f; dlg.current?.showModal(); } else send(f);
      }}>
        <fieldset disabled={pending} className={className}>{children}</fieldset>
        <p ref={msg} role="status" className={state.ok === false ? "warn" : undefined}>{pending ? "처리하는 중입니다…" : state.msg}</p>
      </form>
      {confirm && <dialog ref={dlg} className={s.dialog} aria-labelledby={id} {...({ closedby: "any" } as any)} onClick={e => {
        // closedby 를 모르는 브라우저에서도 바깥을 누르면 닫히게 한다
        const r = e.currentTarget.getBoundingClientRect(); if (e.target === e.currentTarget && e.clientX && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) e.currentTarget.close();
      }}>
        <div className="stack"><h2 id={id}>{confirm.title}</h2><p>{confirm.body}</p><div className="row" style={{ justifyContent: "end" }}>
          <button type="button" className="btn" autoFocus onClick={() => dlg.current?.close()}>취소</button>
          <button type="button" className="btn" data-primary onClick={() => { dlg.current?.close(); if (data.current) send(data.current); }}>{confirm.yes}</button></div></div>
      </dialog>}
    </>
  );
}
