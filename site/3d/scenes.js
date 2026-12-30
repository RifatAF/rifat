// Сценарий: что делает фигура и камера на каждом экране. Без DOM, поэтому кадры можно отрисовать и вне браузера.
import { v3, solve, boneAt, curve, camera } from './engine.js';
export const PAIN = [1, .40, .13], CAUSE = [.12, .80, .98], PAIN_L = [.98, .36, .08], CAUSE_L = [0, .62, .74];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, D = Math.PI / 180;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
/* узлы в позе покоя: место и радиус подсветки */
const N = {
  neck: { p: [0, 7.2, -.1], r: 1.05 }, mid: { p: [0, 4.7, -1.0], r: 1.8 }, low: { p: [.2, 2.7, -.75], r: 1.25 },
  thighL: { p: [1.15, -1.5, -.7], r: 2.0 }, thighR: { p: [-1.15, -1.5, -.7], r: 2.0 },
  knee: { p: [1.38, -3.35, .25], r: .85 }, foot: { p: [1.55, -7.75, .5], r: 1.15 }, hip: { p: [1.45, .5, -.1], r: 1.4 },
};
/* якоря подписей и цепочек: кость и смещение */
export const A = {
  neck: ['neck02', [0, 0, -.38]], mid: ['spine02', [0, .3, -.8]], low: ['spine05', [.2, 1.45, -.95]], thigh: ['upperleg01.R', [-.1, -2.3, -1.05]],
  knee: ['lowerleg01.L', [0, .1, .5]], foot: ['foot.L', [.1, -.35, .9]], hip: ['upperleg01.L', [.75, .35, .1]],
};
const PICK = {
  neck: { pain: 'neck', cause: ['mid', 'mid'], chains: [[A.neck, ['neck01', [0, 0, -.62]], ['spine01', [0, .4, -.78]], A.mid]] },
  back: { pain: 'low', cause: ['thighL', 'thighR'], chains: [-1, 1].map(s => [['spine05', [.12 * s, 1.45, -.92]], ['root', [.45 * s, .1, -1.1]], ['upperleg01.' + (s < 0 ? 'R' : 'L'), [0, -.9, -1.2]], ['upperleg01.' + (s < 0 ? 'R' : 'L'), [0, -2.4, -1.05]]]) },
  knee: { pain: 'knee', cause: ['foot', 'hip'], chains: [[A.knee, ['lowerleg01.L', [0, -2, .35]], ['foot.L', [0, .3, .3]], A.foot], [A.knee, ['upperleg01.L', [.1, -2.2, .75]], A.hip]] },
};
/* кадр: цель камеры и размер того, что должно влезть в отведённое место (в единицах) */
const F = (az, el, d, tg, w, h) => ({ az: az * D, el: el * D, d, tg, w, h });
const clip = (n, t) => ({ clip: n, t });
/* Камера: одна непрерывная орбита. az всё время идёт в одну сторону, поэтому поворот нигде не замирает. */
export const CAM = {
  hero: { neck: m => m ? F(-222, 6, 42, [0, 11.3, 0], 8.4, 13.6) : F(-222, 6, 42, [0, 10.9, 0], 9, 14.8), back: m => m ? F(-218, 6, 42, [0, 11.3, 0], 8.4, 13.6) : F(-218, 6, 42, [0, 10.9, 0], 9, 14.8), knee: m => m ? F(-236, 6, 42, [0, 10.7, 0], 8.4, 13.6) : F(-236, 6, 42, [0, 10.3, 0], 9, 14.8) },
  day: { neck: m => F(-293, 6, 40, [0, 7.0, 2.2], m ? 10.4 : 11.6, m ? 13 : 14.2), back: m => F(-262, 6, 40, [0, 6.6, 1.9], m ? 10.4 : 11.6, m ? 13 : 14.2), knee: m => F(-305, 5, 40, [0, 7.3, .4], 9.6, m ? 14 : 15.4) },
  why: { neck: m => m ? F(-500, 16, 26, [0, 10.0, .9], 7.8, 8.8) : F(-500, 16, 26, [0, 9.9, 1], 9.2, 10.2), back: m => m ? F(-515, 6, 30, [0, 8.1, 0], 6, 8) : F(-515, 6, 30, [0, 7.8, 0], 7, 9.4), knee: m => m ? F(-332, 8, 32, [.6, 4.9, .3], 7, 10.4) : F(-332, 8, 32, [.6, 4.9, .3], 8, 11) },
  move: { neck: m => F(-540, 5, 42, [0, 12.0, -1.5], 10.2, m ? 14.6 : 15.8), back: m => F(-602, 5, 42, [0, 8.7, .7], 10.4, m ? 17.6 : 18.4), knee: m => F(-402, 5, 42, [0, 8.7, .4], 10.4, m ? 17.6 : 18.4) },
  pairs: { any: m => F(-668, 5, 44, [0, 8.75, 0], m ? 8.6 : 9.6, 18.6) },
  first: { any: m => F(-90, m ? 9 : 7, 70, [0, 8.6, 0], 8, m ? 19 : 18.4) },
  price: { any: m => m ? F(-136, 5, 44, [0, 12.4, 0], 6.6, 11) : F(-140, 5, 44, [0, 9.2, 0], 8, 18.2) },
};
/* Что делает фигура. u идёт линейно, на своём экране u = .5, до и после движение не прерывается. */
const wave = u => .5 - .5 * Math.cos((u - .12) * Math.PI * 3.4);
export const ACT = {
  hero: { any: u => ({ pose: clip('stand', 0), k: [1, .85], chain: 1 }) },
  day: { any: u => { const g = smooth((u - .22) / .6); return { pose: clip('desk', g), k: [.35 + .65 * g, 0], desk: 1, floor: 1 }; }, knee: u => { const g = smooth((u - .15) / .6); return { pose: clip('squat', g), k: [.35 + .65 * g, 0], floor: 1 }; } },
  why: { any: u => ({ pose: clip('desk', 1), k: [1, smooth((u - .22) * 3.6)], chain: smooth((u - .22) * 3.6) }), back: u => ({ pose: clip('hinge', .12 * wave(u)), k: [1, smooth((u - .22) * 3.6)], chain: smooth((u - .22) * 3.6) }), knee: u => ({ pose: clip('squat', .22 + .22 * wave(u)), k: [1, smooth((u - .22) * 3.6)], chain: smooth((u - .22) * 3.6) }) },
  move: { neck: u => ({ pose: clip('wall', wave(u)), k: [0, 1], light: 1 }), back: u => ({ pose: clip('hinge', wave(u)), k: [0, 1], light: 1 }), knee: u => ({ pose: clip('squat', wave(u)), k: [0, 1], light: 1 }) },
  pairs: { any: u => ({ pose: { clip: 'walk', t: u * 2, loop: 1 }, k: [1, 1], light: 1, floor: 1, three: 1 }) },
  first: { any: (u, z) => ({ pose: { clip: 'walk', t: z / 10.4 + 8, loop: 1 }, z, k: [0, 0], light: 1, steps: 1 }) },
  price: { any: (u, z) => ({ pose: clip('stand', 0), z, k: [0, 0], floor: 1, spine: 1 }) },
};
export const hasPicks = n => !CAM[n].any;
/* ключ камеры для экрана: вписать нужный кусок тела в отведённую рамку */
export function camKey(name, pick, m, box) {
  const f = (CAM[name][pick] || CAM[name].any)(m), up = Math.max(f.w / box.w, f.h / box.h);
  return [f.az, f.el, f.d, ...f.tg, Math.log(up), box.x + box.w / 2, box.y + box.h / 2];
}
/* монотонный кубический сплайн: проходит через ключи без остановок и без выбросов */
export function spline(X, Y) {
  const n = X.length, D = [], M = [];
  for (let i = 0; i < n - 1; i++) D.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) M.push(i === 0 ? D[0] : i === n - 1 ? D[n - 2] : D[i - 1] * D[i] <= 0 ? 0 : 3 * (X[i + 1] - X[i - 1]) / ((2 * X[i + 1] - X[i] - X[i - 1]) / D[i - 1] + (X[i + 1] + X[i] - 2 * X[i - 1]) / D[i]));
  return x => {
    if (x <= X[0]) return Y[0] + M[0] * (x - X[0]) * .0; if (x >= X[n - 1]) return Y[n - 1];
    let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h * M[i] + (-2 * t3 + 3 * t2) * Y[i + 1] + (t3 - t2) * h * M[i + 1];
  };
}
/* состояние сцены числами: их можно смешивать и сглаживать */
export function stateOf(rig, name, pick, u, key, z = 0) {
  const def = ACT[name], o = (def[pick] || def.any)(u, z);
  const C = rig.clips[o.pose.clip], n = C.length, x = o.pose.loop ? ((o.pose.t % 1) + 1) % 1 * n : clamp(o.pose.t) * (n - 1), i = Math.min(Math.floor(x), n - 1), a = C[i], b = C[o.pose.loop ? (i + 1) % n : Math.min(i + 1, n - 1)], t = x - i, q = new Float32Array(a.q.length);
  for (let k = 0; k < q.length; k += 4) { let d = 0; for (let j = 0; j < 4; j++) d += a.q[k + j] * b.q[k + j]; const s = d < 0 ? -1 : 1; for (let j = 0; j < 4; j++) q[k + j] = a.q[k + j] * (1 - t) + b.q[k + j] * s * t; }
  const foot = v3.mix(a.foot, b.foot, t); foot[2] += o.z || 0;
  const L = o.light || 0, P = PICK[pick], slot = (nn, c, k) => ({ p: N[nn].p.slice(), r: N[nn].r, c: c.slice(), k });
  const hot = o.three ? ['neck', 'low', 'knee'].map(nn => slot(nn, PAIN_L, 1)) : [slot(P.pain, L ? PAIN_L : PAIN, o.k[0]), slot(P.cause[0], L ? CAUSE_L : CAUSE, o.k[1]), slot(P.cause[1], L ? CAUSE_L : CAUSE, P.cause[1] === P.cause[0] ? 0 : o.k[1])];
  if (o.three) hot[1].p = [.75, 2.6, -.5];
  return { q, foot, az: key[0], el: key[1], d: key[2], tg: [key[3], key[4], key[5]], up: key[6], cx: key[7], cy: key[8], hot, light: L, desk: o.desk || 0, floor: o.floor || 0, steps: o.steps || 0, spine: o.spine || 0, chain: o.chain || 0, z: o.z || 0 };
}
const lerpTo = (a, b, t) => { for (const k in a) { const x = a[k], y = b[k]; if (typeof x === 'number') a[k] = x + (y - x) * t; else if (Array.isArray(x) && typeof x[0] === 'object') x.forEach((h, i) => lerpTo(h, y[i], t)); else for (let i = 0; i < x.length; i++) x[i] += (y[i] - x[i]) * t; } };
export const approach = (a, b, t) => {
  /* кватернионы: берём ближний знак и нормируем */
  for (let k = 0; k < a.q.length; k += 4) { let d = 0; for (let j = 0; j < 4; j++) d += a.q[k + j] * b.q[k + j]; if (d < 0) for (let j = 0; j < 4; j++) b.q[k + j] *= -1; }
  lerpTo(a, b, t); for (let k = 0; k < a.q.length; k += 4) { const l = Math.hypot(a.q[k], a.q[k + 1], a.q[k + 2], a.q[k + 3]) || 1; for (let j = 0; j < 4; j++) a.q[k + j] /= l; }
  return a;
};
/* ---- реквизит ---- */
const box = (a, b) => { const [x0, y0, z0] = a, [x1, y1, z1] = b, c = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]; return [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7].flatMap(i => c[i]); };
const quad = (a, b, c, d) => [a, b, b, c, c, d, d, a].flat();
const DESK = [...box([-3.6, 7.15, 3.1], [3.6, 7.4, 7.4]), -3.4, 0, 7.1, -3.4, 7.15, 7.1, 3.4, 0, 7.1, 3.4, 7.15, 7.1, -3.4, 0, 3.4, -3.4, 7.15, 3.4, 3.4, 0, 3.4, 3.4, 7.15, 3.4, ...box([-1.7, 7.4, 3.7], [1.7, 7.52, 5.9]), ...box([-2, 4.05, -2], [2, 4.3, 2]), 0, 0, 0, 0, 4.05, 0, -1.6, 0, -1.6, 1.6, 0, 1.6, 1.6, 0, -1.6, -1.6, 0, 1.6];
const SCREEN = quad([-1.7, 7.5, 5.9], [1.7, 7.5, 5.9], [1.7, 9.7, 6.6], [-1.7, 9.7, 6.6]);
const RINGS = []; for (let r = .8; r < 10; r += .75) { const n = Math.round(r * 2 * Math.PI / .7); for (let i = 0; i < n; i++) RINGS.push([Math.cos(i / n * 6.2832) * r, Math.sin(i / n * 6.2832) * r, Math.pow(1 - r / 10, 1.4)]); }
/* из состояния собрать кадр для движка */
export function frameOf(rig, W3, s, pick, Wpx, Hpx, time) {
  solve(rig, s.q, s.foot, W3);
  const cam = camera({ az: s.az, el: s.el, d: s.d, tg: s.tg, up: Math.exp(s.up), cx: s.cx, cy: s.cy }, Wpx, Hpx), at = a => boneAt(rig, W3, a[0], a[1]), L = s.light, P = PICK[pick];
  const floor = [], chain = [], halo = [], dc = v3.mix([.4, .85, .95], [0, .42, .52], L);
  if (s.floor > .02) for (const [x, z, a] of RINGS) floor.push(x, 0, z + s.desk * 1.8, .055, ...dc, .5 * a * s.floor);
  if (s.steps > .02) for (let i = -3; i < 7; i++) for (const sd of [1, -1]) {
    const z0 = i * 10.4 + (sd < 0 ? 5.2 : 0) + 2.75 + .45, age = s.z + 1.2 - z0; if (age < 0) continue; const k = s.steps * clamp(age / 1.5) * clamp(1.25 - age / 42);
    for (let a = 0; a < 26; a++) { const t = a / 26 * 6.2832; floor.push(sd * .72 + Math.cos(t) * .42, 0, z0 + Math.sin(t) * 1.15, .14, 0, .47, .55, .95 * k); }
  }
  if (s.chain > .02) for (const c of P.chains) {
    const n = 44, k = s.chain; curve(c.map(at), n).forEach((p, i) => { const t = i / (n - 1), pulse = Math.pow(Math.max(0, Math.cos((t - time * .28) * 6.2832 * 1.5)), 10), col = t < .5 ? v3.mix(PAIN, [1, .93, .82], t * 2) : v3.mix([1, .93, .82], CAUSE, t * 2 - 1); chain.push(...p, .085 * (1 + 1.1 * pulse), ...col, clamp((k * 1.2 - t) * 6) * .95); });
  }
  if (s.spine > .02) curve([['head', [0, .4, -.3]], ['neck01', [0, 0, -.4]], ['spine01', [0, 0, -.5]], ['spine03', [0, 0, -.4]], ['root', [0, 0, -.3]]].map(at), 64).forEach((p, i) => { const pulse = Math.pow(Math.max(0, Math.cos((i / 64 - time * .16) * 6.2832)), 14); chain.push(...p, .1 * (1 + .8 * pulse), ...CAUSE, .9 * s.spine); });
  const dk = 1 - L, g = (a, sz, c, k) => { if (k > .02) halo.push(...at(a), sz, ...c, k); };
  g(A[P.pain], 3.4, [1, .36, .1], .46 * dk * s.hot[0].k); g(P.cause[0] === 'thighL' ? A.thigh : A[P.cause[0]], 4.2, [.1, .7, .9], .28 * dk * s.hot[1].k); if (pick === 'knee') g(A.hip, 3.4, [.1, .7, .9], .24 * dk * s.hot[1].k);
  if (s.desk > .02) halo.push(0, 9.2, 5.6, 5, .12, .5, .6, .22 * s.desk);
  return { cam, world: W3, hot: s.hot, light: L, floor, chain, halo, lines: [{ l: DESK, c: [.36, .72, .80, .7 * s.desk] }, { l: SCREEN, c: [.5, .95, 1, s.desk] }], at };
}
