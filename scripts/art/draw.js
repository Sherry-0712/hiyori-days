/* 暫代插畫：用程式畫的水彩風 SVG，統一光線（左上）、色盤與筆觸。正式圖放進 public/assets 後會自動取代。 */
let seed = 7;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
const C = { cream: "#F8F0DC", wall: "#F3E6CB", wallShade: "#E3CFAC", sage: "#A8B99B", sageD: "#7F9674", sageL: "#C6D2B4", moss: "#8FA37B", butter: "#F1D99D", coral: "#D99A84", coralD: "#C07F6B", wood: "#B08D69", woodD: "#8C6E53", ink: "#6E5E4E", stone: "#BDB8AB", stoneD: "#9C978B", path: "#E9D7B4", sky: "#DCE8E6", blue: "#9DB4BF", blueD: "#7D97A4", pink: "#E8BDB0", white: "#FFFBF0" };
const P = (pts) => pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");
const poly = (pts, fill, o = {}) => `<polygon points="${P(pts)}" fill="${fill}" stroke="${o.stroke ?? C.ink}" stroke-width="${o.sw ?? 1.8}" stroke-linejoin="round" stroke-opacity="${o.so ?? 0.6}" opacity="${o.op ?? 1}"/>`;
const path = (d, fill = "none", o = {}) => `<path d="${d}" fill="${fill}" stroke="${o.stroke ?? C.ink}" stroke-width="${o.sw ?? 1.8}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="${o.so ?? 0.6}" opacity="${o.op ?? 1}"/>`;
const ell = (x, y, rx, ry, fill, o = {}) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${o.stroke ?? C.ink}" stroke-width="${o.sw ?? 1.6}" stroke-opacity="${o.so ?? 0.55}" opacity="${o.op ?? 1}" ${o.t ? `transform="${o.t}"` : ""}/>`;
const line = (a, b, o = {}) => path(`M${a}L${b}`, "none", o);
const soft = { so: 0 };
const quad = (q) => (u, v) => { const [a, b, c, d] = q; const m = (p, r, t) => [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]; return m(m(a, b, u), m(d, c, u), v); };
const rect = (f, u, v, w, h) => [f(u, v), f(u + w, v), f(u + w, v + h), f(u, v + h)];

