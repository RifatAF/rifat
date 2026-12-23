// Анимации упражнений пар (временная замена видео, 23.12.2026). Подход как в анимационной студии: кадр = чистая функция времени t.
// Фигура: суставы по прямой кинематике (углы сегментов) или двухзвенной обратной (точка кисти, стопы, колена), плавные переходы
// между ключевыми позами с паузами, реквизит (пол, стена, коврик, теннисный мяч, полотенце, стул), подсветка рабочей зоны.
// Мир: 1 единица ≈ 1 см, пол y = 0, вверх отрицательно, углы экрана: 0 вправо, 90 вниз, -90 вверх, 180 влево.
// Кадр 3:4 стоя и сидя или 4:3 лежа (land), как окно видео в карточке. Камера одна на всю анимацию, по рамке всех кадров.
const L = { tr: 52, nk: 9, hr: 11, ua: 29, fa: 26, th: 43, sh: 41, ft: 19 };
const R = Math.PI / 180, dir = a => [Math.cos(a * R), Math.sin(a * R)], add = (p, a, l) => [p[0] + Math.cos(a * R) * l, p[1] + Math.sin(a * R) * l];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / R;
const lerp = (a, b, k) => a + (b - a) * k, lerpA = (a, b, k) => { let d = ((b - a + 540) % 360) - 180; return a + d * k; };
const ease = k => (1 - Math.cos(Math.PI * k)) / 2;
const PAL = { skin: '#EDBE98', skinF: '#D7A47F', shirt: '#2D4C86', shirtF: '#20386A', pants: '#283447', pantsF: '#1A2433', hair: '#3A2A22', ball: '#D7E04A', seam: '#F7F9E8', prop: '#C9D2E3', towel: '#8EC5F5', mat: '#DDE3F2', glow: '#FF8A3D' };

