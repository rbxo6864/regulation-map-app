// 지도 경계(GeoJSON)를 화면에서 바로 쓸 SVG 경로로 바꾼다. 좌표는 100m 단위로 줄여 파일을 작게 한다.
import { readFileSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync("data/regmap.db", { readOnly: true }), ids = new Map(db.prepare("select id,name from agencies").all().map(a => [a.name, a.id]));
const geo = JSON.parse(readFileSync("data/private/map.json", "utf8")), U = 100, TOP = 2100000;
const out = {};
for (const f of geo.features) {
  const id = ids.get(f.properties.name); if (!id) throw new Error(`연결 안 됨: ${f.properties.name}`);
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  let b = [1e9, 1e9, -1e9, -1e9], big = 0, c = [0, 0], d = "";
  for (const poly of polys) {
    poly.forEach((ring, ri) => {
      const p = ring.map(([x, y]) => [Math.round(x / U), Math.round((TOP - y) / U)]).filter((q, i, a) => !i || q[0] !== a[i - 1][0] || q[1] !== a[i - 1][1]);
      if (p.length < 4) return;
      for (const [x, y] of p) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
      d += `M${p[0]}l${p.slice(1, -1).map((q, i) => `${q[0] - p[i][0]} ${q[1] - p[i][1]}`).join(" ")}z`;
      if (ri) return;
      let s = 0, cx = 0, cy = 0;
      for (let i = 0; i < p.length - 1; i++) { const k = p[i][0] * p[i + 1][1] - p[i + 1][0] * p[i][1]; s += k; cx += (p[i][0] + p[i + 1][0]) * k; cy += (p[i][1] + p[i + 1][1]) * k; }
      if (Math.abs(s) > big) { big = Math.abs(s); c = [Math.round(cx / (3 * s)), Math.round(cy / (3 * s))]; }
    });
  }
  if (!d) throw new Error(`경계가 사라짐: ${f.properties.name}`);
  out[id] = { d, b, c };
}
writeFileSync("lib/map-shapes.json", JSON.stringify(out));
console.log(Object.keys(out).length, "곳", Math.round(JSON.stringify(out).length / 1024), "KB");