const shadow = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#6d7a55" opacity=".22" filter="url(#blur)"/>`;
function foliage(x, y, r, tones = [C.moss, C.sage, C.sageL], n = 26) {
  let s = "";
  tones.forEach((c, i) => { for (let k = 0; k < n; k++) { const a = rnd(0, 6.28), d = Math.sqrt(rnd()) * r * (0.92 - i * 0.18); s += ell(x + Math.cos(a) * d - i * r * 0.13, y + Math.sin(a) * d * 0.85 - i * r * 0.16, r * rnd(0.17, 0.3), r * rnd(0.14, 0.24), c, { so: 0.16, sw: 1, op: 0.85 }); } });
  return s;
}
const tree = (x, y, r, tones) => shadow(x + r * 0.2, y, r * 0.9, r * 0.22) + path(`M${x - r * 0.12} ${y}Q${x - r * 0.05} ${y - r * 0.6} ${x - r * 0.08} ${y - r * 1.1}L${x + r * 0.1} ${y - r * 1.1}Q${x + r * 0.07} ${y - r * 0.5} ${x + r * 0.15} ${y}Z`, C.wood) + foliage(x, y - r * 1.55, r, tones);
function bloom(x, y, r, c = C.white, core = C.butter, petals = 5) {
  let s = ""; const o = rnd(0, 6);
  for (let i = 0; i < petals; i++) { const a = o + (i / petals) * 6.283; s += ell(0, 0, r * 0.56, r * 0.36, c, { sw: Math.min(1.2, r / 7), so: 0.4, t: `translate(${x + Math.cos(a) * r * 0.55} ${y + Math.sin(a) * r * 0.55}) rotate(${(a * 180) / Math.PI})` }); }
  return s + ell(x, y, r * 0.28, r * 0.28, core, { sw: 1, so: 0.4 });
}
const FC = [C.white, C.butter, C.coral, C.pink, C.blue];
function flowers(x, y, w, h, n, size = 7) {
  let s = ""; const pts = Array.from({ length: n }, () => [x + rnd(0, w), y + rnd(0, h)]).sort((a, b) => a[1] - b[1]);
  for (const [px, py] of pts) { const l = size * rnd(1.4, 2.6); s += path(`M${px} ${py}q${rnd(-3, 3)} ${-l / 2} ${rnd(-2, 2)} ${-l}`, "none", { stroke: C.sageD, sw: size / 5, so: 0.8 }); const c = FC[Math.floor(rnd(0, 5))]; s += bloom(px, py - l, size * rnd(0.7, 1.1), c, c === C.butter ? C.coral : C.butter); }
  return s;
}
const grass = (x, y, w, h, n) => Array.from({ length: n }, () => { const a = x + rnd(0, w), b = y + rnd(0, h); return path(`M${a} ${b}q-2 -7 -5 -10M${a} ${b}q1 -8 2 -13M${a} ${b}q3 -6 7 -8`, "none", { stroke: C.sageD, sw: 1.4, so: 0.45 }); }).join("");
function windowOn(f, u, v, w, h, lit, box = true) {
  const g = rect(f, u, v, w, h);
  let s = poly(rect(f, u - 0.015, v - 0.025, w + 0.03, h + 0.05), C.white) + poly(g, lit ? "#FFE2A0" : "#B9CBC9");
  s += line(f(u + w / 2, v), f(u + w / 2, v + h), { stroke: C.white, sw: 3.5, so: 1 }) + line(f(u, v + h / 2), f(u + w, v + h / 2), { stroke: C.white, sw: 3, so: 1 });
  if (box) { const [a, b] = [f(u, v + h + 0.05), f(u + w, v + h + 0.05)]; s += path(`M${a}L${b}l0 8L${a[0]} ${a[1] + 8}Z`, C.wood); for (let i = 0; i <= 5; i++) s += bloom(a[0] + ((b[0] - a[0]) * i) / 5, a[1] + ((b[1] - a[1]) * i) / 5 - 3, 5.5, FC[i % 5]); }
  return s;
}
/** 山牆在左、長邊往右後退的小屋；所有建築共用同一視角。 */
function cottage(o) {
  const { x = 0, y = 0, W = 1, H = 1, D = 1, wall = C.wall, shade = C.wallShade, roof = C.coral, roofD = C.coralD, lit } = o;
  const T = ([a, b]) => [x + a, y + b];
  const gw = 125 * W, wh = 105 * H, sw = 165 * D, rh = 92 * (o.pitch ?? 1);
  const B0 = [70, 312], B1 = [70 + gw, 334], T0 = [70, 312 - wh], T1 = [70 + gw, 334 - wh], pk = [70 + gw / 2, 322 - wh - rh];
  const E1 = [B1[0] + sw, 334 - 40 * D], E0 = [E1[0], E1[1] - wh * 0.95], pq = [pk[0] + sw * 0.97, pk[1] - 34 * D];
  const front = quad([T0, T1, B1, B0].map(T)), side = quad([T1, E0, E1, B1].map(T));
  let s = shadow(x + 70 + (gw + sw) / 2 + 12, y + 326, (gw + sw) * 0.56, 24);
  s += poly([B1, E1, E0, T1].map(T), shade) + poly([B0, B1, T1, pk, T0].map(T), wall);
  for (let i = 1; i < 7; i++) s += line(side(0, i / 7), side(1, i / 7), { sw: 1, so: 0.13 }) + line(front(0, i / 7), front(1, i / 7), { sw: 1, so: 0.1 });
  s += poly([...rect(front, 0, 0.9, 1, 0.1)], C.stone, { so: 0.35 }) + poly([...rect(side, 0, 0.9, 1, 0.1)], C.stoneD, { so: 0.35 });
  s += (o.details?.({ front, side, T, pk, T0, T1, E0, pq, gw, sw, wh }) ?? "");
  // 屋頂
  const ov = 15, rR = quad([[pk[0] - 9, pk[1] - 9], [pq[0] + 10, pq[1] - 9], [E0[0] + 22, E0[1] + ov], [T1[0] + 5, T1[1] + ov + 5]].map(T));
  s += poly([[pk[0] - 9, pk[1] - 9], [T0[0] - 17, T0[1] + ov], [T0[0] - 9, T0[1] + ov + 7], [pk[0] - 6, pk[1] + 12]].map(T), roofD);
  s += poly([rR(0, 0), rR(1, 0), rR(1, 1), rR(0, 1)], roof);
  const rows = 6, cols = Math.round(11 * D);
  for (let r = 1; r <= rows; r++) for (let c = 0; c < cols; c++) { const [a, m, b] = [rR(c / cols, (r - 0.3) / rows), rR((c + 0.5) / cols, (r + 0.12) / rows), rR((c + 1) / cols, (r - 0.3) / rows)]; if (r < rows || true) s += path(`M${a}Q${m} ${b}`, rnd() > 0.72 ? roofD : "none", { stroke: roofD, sw: 1.7, so: 0.75, op: 0.75 }); }
  s += line(rR(0, 0), rR(1, 0), { stroke: roofD, sw: 7, so: 0.9 });
  if (o.chimney) { const [cx, cy] = rR(0.72, 0.18); s += poly([[cx - 12, cy + 8], [cx + 12, cy + 4], [cx + 12, cy - 40], [cx - 12, cy - 38]], C.stone) + poly([[cx - 16, cy - 36], [cx + 16, cy - 39], [cx + 16, cy - 47], [cx - 16, cy - 45]], C.stoneD) + path(`M${cx} ${cy - 52}q-10 -14 2 -26q12 -12 2 -28`, "none", { stroke: C.white, sw: 7, so: 0.6 }); }
  return s + (o.after?.({ front, side, T, rR, pk, gw, sw }) ?? "");
}
function door(f, u, v, w, h, c = C.wood) { const q = rect(f, u, v, w, h); const k = f(u + w * 0.8, v + h * 0.55); return poly(rect(f, u - 0.03, v - 0.03, w + 0.06, h + 0.03), C.white) + poly(q, c) + line(f(u + w / 3, v), f(u + w / 3, v + h), { sw: 1, so: 0.35 }) + line(f(u + (2 * w) / 3, v), f(u + (2 * w) / 3, v + h), { sw: 1, so: 0.35 }) + ell(k[0], k[1], 2.6, 2.6, C.butter); }
function awning(side, u, v, w, c1, c2) { const n = 8; let s = ""; for (let i = 0; i < n; i++) { const a = side(u + (w * i) / n, v), b = side(u + (w * (i + 1)) / n, v); s += path(`M${a}L${b}L${b[0] + 13} ${b[1] + 34}q${-(b[0] - a[0]) / 2} 12 ${-(b[0] - a[0])} ${(a[1] - b[1])}Z`, i % 2 ? c1 : c2, { so: 0.4 }); } return s; }
const bush = (x, y, r) => foliage(x, y, r, [C.moss, C.sage, C.sageL], 14);
const pot = (x, y, s = 1) => foliage(x, y - 22 * s, 15 * s, [C.moss, C.sage], 9) + bloom(x - 6 * s, y - 28 * s, 6 * s, C.pink) + bloom(x + 7 * s, y - 24 * s, 6 * s, C.white) + poly([[x - 12 * s, y - 16 * s], [x + 12 * s, y - 16 * s], [x + 9 * s, y], [x - 9 * s, y]], C.coral);

const A = {};
const S = (id, w, h, fn, o = {}) => { A[id] = { w, h, fn, ...o }; };

