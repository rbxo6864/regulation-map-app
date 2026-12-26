"use client";
export default function ErrorPage({ reset }: { reset: () => void }) { return <div className="stack" role="alert"><h1>화면을 불러오지 못했습니다</h1><p>잠시 뒤 다시 시도해 주세요. 계속되면 서버 상태를 확인해야 합니다.</p><p><button className="btn" onClick={reset}>다시 시도</button></p></div>; }
