"""기존 자료 → data/regmap.db (처음 한 번). 원본 파일은 읽기만 한다.
사용: python scripts/import_data.py "<경제활동친화성(AI규제지도) 폴더>" "<노션 건의과제.csv>"
"""
import csv, json, os, re, sqlite3, sys, zipfile, collections
import xml.etree.ElementTree as ET
import openpyxl
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import clauses
csv.field_size_limit(10**9)
SRC, MINWON = sys.argv[1], sys.argv[2]
X = os.path.join(SRC, "1. 개발 후속조치", "데이터", "data_regulation_map_data")
DB = "data/regmap.db"
if os.path.exists(DB): sys.exit(f"{DB} 가 이미 있습니다. 수정 이력을 덮어쓰지 않도록 멈춥니다.")
rows = lambda f: csv.reader(open(os.path.join(X, f), encoding="utf-8-sig", newline=""))
squash = lambda s: re.sub(r"[\s·ㆍ・,「」]", "", s or "")

# 1) 평가기준표 (pptx 표의 마지막 6칸 = S A B C D 비고)
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
crit = []
with zipfile.ZipFile(os.path.join(SRC, "경제활동친화성 평가지표.pptx")) as z:
    for i in range(1, 5):
        for tr in ET.fromstring(z.read(f"ppt/slides/slide{i}.xml")).iter(A + "tr"):
            c = [" ".join("".join(t.text or "" for t in tc.iter(A + "t")).split()) for tc in tr.findall(A + "tc")]
            if any(c[-6:-1]) and c[-6] != "S" and c[-1] != "비고(설정근거 등)": crit.append(c[-6:])
assert len(crit) == 57, len(crit)

# 2) 항목·프롬프트
prompts = {(r[1], r[2]): r[4].strip() for r in rows("tbPrompt.csv")}
items = [r for r in rows("tbItem.csv") if r[13] != "true"]
assert len(items) == 57
codes = [f"{r[0]}-{r[1]}" for r in items]

# 3) 2025년 평가 결과 (2026-06-16 업데이트본)
wb = openpyxl.load_workbook(os.path.join(SRC, "260616_경제활동친화성 분석결과_업데이트.xlsx"), read_only=True, data_only=True)
def sheet(n):
    d = list(wb[n].iter_rows(values_only=True)); h = next(i for i, x in enumerate(d) if x[1] == "지자체명")
    return {x[1]: x[2:59] for x in d[h + 1:] if x[0] and x[1]}
data, grade = sheet("DATA_2025"), sheet("등급_2025")
weights = [c for c in list(wb["기준"].iter_rows(max_row=3, values_only=True))[2] if c is not None][1:58]
fin = [(x[39], x[40], x[41], x[2]) for x in wb["점수계산_가중치"].iter_rows(min_row=2, max_row=229, values_only=True)]
raw_order = {n: None for n in data}
short = lambda n: re.sub(r"(특별자치시|특별자치도|특별시|광역시|도)$", "", n)

agency = {r[3]: r[0] for r in rows("tbLocalAgency.csv")}
name_of = {v: k for k, v in agency.items()}
assert set(data) <= set(agency)

# 4) 근거: 조례명은 가장 최근 판정에서, 조문은 AI 판정 본문이 있으면 그것을, 없으면 조례 원문에서 찾는다
def canon(v):
    s = squash(str(v)); m = re.search(r"\d+(\.\d+)?", s.replace(",", ""))
    return s, (float(m.group()) if m else None)
def same(a, b):
    (s, n), (t, m) = canon(a), canon(b)
    return s == t if n is None or m is None else n == m
ev = collections.defaultdict(list)
for r in rows("tbResult.csv"):
    if r[6].strip() and r[6].strip() != "None": ev[(r[1], f"{r[2]}-{r[3]}")].append(r)
laws = collections.defaultdict(list)
for r in rows("tbLocalLaw.csv"): laws[squash(r[2])].append((r[0], r[1], r[2], r[3][:10], r[6]))
def find_law(txt, n):
    c = laws.get(squash(re.split(r"\[?별표|\[?별지", txt)[0]).strip("[]"), [])
    return next((x for x in c if x[4] == n), None) or next((x for x in c if x[4] == n.split(" ")[0]), None) or (c[0] if len(c) == 1 else None)
link = {}
for n in data:
    for i, v in enumerate(data[n]):
        cand = ev[(agency[n], codes[i])][::-1]
        ai = next((r for r in cand if len(r[7]) > 15 and (same(r[9], v) or same(r[5], v))), None)
        link[n, i] = (find_law((cand[0] if cand else ["", "", "", "", "", "", ""])[6], n) or (ai and find_law(ai[6], n)), ai)
cor = sqlite3.connect("file:data/private/corpus.db?mode=ro", uri=True)
own = collections.defaultdict(list)
for r in cor.execute("select id,mst,name,date,agency from law"): own[r[4]].append(r[:4] + (r[4],))
memo = {}
def text(i):
    if i not in memo: memo[i] = cor.execute("select head,body from part where law=?", (i,)).fetchall()
    return memo[i]
kw = [[k for k in (clauses.LAW_KW.get(codes[i]) or r[8]).split(",") if k] for i, r in enumerate(items)]
ex = [[k for k in r[9].split(",") if k] for r in items]
def search(n, i, v):
    """연결된 조례가 없으면 그 지자체(없으면 상위 시·도)의 이름이 맞는 조례 가운데 조문이 맞는 것을 찾는다"""
    for who in dict.fromkeys([n, n.split(" ")[0]]):
        hits = [(h, l) for l in own[who] if any(k in l[2] for k in kw[i]) and not any(k in l[2] for k in ex[i]) and (h := clauses.pick(codes[i], v, text(l[0])))]
        if hits: return min(hits, key=lambda x: (not x[0][2], len(x[1][2])))
    return None