// двухзвенная обратная кинематика: средний сустав (локоть, колено) так, чтобы конец попал в точку; s = ±1 сторона сгиба
function ik(root, target, a, b, s) {
  const d = Math.min(dist(root, target), a + b - .01), base = ang(root, target);
  const al = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)))) / R;
  const mid = add(root, base + s * al, a); return [mid, add(mid, ang(mid, target), b)];
}
// поза → суставы. view 'side': ближние и дальние конечности почти в одной точке; 'front' (и вид сверху): плечи и бедра разнесены
function joints(p, view) {
  const P = p.p, front = view !== 'side', T = add(P, p.tr, L.tr), perp = dir(p.tr + 90);
  const off = (q, k) => [q[0] + perp[0] * k, q[1] + perp[1] * k];
  const sw = front ? 15 : 2.5, hw = front ? 9 : 2.5;
  const S = [off(add(P, p.tr, L.tr - 5), sw), off(add(P, p.tr, L.tr - 5), -sw)], H = [off(P, hw), off(P, -hw)];
  const head = add(T, p.hd, L.nk + L.hr);
  const limb = (root, i, kind) => { const n = i + 1, la = kind === 'arm' ? L.ua : L.th, lb = kind === 'arm' ? L.fa : L.sh, sc = (p['s' + n] || [1, 1]);
    const tgt = p[(kind === 'arm' ? 'h' : 'a') + n], mid = p[(kind === 'arm' ? 'e' : 'k') + n];
    let m, e;
    if (mid && tgt) { m = mid; e = tgt; }
    else if (mid) { m = mid; e = add(mid, p[(kind === 'arm' ? 'f' : 'sh') + n] ?? 90, lb * sc[1]); }
    else if (tgt) [m, e] = ik(root, tgt, la * sc[0], lb * sc[1], p[(kind === 'arm' ? 'eb' : 'kb') + n] ?? 1);
    else { m = add(root, p[(kind === 'arm' ? 'u' : 't') + n] ?? 90, la); e = add(m, p[(kind === 'arm' ? 'f' : 'sh') + n] ?? 90, lb); }
    return [root, m, e]; };
  const A = [limb(S[0], 0, 'arm'), limb(S[1], 1, 'arm')], G = [limb(H[0], 0, 'leg'), limb(H[1], 1, 'leg')];
  // спереди стопа смотрит на зрителя: короткая; сбоку и сверху во всю длину
  const feet = G.map((g, i) => { const fa = p['ft' + (i + 1)] ?? 0; return view === 'front' ? [g[2], add(g[2], fa, 5)] : [add(g[2], fa + 180, 4), add(g[2], fa, L.ft)]; });
  return { P, T, S, H, head, A, G, feet, hd: p.hd, face: p.face ?? (p.hd + 90), nod: p.nod || 0, ff: !!p.ff };
}
// ключевые позы → поза в момент t. keys: [{ ...поза, go: секунды перехода в нее, hold: пауза }]; цикл замкнут на первую позу
const KEYS = ['p', 'h1', 'h2', 'a1', 'a2', 'e1', 'e2', 'k1', 'k2'];
function poseAt(spec, t) {
  const ks = spec.keys, seg = ks.map(k => (k.go ?? 1.2) + (k.hold ?? .6)), tot = seg.reduce((a, b) => a + b, 0); let u = ((t % tot) + tot) % tot, i = 0;
  while (u >= seg[i]) { u -= seg[i]; i++; }
  const prev = ks[(i - 1 + ks.length) % ks.length], cur = ks[i], go = cur.go ?? 1.2, k = u < go ? ease(u / go) : 1, out = {};
  for (const key of new Set([...Object.keys(prev), ...Object.keys(cur)])) { if (key === 'go' || key === 'hold') continue;
    const a = prev[key] ?? cur[key], b = cur[key] ?? prev[key];
    if (Array.isArray(a)) out[key] = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
    else if (typeof a === 'number') out[key] = KEYS.includes(key) || /^s\d|^nod|^kb|^eb/.test(key) ? lerp(a, b, k) : lerpA(a, b, k);
    else out[key] = k < .5 ? a : b; }
  return { pose: out, tot };
}
// ---------- рисование ----------
const f = n => (Math.round(n * 10) / 10).toString();
function tube(pts, r) { // капсула вдоль точек с переменной толщиной
  const n = pts.length, Lf = [], Rt = [];
  for (let i = 0; i < n; i++) { const a = ang(pts[Math.max(i - 1, 0)], pts[Math.min(i + 1, n - 1)]), no = dir(a + 90);
    Lf.push([pts[i][0] + no[0] * r[i], pts[i][1] + no[1] * r[i]]); Rt.push([pts[i][0] - no[0] * r[i], pts[i][1] - no[1] * r[i]]); }
  // концы: дуга от левого края через кончик к правому (угол убывает)
  const cap = (c, rr, a0) => Array.from({ length: 7 }, (_, j) => add(c, a0 - 180 * j / 6, rr));
  const aE = ang(pts[n - 2], pts[n - 1]), aS = ang(pts[0], pts[1]);
  return 'M' + [...Lf, ...cap(pts[n - 1], r[n - 1], aE + 90), ...Rt.reverse(), ...cap(pts[0], r[0], aS - 90)].map(q => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z';
}
const seg = (a, b, ra, rb) => tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b], [ra, (ra + rb) / 2, rb]);
const circ = (c, r, fill, extra = '') => `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="${f(r)}" fill="${fill}"${extra}/>`;
const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
function drawArm(a, far) { return path(seg(a[0], a[1], 5.2, 4.3), far ? PAL.shirtF : PAL.shirt) + path(seg(a[1], a[2], 4.1, 3.2), far ? PAL.skinF : PAL.skin) + circ(a[2], 4, far ? PAL.skinF : PAL.skin); }
function drawLeg(g, ft, far) { return path(seg(g[0], g[1], 7.6, 5.6), far ? PAL.pantsF : PAL.pants) + path(seg(g[1], g[2], 5.4, 3.6), far ? PAL.pantsF : PAL.pants)
  + path(seg(ft[0], ft[1], 3.6, 2.8), far ? PAL.skinF : PAL.skin); }
