// Страница: прокрутка → состояние сцены → кадр. Без WebGL остаётся обычный лендинг с картинками.
import { createEngine, project } from './engine.js';
import { stateOf, camKey, spline, approach, frameOf, smooth, hasPicks, A } from './scenes.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement;
const mq = matchMedia('(max-width:819px)'), still = matchMedia('(prefers-reduced-motion:reduce)'), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const back = 'Массаж и мази работают там, где болит. А нагрузка пришла из соседнего звена, поэтому боль возвращается.';
const T = {
  neck: { day: 'К&nbsp;вечеру шея каменная', dayP: 'После массажа легче, но к&nbsp;понедельнику всё возвращается. Лечили место, где болит, а&nbsp;нагрузка пришла из&nbsp;соседнего.', why: 'Шея работает за&nbsp;соседа', whyP: 'Часто мышцы груди зажаты, а&nbsp;мышцы спины между лопатками недорабатывают, и&nbsp;шея держит голову за&nbsp;них.', move: 'Сосед работает.<br>Шея отдыхает.', l: { pain: ['Болит', 'шея'], cause: ['Причина', 'грудной отдел'], pain2: ['Шея', 'держит за двоих'], cause2: ['Между лопатками', 'мышцы недорабатывают'], cause3: ['Между лопатками', 'мышцы снова в работе'] } },
  back: { day: 'Через час ноет поясница', dayP: back, why: 'Поясница работает за&nbsp;бёдра', whyP: 'Часто передняя поверхность бедра зажата, а&nbsp;задняя слабая, и&nbsp;поясница работает за&nbsp;них.', move: 'Бёдра работают. Поясница отдыхает.', l: { pain: ['Болит', 'поясница'], cause: ['Причина', 'бёдра и таз'], pain2: ['Поясница', 'работает за двоих'], cause2: ['Задняя часть бедра', 'недорабатывает'], cause3: ['Задняя часть бедра', 'снова в работе'] } },
  knee: { day: 'Колено ноет в&nbsp;приседе', dayP: back, why: 'Колено работает за&nbsp;соседей', whyP: 'Колено стоит между стопой и&nbsp;тазом и&nbsp;принимает на&nbsp;себя то, что они недоделали.', move: 'Соседи работают. Колено отдыхает.', l: { pain: ['Болит', 'колено'], cause: ['Причина', 'стопа и таз'], pain2: ['Колено', 'держит чужую нагрузку'], cause2: ['Стопа и таз', 'недорабатывают'], cause3: ['Стопа и таз', 'снова в работе'] } },
};
let pick = 'neck', onPick = () => {};
function setPick(p) {
  pick = p; root.dataset.pick = p; $$('button[data-pick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pick === p));
  const t = T[p], c = (a, b) => `<b>${a[0]}:</b> ${a[1]}. <b>${b[0]}:</b> ${b[1]}`;
  $$('[data-t]').forEach(e => { const k = e.dataset.t; e.innerHTML = k === 'capHero' ? c(t.l.pain, t.l.cause) : k === 'capMove' ? `${t.l.cause3[0]}: ${t.l.cause3[1]}` : t[k]; });
  onPick();
}
setPick(pick);
let touched = false; const choose = p => { touched = true; $('#ph').textContent = 'Листай вниз, покажу причину'; setPick(p); };
$$('button[data-pick]').forEach(b => b.onclick = () => choose(b.dataset.pick));
$$('[data-go]').forEach(b => b.onclick = () => { choose(b.dataset.go); $('#why').scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' }); });

/* ---- меню, запись, отзывы ---- */
const nav = $('#nav'), burger = $('#burger'), menu = v => { nav.classList.toggle('open', v); burger.setAttribute('aria-expanded', v); };
burger.onclick = () => menu(!nav.classList.contains('open')); nav.onclick = () => menu(false);
document.addEventListener('click', e => { if (!e.target.closest('header')) menu(false); });
/* запись открывает book.js; если он не загрузился, ссылка просто ведёт к ценам */
$$('[data-start]').forEach(b => b.addEventListener('click', e => { if (window.openStart && window.openStart(b.dataset.start === 'sticky' && scrollY < innerHeight * .6 ? 'hero' : b.dataset.start) === false) e.preventDefault(); }));
const zoom = $('#zoom'); $$('[data-zoom]').forEach(b => b.onclick = () => { const i = $('img', zoom); i.src = b.dataset.zoom; i.alt = $('img', b).alt; zoom.showModal(); });
zoom.addEventListener('click', e => { if (e.target === zoom || e.target.closest('[data-close]')) zoom.close(); });
const fromHash = () => { const h = location.hash.slice(1); if (T[h]) choose(h); }; addEventListener('hashchange', fromHash); fromHash();
const busy = () => $('dialog[open]') || $('.buy-overlay.open') || !$('#startPick').hidden;

/* ---- запасной вид ---- */
function flat() {
  root.classList.remove('d3', 'ready', 'lt'); root.classList.add('no3d');
  /* 3D могло упасть на ходу: возвращаем кнопки пар на место и показываем погашенный текст */
  const home = $('[data-s=pairs] .pairs'); $$('.over .pairs button').forEach(b => { b.removeAttribute('style'); home.append(b); }); $$('[data-f]').forEach(e => { e.style.opacity = e.style.pointerEvents = ''; });
  const show = () => $$('.sc').forEach(s => { const n = s.dataset.s, st = $('.stage', s), f = hasPicks(n) ? `${n}-${pick}` : n; let i = $('.poster', st); if (!i) { i = new Image(); i.className = 'poster'; i.alt = ''; i.loading = 'lazy'; st.append(i); } if (n === 'hero') $('source', st)?.remove(); i.src = `3d/img/${f}.webp`; });
  onPick = show; show();
}

async function start() {
  const canvas = $('#c'), gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
  if (!gl || still.matches || new URLSearchParams(location.search).has('flat')) return flat();
  const body = await fetch(new URL('body.json', import.meta.url)).then(r => { if (!r.ok) throw Error('body ' + r.status); return r.json(); });
  const E = createEngine(gl, body, { step: mq.matches ? .16 : .13 }), rig = E.rig, W3 = rig.world();
  let tries = 0, stop = false, W = 0, H = 0, vh = 0, dpr = 1, cap = mq.matches ? 1.5 : 2, cap0 = cap, was = 0, cur = null, last = 0, slow = 0, frames = 0, lt = null, off = false, ys = 0, yv = 0, redo = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop = true; flat(); });
  root.classList.add('d3');

  const secs = $$('.sc').map(el => ({ el, name: el.dataset.s, pin: $('.pin', el), stage: $('.stage', el) })), S = Object.fromEntries(secs.map(s => [s.name, s]));
  const flow = $('.flow'), faq = $('.faq'), head = $('header'), glow = $('.bg i'), probe = document.createElement('div'); probe.style.cssText = 'position:fixed;top:0;width:0;height:100svh;visibility:hidden'; document.body.append(probe);
  const over = $('#over'), lines = $('#lines'), faders = $$('[data-f]').map(el => ({ el, mode: el.dataset.f, sec: S[el.closest('.sc').dataset.s], o: 1 }));
  /* две непрерывные цепочки: до отзывов и после них */
  const chains = [['hero', 'day', 'why', 'move', 'pairs'], ['first', 'price']].map(n => ({ s: n.map(k => S[k]) }));

  /* ---- подписи и точки ---- */
  const NS = 'http://www.w3.org/2000/svg', labs = [];
  const mk = (sec, node, kind, color, place, ring) => {
    const g = document.createElementNS(NS, 'g'); g.innerHTML = `<line/>${ring ? '<circle class="ring" r="13"/>' : '<circle r="11" opacity=".45"/>'}<circle class="dot" r="${ring ? 6 : 4.5}"/>`; g.style.setProperty('--k', color); lines.append(g);
    let el = node, key = null; if (typeof node === 'string') { key = node; el = document.createElement('div'); el.className = 'lab'; over.append(el); }
    const l = { sec, el, g, kind, place, key }; labs.push(l); return l;
  };
  const P = 'var(--pain)', C = 'var(--cause)', PD = 'var(--painD)', CD = 'var(--causeD)';
  /* точки прямо на теле: те же кнопки, что под заголовком */
  const spots = [['neck', 'Шея', 'neck'], ['back', 'Поясница', 'low'], ['knee', 'Колено', 'knee']].map(([p, n, a]) => {
    const b = document.createElement('button'); b.className = 'spot'; b.dataset.pick = p; b.textContent = n; b.setAttribute('aria-label', 'Болит ' + n.toLowerCase()); b.onclick = () => choose(p); over.append(b);
    const l = mk(S.hero, b, a, P, (a, m, r) => m ? [r.x + r.w - 14, a[1], 'r'] : [a[0] + 120, a[1]], 1); l.p = p; return l;
  });
  /* place(a, m, r) → [x, y, сторона, подложка]: a точка на теле, r рамка фигуры */
  mk(S.hero, 'cause', 'cause', C, (a, m, r) => m ? [r.x + 12, a[1], 'l'] : [a[0] - Math.max(130, r.w * .27), a[1] + 26, 'r']);
  mk(S.why, 'pain2', 'pain', P, (a, m) => m ? [a[0] - 58, a[1] - 44, 'r', 1] : [a[0] - 90, a[1] - 78, 'r']);
  mk(S.why, 'cause2', 'cause', C, (a, m) => m ? [a[0] + 34, a[1] + 40, 'l', 1] : [a[0] + 90, a[1] + 100, 'l', 1]);
  mk(S.move, 'cause3', 'cause', CD, (a, m) => m ? null : [a[0] + 150, a[1] + 70]);
  const pw = document.createElement('div'); pw.className = 'pairs'; over.append(pw);
  $$('.pairs button', S.pairs.el).forEach((b, i) => { pw.append(b); mk(S.pairs, b, ['neck', 'low', 'knee'][i], PD, (a, m, r) => m ? [W - 12, r.y + r.h * [.12, .42, .72][i], 'r'] : i === 2 ? [a[0] - 130, a[1] + 6, 'r'] : [a[0] + [150, 130][i], a[1] + [40, 20][i]]); });
  const anchor = { pain: { neck: 'neck', back: 'low', knee: 'knee' }, cause: { neck: 'mid', back: 'thigh', knee: 'foot' } };

  /* ---- раскладка читается один раз, при прокрутке её не трогаем ---- */
  function measure() {
    if (stop) return; const y = scrollY, m = mq.matches; W = root.clientWidth; H = canvas.clientHeight; vh = probe.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, cap);
    const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    for (const s of secs) { const p = s.pin.getBoundingClientRect(), b = s.stage.getBoundingClientRect(); s.a = p.top + y; s.ph = p.height; s.box = { x: b.left, y: b.top - p.top, w: b.width, h: b.height }; }
    const f = flow.getBoundingClientRect(); flow.a = f.top + y; flow.b = f.bottom + y; faq.a = faq.getBoundingClientRect().top + y;
    for (const e of faders) { const r = e.el.getBoundingClientRect(); e.top = r.top + y; e.h = r.height; }
    for (const s of secs) s.txt = Math.min(...faders.filter(e => e.sec === s && e.h && e.mode === 'b').map(e => e.top), 1e9);
    labs.forEach(l => { if (l.key) { const t = T[pick].l[l.key]; l.el.innerHTML = `<b>${t[0]}</b><span>${t[1]}</span>`; } l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; });
    for (const c of chains) {
      const K = c.s.map(s => camKey(s.name, pick, m, s.box)); c.X = c.s.map(s => s.a);
      if (c.s[0] === S.first) { const vis = W * Math.exp(K[0][6]); c.z0 = -.34 * vis; c.z1 = (m ? .30 : .33) * vis; K[1][5] += c.z1; }
      c.f = K[0].map((_, j) => spline(c.X, K.map(k => k[j])));
    }
  }
  /* состояние для любой точки прокрутки: камера по сплайну, поза и свет перетекают */
  function target(y) {
    const c = chains[y < (flow.a + flow.b) / 2 ? 0 : 1], X = c.X, n = X.length, key = c.f.map(f => f(y)), zAt = u => c.z1 === undefined ? 0 : c.z0 + (c.z1 - c.z0) * u;
    const st = (i, u) => stateOf(rig, c.s[i].name, pick, u, key, c.z1 === undefined ? 0 : c.s[i] === S.first ? zAt(clamp(u)) : c.z1);
    if (y <= X[0]) return st(0, .5 - (X[0] - y) / (vh * 2.2)); if (y >= X[n - 1]) return st(n - 1, .5 + (y - X[n - 1]) / (vh * 2.2));
    let i = 0; while (y > X[i + 1]) i++; const t = (y - X[i]) / (X[i + 1] - X[i]), a = st(i, .5 + t * .5), b = st(i + 1, t * .5), L = a.light + (b.light - a.light) * smooth((t - .36) / .3), w = smooth((t - .1) / .8);
    const s = w > 0 ? approach(a, b, w) : a; s.light = L; return s;
  }
  /* k: доля пути к нужной яркости за этот кадр. Зависит от времени, поэтому на 60 и 120 Гц одинаково */
  function texts(y, k) {
    const m = mq.matches;
    for (const e of faders) {
      const c = (e.top + Math.min(e.h, 120) / 2 - y) / vh, b = (e.top + e.h - y) / vh; if (c > 1.3 || b < -.3) { if (e.o !== 0) e.el.style.opacity = e.o = e.s = 0; continue; }
      /* снизу появляется, у шапки гаснет; высокие и раскрытые блоки гаснут, только когда уходят целиком */
      const t = e.top - y, d = (y - e.sec.a) / vh; let o = smooth((1.04 - c) / .12) * (e.h > 230 || e.mode === 'e' ? smooth((b + .02) / .12) : smooth((t - (m ? 26 : 20)) / 40));
      if (m && e.mode === 't') o *= 1 - smooth((-d - .16) / .30);
      e.s = e.s === undefined ? o : e.s + (o - e.s) * k; if (Math.abs(o - e.s) < .006) e.s = o; o = Math.round(e.s * 100) / 100; if (o !== e.o) { e.o = o; e.el.style.opacity = o; e.el.style.pointerEvents = o < .3 ? 'none' : ''; }
    }
  }
  function labels(fr, y, ya, ks) {
    const m = mq.matches;
    for (const l of labs) {
      const s = l.sec, dd = (ya - s.a) / vh, d = Math.abs(dd); let o = 1 - smooth(m && s === S.pairs ? (d - .03) / .11 : (d - .10) / .22); if (l.kind === 'cause' && s === S.why) o *= smooth((cur.hot[1].k - .5) * 2);
      o = l.s = l.s === undefined ? o : l.s + (o - l.s) * ks;
      const q0 = o > .02 && project(fr.cam, fr.at(A[m && s === S.hero && pick === 'knee' && l.kind === 'cause' ? 'hip' : anchor[l.kind] ? anchor[l.kind][pick] : l.kind])), q = q0 && l.place(q0, m, s.box);
      if (!q) { if (l.on !== 0) { l.on = 0; l.el.style.visibility = 'hidden'; l.g.style.display = 'none'; } continue; }
      if (l.on !== 1) { l.on = 1; l.el.style.visibility = 'visible'; l.g.style.display = ''; }
      const a = q0, right = q[2] === 'r', x = clamp(q[0] - (right ? l.w : 0), m ? 6 : 12, W - l.w - (m ? 6 : 12)), mid = l.key ? 14 : l.h / 2, lo = Math.max(58, s.box.y), yy = clamp(q[1] - mid, lo, Math.max(lo, s.box.y + s.box.h - l.h));
      if (l.r !== right) { l.r = right; l.el.classList.toggle('r', right); l.el.classList.toggle('plate', !!q[3]); }
      l.el.style.transform = `translate3d(${x.toFixed(1)}px,${yy.toFixed(1)}px,0)`; const [ln, c1, c2] = l.g.children, ex = x > a[0] ? x : x + l.w;
      ln.setAttribute('x1', a[0]); ln.setAttribute('y1', a[1]); ln.setAttribute('x2', ex); ln.setAttribute('y2', yy + mid); for (const c of [c1, c2]) { c.setAttribute('cx', a[0]); c.setAttribute('cy', a[1]); }
      /* на телефоне подпись уступает место тексту, который поднимается */
      const k = m ? o * smooth((s.txt - y - yy - l.h + 38) / 44) : o; l.el.style.opacity = l.g.style.opacity = k; if (!l.key) l.el.style.pointerEvents = k < .4 ? 'none' : 'auto';
    }
  }
  const hidden = y => (y >= flow.a + vh * .3 && y + vh <= flow.b - vh * .3) || y >= faq.a + vh * .25;
  /* свет меняем только у фона и шапки: переменная на всей странице заставляла браузер пересчитывать стили каждого элемента в каждом кадре */
  let lit = -1;
  function paint(L, y) {
    const v = Math.round(L * 250) / 250; if (v !== lit) { lit = v; glow.style.opacity = v; head.style.setProperty('--light', v); }
    if (lt !== L > .5) { for (const s of secs) s.el.classList.toggle('near', y > s.a - vh * 1.2 && y < s.a + s.ph + vh * .2); root.classList.toggle('lt', lt = L > .5); }
  }
  function tick(now) {
    if (stop) return; requestAnimationFrame(tick);
    if (redo) { redo = false; measure(); }
    const dt = Math.min(.1, (now - last) / 1000 || .016), y = scrollY; last = now;
    if (hidden(y)) { if (!off) { off = true; labs.forEach(l => { l.on = l.s = 0; l.el.style.visibility = 'hidden'; l.g.style.display = 'none'; }); } const L = y < faq.a ? 1 : 0; if (lt !== !!L) paint(L, y); return; }
    /* фигура едет за прокруткой на мягкой пружине: разгоняется и докатывается. Сама страница прокручивается как обычно */
    if (off || !cur) { ys = y; yv = 0; } else { const w = 8, e = Math.exp(-w * dt), d = ys - y, q = (yv + w * d) * dt; yv = (yv - w * q) * e; ys = clamp(y + (d + q) * e, y - vh * 1.5, y + vh * 1.5); }
    const goal = target(ys); goal.az += Math.sin(now / 2600) * .07;
    cur = !cur || off ? goal : approach(cur, goal, 1 - Math.exp(-dt * 14)); off = false;
    const fr = frameOf(rig, W3, cur, pick, W, H, now / 1000); E.draw({ ...fr, dpr });
    paint(cur.light, y); const k = 1 - Math.exp(-dt * 11); texts(y, k); labels(fr, y, ys, k);
    /* слабый телефон: снижаем чёткость, а не плавность. Если не помогло (режим энергосбережения держит 30 кадров), возвращаем */
    if (++frames > 20 && dt < .09) {
      slow = slow ? slow * .94 + dt * .06 : dt;
      if (frames === 81 && tries && tries < 9 && slow > was * .88) { cap = cap0; tries = 9; redo = true; }
      else if (frames > 81 && tries < 9 && slow > .021 && cap > .9) { was = slow; cap = Math.max(.9, cap * .8); tries++; frames = 0; slow = 0; redo = true; }
    }
  }
  /* пока человек не выбрал сам, первый экран показывает, что точки переключаются */
  setInterval(() => { if (!touched && !document.hidden && scrollY < 8 && !busy()) { const k = Object.keys(T); setPick(k[(k.indexOf(pick) + 1) % 3]); } }, 3200);
  onPick = measure; let rt; const later = () => { clearTimeout(rt); rt = setTimeout(measure, 60); };
  /* адресная строка на телефоне меняет только высоту окна: пересчёт ей не нужен */
  addEventListener('resize', () => { if (root.clientWidth !== W || canvas.clientHeight !== H || (probe.clientHeight || innerHeight) !== vh) later(); }); document.fonts?.ready.then(measure); addEventListener('load', measure); new ResizeObserver(later).observe($('main'));
  measure(); setPick(pick); requestAnimationFrame(t => { tick(t); root.classList.add('ready'); });
}
start().catch(e => { console.error('3D', e); flat(); });