// ── 建築 ──
S("house-starter", 420, 380, (n) => cottage({ y: 10, lit: n, chimney: true, details: ({ front, side }) => door(front, 0.33, 0.3, 0.34, 0.68, C.sageD) + windowOn(side, 0.14, 0.3, 0.26, 0.36, n) + windowOn(side, 0.58, 0.3, 0.26, 0.36, n), after: ({ T, pk }) => ell(...T([pk[0], pk[1] + 46]), 10, 11, n ? "#FFE2A0" : "#B9CBC9", { stroke: C.white, sw: 4, so: 1 }) }) + bush(62, 334, 24) + bush(352, 312, 26) + flowers(210, 340, 130, 14, 13, 8) + pot(178, 352, 0.9));
S("building-store", 420, 380, (n) => cottage({ y: 10, D: 1.12, H: 1.08, wall: "#F0E2C6", roof: C.moss, roofD: C.sageD, details: ({ front, side }) => windowOn(front, 0.22, 0.28, 0.56, 0.42, n) + door(side, 0.08, 0.26, 0.2, 0.72, C.woodD) + windowOn(side, 0.4, 0.3, 0.5, 0.38, n, false), after: ({ side }) => awning(side, 0.34, 0.16, 0.6, C.white, C.coral) }) + poly([[258, 340], [306, 330], [306, 308], [258, 317]], C.wood) + [0, 1, 2, 3].map((i) => ell(266 + i * 11, 314 - i * 2.4, 7, 7, i % 2 ? C.coral : C.butter)).join("") + poly([[318, 327], [360, 318], [360, 298], [318, 306]], C.wood) + [0, 1, 2].map((i) => ell(327 + i * 12, 303 - i * 2.4, 7, 7, C.sage)).join("") + bush(66, 334, 20));
S("building-garden", 420, 380, (n) => cottage({ y: 14, W: 0.86, D: 0.72, H: 0.82, wall: "#D9BE97", shade: "#C6A67D", roof: C.butter, roofD: "#D3B26E", details: ({ front, side }) => door(front, 0.3, 0.2, 0.4, 0.78, C.woodD) + windowOn(side, 0.28, 0.26, 0.44, 0.4, n) }) + [0, 1, 2].map((i) => path(`M${236 + i * 50} ${352 - i * 8}q22 -10 44 -8l4 9q-22 0 -44 9Z`, C.woodD) + flowers(242 + i * 50, 342 - i * 8, 34, 8, 6, 8)).join("") + bush(60, 332, 26) + flowers(80, 346, 120, 14, 11, 8));
S("building-cafe", 420, 380, (n) => cottage({ y: 14, D: 1.08, H: 1.16, wall: "#F6E3D3", shade: "#E6C9B4", roof: "#A9826A", roofD: C.woodD, chimney: true, details: ({ front, side }) => door(front, 0.33, 0.3, 0.36, 0.68, C.coralD) + windowOn(side, 0.1, 0.32, 0.36, 0.42, n) + windowOn(side, 0.56, 0.32, 0.36, 0.42, n), after: ({ side }) => awning(side, 0.05, 0.16, 0.9, C.white, C.sage) }) + [[262, 348], [340, 332]].map(([x, y]) => line([x, y], [x, y - 24], { sw: 4, so: 0.8 }) + ell(x, y - 25, 20, 7, C.white) + ell(x - 5, y - 30, 5, 4, C.coral) + poly([[x + 22, y], [x + 36, y - 2], [x + 36, y - 16], [x + 22, y - 14]], C.wood)).join("") + pot(76, 344) + pot(186, 356, 0.9));
S("building-library", 420, 400, (n) => cottage({ y: 34, W: 1.1, D: 1.05, H: 1.3, wall: "#EDE3CF", shade: "#D8CAB0", roof: C.blue, roofD: C.blueD, details: ({ front, side }) => { let s = door(front, 0.34, 0.42, 0.32, 0.56, C.woodD); for (const u of [0.08, 0.38, 0.68]) s += windowOn(side, u, 0.2, 0.22, 0.56, n, false); return s; }, after: ({ T, pk }) => { const [a, b] = T([pk[0], pk[1] + 52]); return ell(a, b, 17, 18, C.white) + line([a, b], [a, b - 11], { so: 0.9 }) + line([a, b], [a + 8, b + 3], { so: 0.9 }); } }) + bush(60, 356, 24) + bush(238, 372, 18) + bush(300, 358, 18) + bush(362, 338, 22));
S("building-plaza", 420, 300, () => shadow(214, 246, 170, 34) + ell(210, 216, 178, 64, C.path) + ell(210, 214, 150, 51, "none", { so: 0.25 }) + Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 6.283; return line([210 + Math.cos(a) * 118, 214 + Math.sin(a) * 40], [210 + Math.cos(a) * 176, 215 + Math.sin(a) * 62], { so: 0.18, sw: 1.4 }); }).join("") + path("M118 200v24q0 34 92 34t92 -34v-24Z", C.stone) + ell(210, 200, 92, 30, C.stone) + ell(210, 200, 78, 23, "#B7D0D2") + ell(190, 204, 30, 7, C.white, { so: 0, op: 0.5 }) + path("M200 200l4 -62h12l4 62Z", C.stone) + ell(210, 138, 40, 12, C.stoneD) + ell(210, 135, 32, 8, "#B7D0D2") + path("M210 134q-3 -44 0 -48q3 4 0 48M206 96q-26 8 -34 44M214 96q26 8 34 44M208 104q-14 16 -16 34M212 104q14 16 16 34", "none", { stroke: "#CFE3E4", sw: 5, so: 0.95 }) + pot(66, 238, 1.2) + pot(354, 238, 1.2));