function drawTorso(j, view) {
  const front = view !== 'side', a = ang(j.P, j.T), w0 = front ? 14 : 10.5, w1 = front ? 17 : 12;
  const pts = Array.from({ length: 5 }, (_, i) => [lerp(j.P[0], j.T[0], i / 4), lerp(j.P[1], j.T[1], i / 4)]);
  const neckTop = add(j.T, j.hd, L.nk + 2);
  return path(seg(j.T, neckTop, 4.6, 4.2), PAL.skin) + path(tube(pts, pts.map((_, i) => lerp(w0, w1, i / 4))), PAL.shirt)
    + path(seg(add(j.P, a + 180, 2), add(j.P, a, 10), front ? 15 : 11.5, front ? 14 : 11), PAL.pants);
}
function drawHead(j) {
  if (j.top) return circ(add(j.head, j.hd + 90, 9), 3, PAL.skin) + circ(add(j.head, j.hd - 90, 9), 3, PAL.skin) + circ(j.head, L.hr, PAL.hair);
  const c = j.head, fa = j.face + j.nod, hairA = fa + 180;
  const cap = (a0, a1, r = L.hr) => 'M' + Array.from({ length: 9 }, (_, i) => add(c, lerp(a0, a1, i / 8), r)).map(q => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z';
  if (j.ff) { const up = j.hd; return circ(c, L.hr, PAL.skin) + path(cap(up - 95, up + 95), PAL.hair)
    + circ(add(add(c, up + 180, 2.5), up + 90, 3.8), 1.2, '#2B211C') + circ(add(add(c, up + 180, 2.5), up - 90, 3.8), 1.2, '#2B211C'); }
  const back = add(c, hairA, 2.2), nose = add(c, fa, 10.6), eye = add(add(c, fa, 6.2), fa - 90, 2.4);
  return circ(back, L.hr, PAL.hair) + circ(c, L.hr - .6, PAL.skin)
    + path(cap(hairA - 80, hairA + 80), PAL.hair)
    + circ(nose, 2.2, PAL.skin) + circ(eye, 1.15, '#2B211C');
}
function ball(c) { const r = 4.6; return circ(c, r, PAL.ball) + `<path d="M${f(c[0] - r * .7)} ${f(c[1] - r * .7)}Q${f(c[0] + r * .2)} ${f(c[1])} ${f(c[0] - r * .7)} ${f(c[1] + r * .7)}M${f(c[0] + r * .7)} ${f(c[1] - r * .7)}Q${f(c[0] - r * .2)} ${f(c[1])} ${f(c[0] + r * .7)} ${f(c[1] + r * .7)}" stroke="${PAL.seam}" stroke-width="1" fill="none"/>`; }
function drawProp(pr, j, front) {
  if (pr.t === 'ball') return ball(typeof pr.at === 'function' ? pr.at(j) : pr.at);
  if (pr.t === 'wall') return `<rect x="${f(pr.x - (pr.side < 0 ? 40 : 0))}" y="-400" width="40" height="400" fill="${PAL.prop}" opacity=".55"/><path d="M${f(pr.x)} -400V0" stroke="${PAL.prop}" stroke-width="2.5"/>`;
  if (pr.t === 'towel') return `<rect x="${f(pr.at[0])}" y="${f(pr.at[1])}" width="${f(pr.w)}" height="${f(pr.h || 4)}" rx="2" fill="${PAL.towel}"/>`;
  if (pr.t === 'chair') return `<path d="M${f(pr.x - 22)} ${f(-pr.h)}H${f(pr.x + 22)}M${f(pr.x - 19)} ${f(-pr.h)}V0M${f(pr.x + 19)} ${f(-pr.h)}V0" stroke="${PAL.prop}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  return '';
}
const GLOW = { pelvis: j => j.P, glute: j => add(j.P, ang(j.P, j.T) + 90 * (j.gs || 1), 8), chest: j => [lerp(j.P[0], j.T[0], .78), lerp(j.P[1], j.T[1], .78)],
  upperback: j => [lerp(j.P[0], j.T[0], .8), lerp(j.P[1], j.T[1], .8)], lowback: j => [lerp(j.P[0], j.T[0], .25), lerp(j.P[1], j.T[1], .25)], core: j => [lerp(j.P[0], j.T[0], .3), lerp(j.P[1], j.T[1], .3)],
  neck: j => add(j.T, j.hd, 5), thigh1: j => [lerp(j.G[0][0][0], j.G[0][1][0], .5), lerp(j.G[0][0][1], j.G[0][1][1], .5)], hip1: j => j.G[0][0], hip2: j => j.G[1][0],
  thigh2: j => [lerp(j.G[1][0][0], j.G[1][1][0], .5), lerp(j.G[1][0][1], j.G[1][1][1], .5)], shoulder1: j => j.S[0], shoulder2: j => j.S[1] };
/** Кадр анимации t (секунды) как SVG 9:16. */
export const motionSize = id => (MOTION[id] || {}).land ? [400, 300] : [300, 400];
export function motionSvg(id, t = 0, { w, h } = {}) {
  const spec = MOTION[id]; if (!spec) return ''; if (!w) [w, h] = motionSize(id);
  const view = spec.view || 'side', top = view === 'top', cam = camera(spec, w, h), { pose } = poseAt(spec, t), j = joints(pose, view); j.gs = spec.gs; j.top = top;
  const g = spec.glow ? (Array.isArray(spec.glow) ? spec.glow : [spec.glow]).map(k => GLOW[k] ? GLOW[k](j) : null).filter(Boolean) : [];
  const pulse = .55 + .45 * Math.sin(t * 2.6);
  const props = spec.props || [], under = props.filter(p => p.under).map(p => drawProp(p, j)).join(''), over = props.filter(p => !p.under).map(p => drawProp(p, j)).join('');
  const floorY = top ? null : 0, fig = view === 'side'
    ? drawArm(j.A[1], 1) + drawLeg(j.G[1], j.feet[1], 1) + under + drawTorso(j, view) + drawLeg(j.G[0], j.feet[0], 0) + drawHead(j) + drawArm(j.A[0], 0)
    : under + drawLeg(j.G[1], j.feet[1], 1) + drawLeg(j.G[0], j.feet[0], 0) + drawArm(j.A[1], 1) + drawArm(j.A[0], 0) + drawTorso(j, view) + drawHead(j);
  const glow = g.map(c => `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="15" fill="url(#mg${id})" opacity="${f(pulse)}"/>`).join('');
  const shadow = top ? '' : `<ellipse cx="${f(j.P[0] + (spec.shx || 0))}" cy="1.5" rx="${spec.shr || 38}" ry="2.6" fill="rgba(20,30,50,.12)"/>`;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Анимация упражнения" style="display:block">
<defs><linearGradient id="mb${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6F7FB"/><stop offset="1" stop-color="#E9ECF4"/></linearGradient>
<radialGradient id="mg${id}"><stop offset="0" stop-color="${PAL.glow}" stop-opacity=".75"/><stop offset=".6" stop-color="${PAL.glow}" stop-opacity=".25"/><stop offset="1" stop-color="${PAL.glow}" stop-opacity="0"/></radialGradient></defs>
<rect width="${w}" height="${h}" fill="url(#mb${id})"/>
<g transform="translate(${f(cam.x)} ${f(cam.y)}) scale(${f(cam.s)})">
${top ? `<rect x="${f(cam.bx0 - 20)}" y="${f(cam.by0 - 14)}" width="${f(cam.bx1 - cam.bx0 + 40)}" height="${f(cam.by1 - cam.by0 + 28)}" rx="10" fill="${PAL.mat}"/>` : `<rect x="-400" y="0" width="800" height="300" fill="#DCE1EC"/><path d="M-400 0H400" stroke="#C3CADB" stroke-width="1.2"/>${spec.mat ? `<rect x="${spec.mat[0]}" y="-2" width="${spec.mat[1] - spec.mat[0]}" height="3" rx="1.5" fill="${PAL.mat}"/>` : ''}`}
${shadow}${props.filter(p => p.back).map(p => drawProp(p, j)).join('')}${fig}${over}${glow}</g></svg>`;
}
// камера по рамке всех кадров: точки суставов и реквизита, низ (пол) на 72% кадра
const CAMS = {};
function camera(spec, w, h) {
  const key = spec.id + w + 'x' + h; if (CAMS[key]) return CAMS[key];
  const { tot } = poseAt(spec, 0), pts = [];
  for (let i = 0; i < 24; i++) { const j = joints(poseAt(spec, tot * i / 24).pose, spec.view || 'side');
    pts.push(j.P, j.T, ...j.S, ...j.H, ...j.A.flat(), ...j.G.flat(), ...j.feet.flat(), add(j.head, -90, L.hr), add(j.head, 90, L.hr), add(j.head, 0, L.hr), add(j.head, 180, L.hr)); }
  for (const pr of spec.props || []) if (pr.t === 'ball' && Array.isArray(pr.at)) pts.push(pr.at);
  let bx0 = Math.min(...pts.map(p => p[0])), bx1 = Math.max(...pts.map(p => p[0])), by0 = Math.min(...pts.map(p => p[1])), by1 = Math.max(...pts.map(p => p[1]));
  const top = spec.view === 'top'; if (!top) by1 = Math.max(by1, 0);
  const pad = 14, s = Math.min((w - 2 * pad) / (bx1 - bx0 + 16), (h * .76) / (by1 - by0 + 12), spec.zoom || 3.2);
  const cx = (bx0 + bx1) / 2, x = w / 2 - cx * s, y = top ? h * .5 - ((by0 + by1) / 2) * s : h * (spec.land ? .8 : .88) - by1 * s;
  return (CAMS[key] = { x, y, s, bx0, bx1, by0, by1 });
}
export const motionLength = id => MOTION[id] ? poseAt(MOTION[id], 0).tot : 0;
export const hasMotion = id => !!MOTION[id];
/** Запуск в контейнере: рисует кадры, пока контейнер на экране; prefers-reduced-motion: один кадр конца движения. */
export function mountMotion(el, id) {
  if (!el || !MOTION[id] || typeof window === 'undefined') return () => {};
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; let raf = 0, on = false, t0 = performance.now();
  const draw = () => { el.innerHTML = motionSvg(id, (performance.now() - t0) / 1000); if (on) raf = requestAnimationFrame(draw); };
  if (still) { el.innerHTML = motionSvg(id, (MOTION[id].still ?? 1.6)); return () => {}; }
  el.innerHTML = motionSvg(id, 0);
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const e of es) { if (e.isIntersecting && !on) { on = true; raf = requestAnimationFrame(draw); } else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); } } }) : null;
  if (io) io.observe(el); else { on = true; raf = requestAnimationFrame(draw); }
  return () => { on = false; cancelAnimationFrame(raf); if (io) io.disconnect(); };
}

