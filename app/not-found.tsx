import Link from "next/link";
export const metadata = { title: "찾을 수 없음" };
export default function NotFound() { return <div className="stack"><h1>찾을 수 없는 화면입니다</h1><p>주소가 바뀌었거나 없는 자료입니다.</p><p><Link className="btn" href="/">지도로 가기</Link></p></div>; }