// ── 道具 ──
const log = (x, y, l, r) => path(`M${x} ${y - r}L${x + l} ${y - r - l * 0.2}a${r * 0.7} ${r} 0 0 1 0 ${r * 2}L${x} ${y + r}Z`, C.wood) + path(`M${x + 20} ${y - r * 0.3}l${l * 0.5} ${-l * 0.1}M${x + 40} ${y + r * 0.4}l${l * 0.4} ${-l * 0.08}`, "none", { so: 0.35 }) + ell(x, y, r * 0.72, r, "#E8CFA6") + ell(x, y, r * 0.42, r * 0.6, "none", { so: 0.4 }) + ell(x, y, r * 0.15, r * 0.24, "none", { so: 0.4 });
S("item-wood", 240, 240, () => shadow(124, 196, 90, 16) + log(56, 176, 112, 26) + log(100, 184, 104, 26) + log(80, 132, 108, 26) + path("M132 92q6 -18 22 -20q-2 18 -22 20Z", C.sage));
const rock = (x, y, r, c = C.stone) => path(`M${x - r} ${y}q${-r * 0.1} ${-r * 0.7} ${r * 0.6} ${-r * 0.95}q${r * 0.7} ${-r * 0.3} ${r * 1.1} ${r * 0.25}q${r * 0.5} ${r * 0.5} ${r * 0.3} ${r * 0.75}q${-r} ${r * 0.3} ${-r * 2} ${-r * 0.05}Z`, c) + path(`M${x - r * 0.35} ${y - r * 0.9}q${r * 0.1} ${r * 0.45} ${r * 0.55} ${r * 0.5}l${r * 0.75} ${-r * 0.1}`, "none", { so: 0.3 }) + ell(x - r * 0.45, y - r * 0.5, r * 0.2, r * 0.13, C.white, { so: 0, op: 0.5 });
S("item-stone", 240, 240, () => shadow(122, 188, 88, 16) + rock(148, 170, 46, C.stoneD) + rock(86, 184, 52) + rock(168, 192, 28, "#CFCABD") + path("M60 190q-6 -16 -18 -18M62 190q0 -16 6 -24", "none", { stroke: C.sageD, sw: 3, so: 0.7 }));
S("item-seed", 240, 240, () => shadow(120, 204, 66, 13) + path("M70 74q50 -14 100 0l10 116q-60 18 -120 0Z", "#EBD9B5") + path("M70 74q50 -14 100 0l3 20q-54 -12 -106 0Z", C.coral) + ell(120, 140, 35, 35, C.white) + path("M120 164v-34", "none", { stroke: C.sageD, sw: 4, so: 0.9 }) + path("M120 146q-22 0 -22 -20q22 0 22 20ZM120 138q20 -2 22 -22q-22 0 -22 22Z", C.sage) + [[186, 196], [200, 204], [176, 208]].map(([x, y]) => ell(x, y, 6, 4, C.woodD, { t: `rotate(-30 ${x} ${y})` })).join(""));
S("item-flower", 240, 240, () => [[92, 104, -14, C.pink], [150, 98, 12, C.butter], [120, 66, 0, C.white]].map(([x, y, d, c]) => path(`M${x} ${y}Q${x + d} 160 120 206`, "none", { stroke: C.sageD, sw: 5, so: 0.9 }) + bloom(x, y, 34, c, c === C.butter ? C.coral : C.butter, 7)).join("") + path("M112 168q-40 4 -46 -24q38 -4 46 24ZM128 172q38 0 46 -28q-40 0 -46 28Z", C.sage) + path("M98 172l44 0l-8 40q-14 6 -28 0Z", C.cream) + path("M98 180q22 10 44 0", "none", { stroke: C.coral, sw: 6, so: 0.9 }));
S("item-coin", 240, 240, () => shadow(122, 196, 66, 12) + ell(128, 124, 72, 74, "#CDA75C") + ell(118, 120, 72, 74, C.butter) + ell(118, 120, 56, 58, "#F7E6B6", { so: 0.35 }) + path("M84 124L118 92L152 124", "none", { stroke: "#B28A45", sw: 8, so: 0.95 }) + path("M94 118V150H142V118", "none", { stroke: "#B28A45", sw: 7, so: 0.95 }) + path("M112 150v-18h12v18", "none", { stroke: "#B28A45", sw: 5, so: 0.95 }) + path("M74 88q12 -20 32 -26", "none", { stroke: C.white, sw: 7, so: 0.8 }));
S("furniture-bench", 240, 180, () => shadow(124, 148, 96, 12) + [[44, 0], [178, -14]].map(([x, d]) => poly([[x, 146 + d], [x + 9, 146 + d], [x + 9, 58 + d], [x, 58 + d]], C.woodD) + poly([[x + 20, 154 + d], [x + 28, 154 + d], [x + 28, 108 + d], [x + 20, 108 + d]], C.woodD)).join("") + [0, 1, 2].map((i) => poly([[34, 62 + i * 15], [200, 46 + i * 15], [200, 56 + i * 15], [34, 72 + i * 15]], C.wood)).join("") + poly([[32, 108], [200, 92], [216, 102], [48, 120]], "#C6A27C") + poly([[48, 120], [216, 102], [216, 109], [48, 127]], C.woodD));
S("furniture-garden-table", 260, 200, () => { const ch = (x, y, f) => line([x, y], [x, y - 34], { sw: 4, so: 0.8 }) + line([x + 28 * f, y - 4], [x + 28 * f, y - 36], { sw: 4, so: 0.8 }) + path(`M${x} ${y - 34}q${-6 * f} -26 ${4 * f} -44`, "none", { stroke: C.white, sw: 8, so: 1 }) + path(`M${x} ${y - 34}q${-6 * f} -26 ${4 * f} -44`, "none", { sw: 2 }) + ell(x + 14 * f, y - 35, 19, 7, C.pink); return shadow(130, 172, 104, 14) + ch(50, 160, 1) + ch(212, 160, -1) + line([130, 172], [130, 104], { stroke: C.white, sw: 10, so: 1 }) + line([130, 172], [130, 104], { sw: 2 }) + path("M108 176q22 -14 44 0", "none", { stroke: C.stoneD, sw: 6, so: 0.9 }) + ell(130, 102, 58, 18, C.white) + ell(130, 100, 50, 14, "#F6EEDC", { so: 0.25 }) + path("M110 78h24v12q-12 8 -24 0Z", C.blue) + path("M134 80q10 0 0 10M110 82l-9 -5", "none", { sw: 3 }) + ell(154, 97, 9, 4, C.white) + ell(154, 93, 6, 4, C.coral); });
S("decor-flower-patch", 240, 180, () => shadow(120, 152, 90, 14) + bush(82, 132, 34) + bush(156, 134, 36) + bush(120, 122, 36) + flowers(44, 100, 152, 54, 24, 14));
S("decor-mailbox", 180, 260, () => shadow(94, 236, 46, 10) + poly([[84, 236], [98, 236], [97, 130], [85, 130]], C.wood) + path("M44 136V92q0 -34 32 -34h42q30 2 30 36v36Z", C.coral) + path("M44 136V92q0 -34 32 -34q28 2 28 34v44Z", "#E3AC98") + ell(74, 104, 16, 5, C.woodD) + path("M128 84v-30h18v12h-12", C.butter) + path("M62 150q-12 10 -8 24q14 -6 8 -24Z", C.sage) + flowers(56, 228, 70, 14, 9, 9));
S("decor-lantern", 160, 320, (n) => shadow(84, 302, 40, 9) + (n ? `<ellipse cx="80" cy="82" rx="76" ry="76" fill="#FFE2A0" opacity=".5" filter="url(#blur)"/>` : "") + poly([[74, 300], [87, 300], [84, 124], [77, 124]], C.woodD) + poly([[62, 304], [98, 304], [92, 288], [68, 288]], C.stone) + poly([[56, 60], [104, 60], [96, 122], [64, 122]], n ? "#FFE6A8" : "#F7E8C2") + line([80, 60], [80, 122], { sw: 3 }) + poly([[46, 62], [114, 62], [80, 26]], C.sageD) + ell(80, 24, 5, 6, C.butter) + path("M84 176q26 -4 28 14", "none", { sw: 3 }) + bloom(113, 194, 9, C.pink));
S("decor-well", 240, 260, () => shadow(122, 226, 84, 16) + poly([[54, 160], [66, 160], [66, 70], [54, 70]], C.woodD) + poly([[176, 156], [188, 156], [188, 66], [176, 66]], C.woodD) + path("M46 160v44q0 28 75 28t75 -28v-44Z", C.stone) + [0, 1, 2].map((r) => Array.from({ length: 6 }, (_, i) => path(`M${50 + i * 25 + (r % 2) * 11} ${178 + r * 17 + Math.sin((i / 5) * 3.1) * 10}q10 6 20 1`, "none", { so: 0.3 })).join("")).join("") + ell(121, 160, 75, 23, C.stoneD) + ell(121, 161, 60, 16, "#7F9DA3") + line([60, 100], [182, 97], { stroke: C.wood, sw: 8, so: 1 }) + line([120, 100], [120, 140], { sw: 2.5 }) + path("M106 136h28l-4 24h-20Z", C.wood) + poly([[28, 78], [206, 72], [184, 26], [52, 32]], C.coral) + [0.3, 0.6].map((v) => line([52 - 24 * v, 32 + 46 * v], [184 + 22 * v, 26 + 46 * v], { stroke: C.coralD, so: 0.7 })).join("") + flowers(36, 226, 60, 14, 8, 9));
S("decor-flower-arch", 280, 300, () => { let s = shadow(142, 280, 110, 13); const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(t < 0.28 ? [52, 280 - (t / 0.28) * 140] : t > 0.72 ? [228, 140 + ((t - 0.72) / 0.28) * 140] : [140 - Math.cos(((t - 0.28) / 0.44) * Math.PI) * 88, 140 - Math.sin(((t - 0.28) / 0.44) * Math.PI) * 88]); } s += path("M" + pts.map((p) => p.join(" ")).join("L"), "none", { stroke: C.woodD, sw: 10, so: 1 }); for (const [x, y] of pts) s += foliage(x, y, 17, [C.moss, C.sage], 5); for (const [x, y] of pts) s += bloom(x + rnd(-14, 14), y + rnd(-10, 10), rnd(9, 14), FC[Math.floor(rnd(0, 4))]); return s; });
S("plant-sprout", 160, 160, () => path("M80 140v-50", "none", { stroke: C.sageD, sw: 6, so: 0.95 }) + path("M80 104q-40 0 -42 -34q40 -2 42 34ZM80 94q36 -4 38 -38q-38 0 -38 38Z", C.sage) + path("M44 142q36 -22 72 0q-36 14 -72 0Z", C.woodD));