con = sqlite3.connect(DB)
con.executescript(open("server/schema.sql", encoding="utf-8").read())
for i, r in enumerate(items):
    con.execute("insert into items values(?,?,?,?,?,?,?,?,?,?,?)", (codes[i], int(r[0]), r[3].replace(" / ", "/"), " ".join(r[4].split()), weights[i], json.dumps(crit[i], ensure_ascii=False), r[7], ",".join(kw[i]), r[9], prompts[(r[0], r[1])], i))
pub = {}
for score, rank, g, nm in fin: pub.setdefault(nm.strip(), (score, rank, g))
stat = collections.Counter()
for n in data:
    sido, _, sg = n.partition(" ")
    con.execute("insert into agencies(id,name,sido,sigungu) values(?,?,?,?)", (agency[n], n, sido, sg))
    for i, v in enumerate(data[n]):
        law, ai = link[n, i]
        clause = reason = None; st = "none"
        blank = str(v) in ("규정없음", "등급없음", "규정 없음", "기준미설정", "없음", "미신고")
        if ai and law and find_law(ai[6], n) == law: clause, st, reason = ai[7][:4000], "ai", ai[8][:1500]
        elif not blank:
            hit = clauses.pick(codes[i], v, text(law[0])) if law else None
            if not hit and (found := search(n, i, v)): hit, law = found
            if hit: clause, st = hit[1], "located"
        if st == "none" and law: st = "law"
        # 옛 AI 출력에 남은 내부 자료 번호를 지운다
        clean = lambda t: t and re.sub(r"\(?SOURCE\s*\d+(\s*[~,]\s*\d+)*\)?\s*", "", t).strip()
        clause, reason = clean(clause), clean(reason)
        stat[st] += 1
        con.execute("insert into results(agency,code,value,published_grade,law_name,clause,reason,evidence,law_id,mst,law_date,source,updated_at) values(?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (agency[n], codes[i], str(v), grade[n][i], law and law[2], clause, reason, st, law and law[0], law and law[1], law and law[3], "2025년 평가", "2026-06-16"))
json.dump({k: v for k, v in pub.items()}, open("data/private/published.json", "w", encoding="utf-8"), ensure_ascii=False)
for r in con.execute("select id,sido,sigungu from agencies").fetchall():
    pre = {"충청북도":"충북","충청남도":"충남","전라남도":"전남","경상북도":"경북","경상남도":"경남","전북특별자치도":"전북","강원특별자치도":"강원"}.get(r[1], short(r[1]))
    key = next((k for k in (f"{pre} {r[2]}", f"{pre} {r[2][:-1]}", pre) if k in pub), None) if r[2] else next((k for k in pub if k.strip() == pre), None)
    if key: con.execute("update agencies set pub_score=?,pub_rank=?,pub_grade=? where id=?", (*pub[key], r[0]))
    else: stat["발표본 연결 실패", r[1] + r[2]] += 1

# 5) 민원사례: 전부 비공개로 넣고, 연락처·건의자 줄만 가린 초안을 만든다. 공개는 관리자가 검수 후 한 건씩
PH = re.compile(r"0\d{1,2}[-.)\s]*\d{3,4}[-.\s]*\d{4}|[\w.+-]+@[\w-]+\.[\w.]+")
FIELD = [(1, "공장|산업단지|개발행위|건폐율|용적률|경사도|주차장"), (2, "주택|아파트|공동주택"), (4, "공유재산|점용료|대부료|지방세"), (5, "부담금"), (6, "하수|폐수|소음|환경|폐기물|화학물질"), (7, "하도급|입찰|조달|관급"), (8, "소상공인|상점가|전통시장|대규모점포"), (9, "태양광|신재생|자율주행|전기차|수소|녹색건축"), (3, "도시계획|지구단위")]
ag = con.execute("select id,sido,sigungu from agencies").fetchall()
cnt = collections.Counter(a[2] for a in ag)
with open(MINWON, encoding="cp949", newline="") as f:
    for r in csv.DictReader(f):
        b = (r["주요내용"] or "").strip()
        if not b or b == "#NAME?": continue
        law, t = (r["관련법령"] or "").strip(), (r["관련법령"] or "") + " " + b
        hit = [a[0] for a in ag if a[2] and cnt[a[2]] == 1 and len(a[2]) > 2 and re.search(rf"(?<![가-힣]){a[2]}", t)]
        fld = next((k for k, p in FIELD if re.search(p, t)), None)
        d = "\n".join(l for l in PH.sub("[연락처 삭제]", b).splitlines() if not re.search(r"건\s*의\s*자|담당자|연락처", l))
        con.execute("insert into complaints(law_type,law,raw,draft,agency,field) values(?,?,?,?,?,?)", (r["법령구분"], law, b, d, hit[0] if len(hit) == 1 else None, fld))
con.execute("insert into meta values('law_since','20251219')")
con.commit()
print(dict(stat)); print("민원", con.execute("select count(*),count(agency),count(field) from complaints").fetchone())
print("근거 조례", con.execute("select count(distinct law_id),count(distinct law_id||code) from results where law_id is not null").fetchone(), "발표본", con.execute("select count(pub_rank) from agencies").fetchone())
