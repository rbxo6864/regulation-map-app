"""시군구 경계(SIG) → 평가 단위 228곳. 일반구는 시로, 제주 2개 시는 제주특별자치도로 합친다.
사용: python scripts/prepare_map.py <sig_utf8.json>  → data/private/sig_named.json (이후 mapshaper 로 합치고 줄인다)"""
import json, sys
SIDO = {"11":"서울특별시","26":"부산광역시","27":"대구광역시","28":"인천광역시","29":"광주광역시","30":"대전광역시","31":"울산광역시","36":"세종특별자치시","41":"경기도","43":"충청북도","44":"충청남도","46":"전라남도","47":"경상북도","48":"경상남도","50":"제주특별자치도","51":"강원특별자치도","52":"전북특별자치도"}
src = json.load(open(sys.argv[1], encoding="utf-8"))
for f in src["features"]:
    p = f["properties"]; s = SIDO[p["SIG_CD"][:2]]
    name = s if s[:2] in ("세종", "제주") else f"{s} {p['SIG_KOR_NM'].split()[0]}"
    f["properties"] = {"name": name, "sido": s}
src.pop("xy_coordinate_resolution", None)
json.dump(src, open("data/private/sig_named.json", "w", encoding="utf-8"), ensure_ascii=False)