// ── 角色 ──
S("character-cat", 240, 220, () => shadow(118, 198, 80, 13) + path("M176 186q44 -6 34 -50q-3 -14 -14 -8q8 34 -28 34Z", C.butter) + path("M58 196q-10 -72 42 -96q60 -4 82 44q12 34 0 52Z", C.white) + path("M136 104q40 10 48 48q-34 8 -50 -14q-10 -20 2 -34Z", C.coral) + path("M150 196q-6 -34 26 -36q18 14 10 36Z", C.white) + path("M52 68L48 24L78 46M118 46L146 22L146 68", C.white) + path("M118 46L146 22L146 68Z", C.coral) + ell(98, 78, 52, 42, C.white) + path("M100 37q46 0 50 40q-26 6 -40 -8q-12 -14 -10 -32Z", C.coral) + path("M50 62q8 -22 34 -25q2 20 -12 28q-12 6 -22 -3Z", "#8B7763") + path("M72 82q8 -9 15 0M112 82q8 -9 15 0", "none", { sw: 3.6, so: 0.95 }) + path("M96 91l5 4l5 -4", C.pink, { so: 0.9 }) + path("M101 95q-6 8 -12 3M101 95q6 8 12 3M40 84l-20 -4M40 92l-20 4M158 84l20 -4M158 92l20 4", "none", { sw: 2, so: 0.6 }) + ell(66, 95, 9, 5, C.pink, { so: 0, op: 0.7 }) + ell(134, 95, 9, 5, C.pink, { so: 0, op: 0.7 }) + ell(84, 194, 17, 9, C.white) + ell(122, 195, 17, 9, C.white));
S("character-rabbit", 220, 260, () => shadow(110, 240, 66, 12) + ell(110, 192, 52, 50, "#EBDCC4") + ell(110, 202, 32, 34, C.white, soft) + ell(82, 54, 15, 46, "#EBDCC4", { t: "rotate(-10 82 54)" }) + ell(82, 58, 7, 32, C.pink, { so: 0, t: "rotate(-10 82 58)" }) + ell(134, 52, 15, 46, "#EBDCC4", { t: "rotate(9 134 52)" }) + ell(134, 56, 7, 32, C.pink, { so: 0, t: "rotate(9 134 56)" }) + ell(109, 120, 48, 41, "#EBDCC4") + ell(91, 118, 4.5, 5.5, C.ink, { so: 1 }) + ell(127, 118, 4.5, 5.5, C.ink, { so: 1 }) + ell(109, 129, 5, 3.6, C.coral) + path("M109 133q-6 8 -11 3M109 133q6 8 11 3", "none", { sw: 2 }) + ell(77, 132, 9, 5, C.pink, { so: 0, op: 0.8 }) + ell(141, 132, 9, 5, C.pink, { so: 0, op: 0.8 }) + path("M78 156q32 18 64 0l-4 14q-28 14 -56 0Z", C.sage) + path("M130 168l14 32l-20 -4Z", C.sage) + ell(86, 238, 21, 10, "#EBDCC4") + ell(134, 238, 21, 10, "#EBDCC4"));
S("ui-letter", 260, 200, () => shadow(132, 178, 96, 10) + poly([[34, 58], [226, 46], [232, 160], [42, 172]], C.cream) + path("M34 58L134 122L226 46", "#FBF5E6") + path("M42 172L108 108M232 160L158 102", "none", { so: 0.35 }) + ell(134, 118, 19, 18, C.coral) + bloom(134, 118, 11, C.white));

