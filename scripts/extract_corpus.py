"""받은 원문(1.4GB)에서 평가와 관련 있을 수 있는 조례·규칙만 뽑아 data/private/corpus.db 로 둔다 (한 번만).
사용: python scripts/extract_corpus.py "<경제활동친화성(AI규제지도) 폴더>" """
import csv, os, re, sqlite3, sys
csv.field_size_limit(10**9)
X = os.path.join(sys.argv[1], "1. 개발 후속조치", "데이터", "data_regulation_map_data")
rows = lambda f: csv.reader(open(os.path.join(X, f), encoding="utf-8-sig", newline=""))
kw = sorted({k for r in rows("tbItem.csv") if r[13] != "true" for k in r[8].split(",") if k} | {"채권", "대부", "점용", "납세", "세", "하도급", "관내", "상점가", "전통시장", "태양광", "자율주행", "녹색", "발전", "공유재산", "건축", "기업", "중소", "생산품", "제품", "에너지"})
want = re.compile("|".join(kw)); ag = {r[3] for r in rows("tbLocalAgency.csv")}
con = sqlite3.connect("data/private/corpus.db")
con.executescript("pragma journal_mode=off;pragma synchronous=off;create table law(id text primary key,mst text,name text,date text,agency text);create table part(law text,head text,body text)")
need = set()
for r in rows("tbLocalLaw.csv"):
    if r[6] in ag and r[7] in ("조례", "규칙") and want.search(r[2]): need.add(r[0]); con.execute("insert into law values(?,?,?,?,?)", (r[0], r[1], r[2], r[3][:10], r[6]))
def art(r): return f"제{int(r[1][:4])}조" + (f"의{int(r[1][4:])}" if r[1][4:] != "00" else "") + (f"({r[3]})" if r[3] else "")
con.executemany("insert into part values(?,?,?)", ((r[0], art(r), r[4]) for r in rows("tbLocalArticle.csv") if r[0] in need))
con.executemany("insert into part values(?,?,?)", ((r[0], f"[{r[4]} {int(r[2])}] {r[5]}", r[6]) for r in rows("tbLocalAppdx.csv") if r[0] in need))
con.execute("create index p on part(law)"); con.commit(); print("조례·규칙", len(need), "조문·별표", con.execute("select count(*) from part").fetchone()[0])