// ---------- упражнения ----------
// лежа на спине: голова слева, таз в (0,-11); на животе так же, лицо вниз
const SUP = { p: [0, -11], tr: 180, hd: 180, face: -90 }, PRN = { p: [0, -11], tr: 180, hd: 181, face: 90 };
const KNEES = { a1: [44, -6], a2: [46, -6], kb1: -1, kb2: -1, ft1: 0, ft2: 0 };
const STAND = { p: [0, -91], tr: -90, hd: -90, face: 0, a1: [3, -6], a2: [-1, -6], kb1: 1, kb2: 1, ft1: 0, ft2: 0, h1: [5, -85], h2: [0, -85], eb1: -1, eb2: -1 };
export const MOTION = {
  glute_bridge: { land: 1, view: 'side', glow: 'glute', gs: 1, mat: [-90, 70], still: 2.2, keys: [
    { ...SUP, ...KNEES, h1: [9, -4], h2: [7, -4], eb1: -1, eb2: -1, go: 1.4, hold: .7 },
    { ...SUP, ...KNEES, p: [0, -40], tr: 151, hd: 176, h1: [9, -4], h2: [7, -4], eb1: -1, eb2: -1, go: 1.4, hold: 1.4 }] },
  y_prone: { land: 1, view: 'side', glow: 'upperback', mat: [-125, 100], still: 2.0, props: [{ t: 'towel', at: [-84, -4], w: 22, h: 4, under: false, back: true }], keys: [
    { ...PRN, h1: [-108, -5], h2: [-106, -5], eb1: -1, eb2: -1, a1: [83, -6], a2: [83, -6], kb1: 1, kb2: 1, ft1: 12, ft2: 12, go: 1.3, hold: .6 },
    { ...PRN, tr: 182, h1: [-104, -32], h2: [-102, -32], eb1: -1, eb2: -1, a1: [83, -6], a2: [83, -6], kb1: 1, kb2: 1, ft1: 12, ft2: 12, go: 1.3, hold: 1.6 }] },
  chin_nod_wall: { view: 'side', glow: 'neck', zoom: 3.2, still: 1.8, props: [{ t: 'wall', x: -15, side: -1, back: true }], keys: [
    { ...STAND, nod: 0, go: 1.3, hold: .8 }, { ...STAND, nod: 24, hd: -93, go: 1.3, hold: 2.2 }] },
  ball_pec: { view: 'side', glow: 'chest', still: 2.0, props: [{ t: 'wall', x: 22.5, side: 1, back: true }, { t: 'ball', at: [17.8, -129] }], keys: [
    { ...STAND, p: [-1, -91], tr: -88, h1: [6, -90], eb1: -1, go: 1.8, hold: .3 }, { ...STAND, p: [-1, -91], tr: -88, h1: [14, -176], eb1: -1, go: 1.8, hold: .3 }] },
  pec_wall_stretch: { view: 'side', glow: 'chest', still: 2.0, props: [{ t: 'wall', x: -34, side: -1, back: true }], keys: [
    { ...STAND, p: [-2, -91], a1: [22, -6], a2: [-16, -6], h1: [-31, -164], eb1: -1, go: 1.4, hold: .6 },
    { ...STAND, p: [9, -90], tr: -84, a1: [22, -6], a2: [-16, -6], h1: [-31, -164], eb1: -1, go: 1.4, hold: 2 }] },
  ball_skull: { land: 1, view: 'side', glow: 'neck', mat: [-100, 70], still: 1.0, props: [{ t: 'ball', at: [-63, -4.6], back: true }], keys: [
    { ...SUP, ...KNEES, p: [0, -11], tr: 181, hd: 182, h1: [9, -4], h2: [7, -4], eb1: -1, eb2: -1, nod: -12, go: 1.4, hold: .2 },
    { ...SUP, ...KNEES, p: [0, -11], tr: 181, hd: 182, h1: [9, -4], h2: [7, -4], eb1: -1, eb2: -1, nod: 14, go: 1.4, hold: .2 }] },
  upper_trap_stretch: { view: 'front', glow: 'shoulder2', still: 2.0, props: [{ t: 'chair', x: 0, h: 44, back: true }], keys: [
    { p: [0, -50], tr: -90, hd: -90, ff: 1, h1: [-26, -44], eb1: 1, h2: [16, -52], eb2: -1, k1: [-10, -46], a1: [-12, -6], k2: [10, -46], a2: [12, -6], s1: [1, 1], ft1: 90, ft2: 90, go: 1.4, hold: .6 },
    { p: [0, -50], tr: -90, hd: -63, ff: 1, h1: [-26, -44], eb1: 1, h2: [16, -52], eb2: -1, k1: [-10, -46], a1: [-12, -6], k2: [10, -46], a2: [12, -6], ft1: 90, ft2: 90, go: 1.6, hold: 2 }] },
  ball_quad: { land: 1, view: 'side', glow: 'thigh1', mat: [-130, 110], still: 1.4, props: [{ t: 'ball', at: [34, -4.6], back: false, under: true }], keys: [
    { ...PRN, p: [-14, -16], tr: 190, hd: 196, face: 90, h1: [-78, -4], h2: [-76, -4], eb1: -1, eb2: -1, a1: [70, -13], a2: [70, -6], kb1: 1, kb2: 1, ft1: 16, ft2: 14, go: 2, hold: .3 },
    { ...PRN, p: [8, -16], tr: 190, hd: 196, face: 90, h1: [-56, -4], h2: [-54, -4], eb1: -1, eb2: -1, a1: [92, -13], a2: [92, -6], kb1: 1, kb2: 1, ft1: 16, ft2: 14, go: 2, hold: .3 }] },
  hip_flexor_stretch: { view: 'side', glow: 'hip2', still: 2.0, props: [{ t: 'towel', at: [-14, -3], w: 18, h: 3, back: true }], keys: [
    { p: [-4, -49], tr: -92, hd: -90, face: 0, a1: [34, -6], kb1: -1, ft1: 0, k2: [-6, -6], sh2: 178, ft2: 178, h1: [24, -50], h2: [22, -52], eb1: -1, eb2: -1, go: 1.4, hold: .6 },
    { p: [8, -47], tr: -93, hd: -90, face: 0, a1: [34, -6], kb1: -1, ft1: 0, k2: [-6, -6], sh2: 178, ft2: 178, h1: [33, -50], h2: [31, -52], eb1: -1, eb2: -1, go: 1.6, hold: 2.2 }] },
  butterfly: { land: 1, view: 'front', glow: ['thigh1', 'thigh2'], still: 2.0, keys: [
    { p: [0, -12], tr: -90, hd: -90, ff: 1, k1: [-38, -22], a1: [-4, -6], k2: [38, -22], a2: [4, -6], ft1: 90, ft2: 90, h1: [-34, -27], h2: [34, -27], eb1: 1, eb2: -1, go: 1.4, hold: .4 },
    { p: [0, -12], tr: -90, hd: -90, ff: 1, k1: [-42, -12], a1: [-4, -6], k2: [42, -12], a2: [4, -6], ft1: 90, ft2: 90, h1: [-38, -17], h2: [38, -17], eb1: 1, eb2: -1, go: 1.4, hold: 1.8 }] },
  clamshell: { land: 1, view: 'side', glow: 'hip1', gs: -1, mat: [-120, 60], still: 1.9, keys: [
    { p: [0, -16], tr: 180, hd: 186, ff: 1, h2: [-104, -6], eb2: 1, h1: [-12, -28], eb1: -1, k1: [33, -10], a1: [8, -12], k2: [33, -7], a2: [8, -7], ft1: 180, ft2: 180, go: 1.2, hold: .5 },
    { p: [0, -16], tr: 180, hd: 186, ff: 1, h2: [-104, -6], eb2: 1, h1: [-12, -28], eb1: -1, k1: [24, -38], a1: [8, -12], k2: [33, -7], a2: [8, -7], ft1: 180, ft2: 180, go: 1.2, hold: 1.2 }] },
  ball_adductor: { land: 1, view: 'top', glow: 'thigh1', still: 1.4, props: [{ t: 'ball', at: [20, 27] }], keys: [
    { p: [-6, 0], tr: 180, hd: 180, ff: 0, face: 180, h1: [-80, -7], h2: [-80, 7], eb1: 1, eb2: -1, k1: [24, 38], a1: [8, 56], k2: [36, -12], a2: [76, -12], ft1: 0, ft2: 0, go: 1.8, hold: .3 },
    { p: [6, 0], tr: 180, hd: 180, ff: 0, face: 180, h1: [-68, -7], h2: [-68, 7], eb1: 1, eb2: -1, k1: [36, 38], a1: [20, 56], k2: [48, -12], a2: [88, -12], ft1: 0, ft2: 0, go: 1.8, hold: .3 }] },
  ball_low_back: { land: 1, view: 'side', glow: 'lowback', mat: [-100, 70], still: 1.6, props: [{ t: 'ball', at: [-16, -4.6], back: true }], keys: [
    { ...SUP, ...KNEES, p: [0, -12], tr: 181, k1: [26, -36], k2: [27, -38], h1: [9, -4], h2: [7, -4], eb1: -1, eb2: -1, go: 1.6, hold: .4 },
    { ...SUP, ...KNEES, p: [0, -12], tr: 181, k1: [38, -22], k2: [39, -27], h1: [9, -4], h2: [7, -4], eb1: -1, eb2: -1, go: 1.6, hold: .4 }] },
  knees_to_chest: { land: 1, view: 'side', glow: 'lowback', mat: [-100, 50], still: 2.0, keys: [
    { ...SUP, p: [0, -12], tr: 180, k1: [4, -52], a1: [34, -46], k2: [6, -50], a2: [36, -44], ft1: -10, ft2: -10, h1: [16, -40], h2: [14, -38], eb1: 1, eb2: 1, go: 1.4, hold: .5 },
    { ...SUP, p: [2, -14], tr: 176, k1: [-12, -52], a1: [16, -54], k2: [-10, -50], a2: [18, -52], ft1: -20, ft2: -20, h1: [0, -42], h2: [-2, -40], eb1: 1, eb2: 1, go: 1.4, hold: 1.8 }] },
  dead_bug: { land: 1, view: 'side', glow: 'core', mat: [-130, 100], still: 1.8, keys: [
    { ...SUP, k1: [2, -53], a1: [42, -53], k2: [-1, -53], a2: [39, -53], kb1: -1, kb2: -1, ft1: -60, ft2: -60, h1: [-52, -66], h2: [-50, -66], eb1: 1, eb2: 1, go: 1.3, hold: .4 },
    { ...SUP, k1: [2, -53], a1: [42, -53], k2: [42, -15], a2: [80, -16], kb2: -1, ft1: -60, ft2: -20, h1: [-106, -12], h2: [-50, -66], eb1: 1, eb2: 1, go: 1.6, hold: .8 },
    { ...SUP, k1: [2, -53], a1: [42, -53], k2: [-1, -53], a2: [39, -53], kb1: -1, kb2: -1, ft1: -60, ft2: -60, h1: [-52, -66], h2: [-50, -66], eb1: 1, eb2: 1, go: 1.6, hold: .4 },
    { ...SUP, k1: [44, -15], a1: [82, -16], k2: [-1, -53], a2: [39, -53], kb1: -1, ft1: -20, ft2: -60, h1: [-52, -66], h2: [-104, -12], eb1: 1, eb2: 1, go: 1.6, hold: .8 }] },
};
for (const [id, s] of Object.entries(MOTION)) s.id = id;