// ── 場景 ──
function town(night, spring) {
  seed = 11; const W = 1200, H = 1500; let s = "";
  s += `<rect width="${W}" height="${H}" fill="url(#${night ? "skyN" : "skyD"})"/>`;
  for (const [x, y, k] of [[210, 120, 1], [860, 90, 1.3], [560, 190, 0.8]]) s += `<g opacity=".8" filter="url(#blur)">${ell(x, y, 90 * k, 26 * k, "#fff", soft)}${ell(x - 34 * k, y - 18 * k, 42 * k, 28 * k, "#fff", soft)}${ell(x + 26 * k, y - 24 * k, 52 * k, 34 * k, "#fff", soft)}</g>`;
  s += path("M0 330Q180 220 380 300T760 270T1200 310V640H0Z", "#C3D0C4", soft) + path("M0 390Q260 290 560 370T1200 350V700H0Z", "#B9C8AC", soft);
  for (let i = 0; i < 34; i++) { const x = i * 37 + rnd(-10, 10); s += foliage(x, 395 + Math.sin(i / 3) * 16 + rnd(-8, 8), rnd(20, 34), ["#93A788", "#A6B899"], 7); }
  s += path("M0 430Q300 380 620 418T1200 402V1500H0Z", spring ? "#CDD9AF" : "#CBD5AD", soft) + path("M0 700Q320 610 700 690T1200 660V1500H0Z", "#C0CDA0", { so: 0, op: 0.7 }) + path("M0 1070Q420 960 800 1060T1200 1030V1500H0Z", "#B5C495", { so: 0, op: 0.65 });
  // 草地深淺，讓大面積不會只有一個綠
  for (let i = 0; i < 46; i++) s += `<g filter="url(#blur)">${ell(rnd(0, 1200), rnd(470, 1480), rnd(60, 170), rnd(16, 40), ["#DCE4BC", "#AEBF90", "#E6E3B8"][i % 3], { so: 0, op: rnd(0.3, 0.6) })}</g>`;
  const roads = [["M620 500Q600 650 560 750", 36], ["M320 700Q400 790 560 765T890 670", 42], ["M560 750Q500 900 585 1015T600 1250", 56], ["M262 1010Q390 1110 575 1050T940 970", 44], ["M600 1230Q640 1400 560 1540", 72]];
  for (const [d, w] of roads) s += path(d, "none", { stroke: "#BFA97E", sw: w + 9, so: 0.6 });
  for (const [d, w] of roads) s += path(d, "none", { stroke: C.path, sw: w, so: 1 });
  for (const [d, w] of roads) s += path(d, "none", { stroke: "#F5E8CC", sw: w * 0.42, so: 0.6 });
  for (let i = 0; i < 60; i++) { const t = rnd(); s += ell(585 + Math.sin(t * 6) * 26 + rnd(-20, 20), 790 + t * 660, rnd(3, 8), rnd(2, 4), "#D5C195", { so: 0.15 }); }
  s += grass(20, 460, 1160, 1000, 210);
  s += tree(60, 560, 62) + tree(170, 500, 46) + tree(1130, 560, 64) + tree(1030, 494, 44) + tree(430, 486, 40) + tree(790, 484, 42);
  s += tree(44, 960, 66, spring ? ["#D3A79C", C.pink, "#F6DDD3"] : undefined) + tree(1160, 900, 62) + tree(1150, 1330, 76, spring ? ["#D3A79C", C.pink, "#F6DDD3"] : undefined) + tree(50, 1350, 78);
  for (let i = 0; i < 9; i++) { const x = 120 + i * 34, y = 790 + i * 2.2; s += poly([[x, y], [x + 9, y], [x + 9, y - 36], [x + 4.5, y - 43], [x, y - 36]], C.white) + (i < 8 ? line([x + 9, y - 25], [x + 34, y - 23], { stroke: C.white, sw: 5, so: 1 }) : ""); }
  s += flowers(110, 796, 330, 34, 44, 12) + flowers(700, 760, 440, 60, 30, 9) + flowers(80, 1120, 380, 90, 34, 11) + flowers(720, 1090, 400, 130, 38, 11) + flowers(60, 1390, 420, 90, 50, 15) + flowers(700, 1390, 460, 90, 46, 15) + bush(500, 1440, 34) + bush(700, 1460, 36);
  for (const [x, y] of [[470, 700], [640, 700], [480, 860], [620, 880], [470, 1000], [690, 1130], [520, 1180], [690, 1290], [500, 1330]]) s += bush(x, y, rnd(13, 20)) + flowers(x + 14, y - 2, 34, 14, 5, 9);
  s += rock(1010, 800, 24) + rock(1048, 806, 15, "#CFCABD") + rock(160, 1190, 20) + ell(980, 1190, 120, 34, "#A9C4C4", { stroke: "#8AA59A", sw: 5 }) + ell(955, 1182, 46, 8, "#DCEAE6", { so: 0, op: 0.7 }) + ell(1030, 1198, 17, 7, C.sage) + bloom(1034, 1192, 9, C.pink) + rock(872, 1204, 17) + rock(1096, 1206, 20) + grass(880, 1220, 200, 14, 16);
  return s;
}
const use = (id, x, y, w, n) => { const a = A[id]; seed = 7; const k = w / a.w; return `<g transform="translate(${x} ${y - a.h * k}) scale(${k})">${a.fn(n)}</g>`; };
S("town-main-day", 1200, 1500, () => town(false), { bg: 1 });
S("town-main-night", 1200, 1500, () => town(true), { bg: 1 });
S("town-main-spring", 1200, 1500, () => town(false, true), { bg: 1 });
const wash = (c = C.sageL) => `<g filter="url(#blur)" opacity=".75">${ell(300, 260, 250, 130, c, soft)}${ell(210, 190, 120, 70, C.butter, { so: 0, op: 0.5 })}${ell(420, 200, 110, 70, C.pink, { so: 0, op: 0.35 })}</g>`;
S("ui-empty", 600, 420, () => wash() + path("M70 350Q300 300 530 350Q300 390 70 350Z", "#BFCCA3", soft) + tree(450, 340, 60) + use("character-rabbit", 190, 370, 140) + use("decor-flower-patch", 330, 384, 110) + grass(100, 330, 400, 40, 16));
S("ui-task-complete", 600, 420, () => wash(C.butter) + path("M70 350Q300 300 530 350Q300 390 70 350Z", "#BFCCA3", soft) + use("character-cat", 190, 376, 200) + use("item-flower", 350, 372, 130) + flowers(110, 340, 380, 40, 18, 11) + [[150, 130], [230, 90], [400, 100], [470, 160]].map(([x, y]) => bloom(x, y, 13, FC[Math.floor(rnd(0, 4))])).join(""));
S("ui-level-up", 600, 420, () => wash(C.butter) + path("M50 362Q300 306 550 362Q300 404 50 362Z", "#BFCCA3", soft) + use("house-starter", 150, 392, 310) + path("M60 110Q300 210 540 100", "none", { sw: 3 }) + Array.from({ length: 11 }, (_, i) => { const t = (i + 0.5) / 11, x = 60 + 480 * t, y = (1 - t) * (1 - t) * 110 + 2 * t * (1 - t) * 210 + t * t * 100; return poly([[x - 14, y], [x + 14, y], [x, y + 28]], [C.coral, C.butter, C.sage, C.blue][i % 4]); }).join(""));
S("ui-reward", 600, 420, () => wash() + use("item-wood", 100, 370, 150) + use("item-coin", 225, 380, 160) + use("item-seed", 350, 372, 150));
S("ui-town-unlock", 600, 420, () => wash(C.pink) + path("M50 362Q300 306 550 362Q300 404 50 362Z", "#BFCCA3", soft) + use("decor-flower-arch", 180, 380, 250) + use("character-rabbit", 265, 372, 82));
S("app-icon", 512, 512, () => `<rect width="512" height="512" fill="${C.cream}"/>` + `<g filter="url(#blur)">${ell(256, 210, 230, 190, "#DDE6D6", soft)}${ell(370, 130, 70, 70, C.butter, { so: 0, op: 0.8 })}</g>` + path("M-10 380Q256 300 522 380V520H-10Z", C.sage, soft) + use("house-starter", 64, 436, 372) + flowers(50, 430, 420, 60, 20, 18), { bg: 1 });

const moonlight = `<g style="mix-blend-mode:multiply"><rect width="1200" height="1500" fill="#7288A6"/></g><rect width="1200" height="1500" fill="#33496B" opacity=".16"/><g filter="url(#blur)"><circle cx="930" cy="150" r="90" fill="#FBF0CF" opacity=".28"/></g><circle cx="930" cy="150" r="42" fill="#FBF0CF"/>` + Array.from({ length: 46 }, (_, i) => `<circle cx="${(i * 263) % 1190}" cy="${(i * 71) % 290}" r="${1.2 + (i % 3) * 0.8}" fill="#FFF3CF" opacity=".85"/>`).join("");
function render(id, night = false) {
  const a = A[id]; seed = 7;
  const f = a.w >= 1000 ? 0.9 : 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${a.w}" height="${a.h}" viewBox="0 0 ${a.w} ${a.h}"><defs>
  <linearGradient id="skyD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D3E2E2"/><stop offset=".25" stop-color="#F6EBD2"/></linearGradient>
  <linearGradient id="skyN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7C92A6"/><stop offset=".28" stop-color="#C9C3BE"/></linearGradient>
  <filter id="blur" x="-60%" y="-250%" width="220%" height="600%"><feGaussianBlur stdDeviation="${a.w >= 500 ? 14 : 6}"/></filter>
  <filter id="wc" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="${0.022 * f}" numOctaves="3" seed="4" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="${a.w >= 1000 ? 9 : 5}" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feTurbulence type="fractalNoise" baseFrequency="${0.011 * f}" numOctaves="4" seed="9" result="b"/>
    <feColorMatrix in="b" values="0 0 0 0 1  0 0 0 0 .985  0 0 0 0 .93  ${a.w >= 1000 ? "1.1 0 0 0 -.5" : "1.25 0 0 0 -.5"}" result="light"/>
    <feComposite in="light" in2="d" operator="in" result="lightIn"/>
    <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="2" result="g"/>
    <feColorMatrix in="g" values="0 0 0 0 .42  0 0 0 0 .36  0 0 0 0 .28  0 .6 0 0 -.24" result="grain"/>
    <feComposite in="grain" in2="d" operator="in" result="grainIn"/>
    <feMerge><feMergeNode in="d"/><feMergeNode in="lightIn"/><feMergeNode in="grainIn"/></feMerge>
  </filter></defs><g filter="url(#wc)">${a.fn(night)}</g>${id === "town-main-night" ? moonlight : ""}</svg>`;
}

// ── 主角暫代圖：同一個人，只換手上的東西 ──
function hero(prop) {
  const skin = "#F7DEC6", hair = "#A87C5C", hairD = "#8A6248";
  let s = shadow(122, 326, 62, 11);
  s += path("M100 268v46q-14 0 -14 10h32v-56ZM128 268v56h32q0 -10 -14 -10v-46Z", C.woodD);
  s += path("M62 96q-20 60 4 92q20 14 54 12q36 2 56 -12q24 -34 4 -92Z", hairD);
  s += path("M92 176q-10 40 -22 84q50 24 102 0q-12 -44 -22 -84Z", C.sage) + path("M92 176q28 12 58 0l4 26q-32 12 -66 0Z", C.cream) + path("M98 182v32M144 182v32", "none", { stroke: C.sageD, sw: 7, so: 0.9 });
  s += path("M96 172q26 16 50 0l4 12q-28 18 -58 0Z", C.coral) + path("M118 186l-8 24l12 -4l8 6l-2 -26Z", C.coral);
  s += ell(121, 112, 60, 56, skin) + path("M60 108q0 -62 61 -62t61 62q-10 -26 -30 -34q-10 22 -46 24q-30 0 -46 10Z", hair);
  s += ell(98, 122, 6, 8, C.ink, { so: 1 }) + ell(144, 122, 6, 8, C.ink, { so: 1 }) + ell(100, 119, 2, 2.6, "#fff", soft) + ell(146, 119, 2, 2.6, "#fff", soft) + path("M112 138q9 9 18 0", "none", { sw: 2.6, so: 0.9 }) + ell(84, 136, 10, 6, C.pink, { so: 0, op: 0.85 }) + ell(158, 136, 10, 6, C.pink, { so: 0, op: 0.85 });
  s += ell(121, 66, 92, 22, "#E9CF9C") + path("M72 62q4 -44 49 -44t49 44q-48 16 -98 0Z", "#EFD9AB") + path("M72 58q48 18 98 0l1 9q-50 16 -100 0Z", C.coral) + bloom(156, 58, 12, C.white);
  const arm = (d) => path(d, "none", { stroke: C.ink, sw: 21, so: 0.55 }) + path(d, "none", { stroke: C.cream, sw: 17, so: 1 });
  const hand = (x, y) => ell(x, y, 9, 9, skin);
  if (prop === "wave") s += arm("M94 190Q76 214 84 238") + hand(84, 242) + arm("M150 190Q186 184 196 152") + hand(198, 146);
  if (prop === "write") s += path("M84 216l68 -6l8 40l-70 8Z", C.white) + path("M94 224l50 -4M96 234l50 -5M98 244l34 -3", "none", { so: 0.35 }) + arm("M94 190Q70 216 88 240") + hand(90, 242) + arm("M150 190Q178 206 150 226") + hand(148, 228) + line([148, 230], [172, 200], { stroke: C.coralD, sw: 6, so: 1 });
  if (prop === "calendar") s += poly([[80, 200], [162, 200], [162, 262], [80, 262]], C.white) + poly([[80, 200], [162, 200], [162, 216], [80, 216]], C.coral) + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ell(94 + (i % 4) * 18, 230 + Math.floor(i / 4) * 17, 4.5, 4.5, i === 5 ? C.coral : C.sageL, { so: 0.2 })).join("") + arm("M94 190Q66 208 76 232") + hand(78, 236) + arm("M150 190Q178 208 166 232") + hand(164, 236);
  if (prop === "water") s += arm("M94 190Q76 214 84 238") + hand(84, 242) + arm("M150 190Q172 204 180 222") + path("M172 226h40v38h-40ZM212 236l22 -16M182 226q0 -18 16 -18t14 18", "#A9C0BC", { sw: 3 }) + hand(182, 222) + path("M236 226q4 14 2 26M242 224q8 14 8 30", "none", { stroke: "#9CC0C6", sw: 3, so: 0.9 });
  if (prop === "basket") s += path("M78 232q42 -56 86 0", "none", { stroke: C.woodD, sw: 6, so: 1 }) + bloom(98, 226, 13, C.white) + bloom(122, 220, 13, C.butter, C.coral) + bloom(146, 226, 13, C.pink) + path("M74 230h94l-10 38h-74Z", C.wood) + path("M78 242h86M81 254h80", "none", { so: 0.35 }) + arm("M94 190Q66 206 78 230") + hand(80, 234) + arm("M150 190Q178 206 164 230") + hand(162, 234);
  if (prop === "book") s += path("M120 214q-22 -14 -46 -6v44q24 -8 46 6q24 -14 48 -6v-44q-26 -8 -48 6Z", C.blue) + path("M120 218q-20 -12 -40 -6v34q20 -6 40 6q20 -12 42 -6v-34q-22 -6 -42 6Z", C.white) + path("M120 218v34", "none", { so: 0.4 }) + arm("M94 190Q64 206 74 232") + hand(76, 236) + arm("M150 190Q180 206 168 232") + hand(166, 236);
  if (prop === "lantern") s += `<ellipse cx="196" cy="236" rx="42" ry="42" fill="#FFE2A0" opacity=".6" filter="url(#blur)"/>` + arm("M94 190Q76 214 84 238") + hand(84, 242) + arm("M150 190Q178 194 194 202") + poly([[180, 220], [212, 220], [207, 256], [185, 256]], "#FFE6A8") + poly([[176, 220], [216, 220], [196, 206]], C.sageD) + hand(196, 202);
  return s;
}
for (const [id, p] of [["hero", "wave"], ["hero-write", "write"], ["hero-calendar", "calendar"], ["hero-water", "water"], ["hero-basket", "basket"], ["hero-book", "book"], ["hero-lantern", "lantern"]]) S(`character-${id}`, 256, 344, () => hero(p));
const heroAt = (x, y, h, p) => `<g transform="translate(${x - (128 * h) / 344} ${y - h}) scale(${h / 344})">${hero(p)}</g>`;
const mound = "M60 356Q300 306 540 356Q300 396 60 356Z";
S("ui-empty", 600, 420, () => wash() + path(mound, "#BFCCA3", soft) + tree(450, 345, 56) + heroAt(260, 378, 240, "book") + grass(100, 340, 400, 30, 12));
S("ui-task-complete", 600, 420, () => wash(C.butter) + path(mound, "#BFCCA3", soft) + heroAt(290, 382, 270, "wave") + use("character-cat", 380, 384, 110) + flowers(110, 350, 380, 30, 16, 11));
S("ui-level-up", 600, 420, () => wash(C.butter) + path(mound, "#BFCCA3", soft) + use("house-starter", 210, 388, 270) + heroAt(170, 388, 210, "wave") + path("M60 60Q300 130 540 50", "none", { sw: 3 }) + Array.from({ length: 11 }, (_, i) => { const t = (i + 0.5) / 11, x = 60 + 480 * t, y = (1 - t) ** 2 * 60 + 2 * t * (1 - t) * 130 + t * t * 50; return poly([[x - 13, y], [x + 13, y], [x, y + 25]], [C.coral, C.butter, C.sage, C.blue][i % 4]); }).join(""));
S("ui-town-unlock", 600, 420, () => wash(C.pink) + path(mound, "#BFCCA3", soft) + use("decor-flower-arch", 160, 384, 290) + heroAt(302, 384, 205, "wave"));

// 郵差暫代圖：沿用主角的比例
S("character-postman", 256, 344, () => {
  const skin = "#F7DEC6", hair = "#7D6048";
  const arm = (d) => path(d, "none", { stroke: C.ink, sw: 21, so: 0.55 }) + path(d, "none", { stroke: C.sageD, sw: 17, so: 1 });
  let s = shadow(122, 326, 62, 11) + path("M98 250v64q-14 0 -14 10h34v-74ZM126 250v74h34q0 -10 -14 -10v-64Z", "#8A7A66");
  s += path("M90 176q-8 40 -8 80q40 14 80 0q0 -40 -8 -80Z", C.sageD) + line([122, 184], [122, 258], { so: 0.4 }) + [200, 220, 240].map((y) => ell(128, y, 3, 3, C.butter)).join("");
  s += path("M96 172q26 16 50 0l4 12q-28 14 -58 0Z", C.coral) + path("M150 180L88 246", "none", { stroke: C.woodD, sw: 6, so: 0.95 }) + path("M62 236h48v38q-24 8 -48 0Z", C.wood) + path("M62 236h48l-6 18q-18 6 -36 0Z", C.woodD);
  s += path("M62 100q-6 44 14 62h92q18 -18 12 -62Z", hair) + ell(121, 114, 58, 54, skin) + path("M64 104q4 -40 58 -42q52 2 56 42q-20 -20 -34 -22q-14 14 -44 14q-24 -2 -36 8Z", hair);
  s += ell(98, 122, 6, 8, C.ink, { so: 1 }) + ell(144, 122, 6, 8, C.ink, { so: 1 }) + ell(100, 119, 2, 2.6, "#fff", soft) + ell(146, 119, 2, 2.6, "#fff", soft) + path("M111 138q10 9 20 0", "none", { sw: 2.6, so: 0.9 }) + ell(84, 136, 10, 6, C.pink, { so: 0, op: 0.85 }) + ell(158, 136, 10, 6, C.pink, { so: 0, op: 0.85 });
  s += path("M62 78q0 -46 60 -46t60 46q-60 -16 -120 0Z", C.sage) + path("M62 78q60 -18 120 0l0 10q-60 -16 -120 0Z", C.sageD) + path("M76 84q46 -14 92 0q-10 14 -46 14t-46 -14Z", C.woodD) + ell(122, 56, 9, 9, C.butter);
  s += arm("M94 190Q76 210 82 232") + ell(82, 236, 9, 9, skin) + arm("M150 190Q184 190 192 172") + poly([[172, 134], [226, 128], [230, 164], [176, 170]], C.cream) + path("M172 134L202 152L226 128", "none") + ell(202, 152, 6, 6, C.coral) + ell(190, 170, 9, 9, skin);
  return s;
});
