// 3D-просмотр упражнения (24.12.2026): анатомичная фигура, «правильно» и «частая ошибка», ракурсы, пауза и прокрутка движения.
// Один и тот же просмотр в приложении (кнопка «Смотреть в 3D» на карточке, openMove3d) и на страницах /en и /ja (js/moves-page.js).
// Модель и движок (js/moves, data/moves, около 2 МБ) грузятся только по нажатию. Позы проверены на углы суставов и проход сквозь пол.
import { LANG } from './i18n.js';
const RU = { ui: { loading: 'Загружаю 3D-модель', right: 'Правильно', wrong: 'Частая ошибка', pause: 'Пауза', play: 'Пуск', muscles: 'Показать мышцы', scrub: 'Момент движения', drag: 'Фигуру можно вращать пальцем',
  works: 'Работает', stretches: 'Растягиваем', releasing: 'Расслабляем', ball: 'Здесь мяч', notthis: 'Так не надо:', feel: 'Почувствуете:', stop: 'Стоп, если:', close: 'Закрыть',
  fine: 'Цвет подсказывает, для какой мышцы упражнение. Это схема, а не ваш замер.', fail: '3D не открылось на этом телефоне. Смотрите видео на карточке.' } };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CSS = `.m3{display:flex;flex-direction:column;background:var(--m3-bg,#fff);color:var(--m3-ink,#0B1B3B);font:16px/1.45 var(--font,system-ui)}
.m3 *{box-sizing:border-box;min-width:0}
.m3 button{min-height:44px;border:1px solid #cdd6e6;background:none;color:inherit;border-radius:12px;padding:6px 12px;font-family:inherit;font-weight:600;font-size:15px;line-height:1.2;cursor:pointer}
.m3 button[aria-pressed=true]{background:#0B1B3B;color:#fff;border-color:#0B1B3B}
.m3 button:focus-visible,.m3 input:focus-visible{outline:3px solid #2563EB;outline-offset:2px}
.m3-st{position:relative;height:56svh;min-height:300px;background:#4273c0;color:#fff;overflow:hidden;flex:none}
.m3-st canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
.m3-ph{position:absolute;left:16px;right:72px;top:calc(env(safe-area-inset-top) + 14px);margin:0;font-size:18px;line-height:1.3;font-weight:700;pointer-events:none;text-shadow:0 1px 8px #1c386dcc}.m3-ph span{display:block;font-size:16px;font-weight:500}
.m3-ld{position:absolute;inset:0;display:grid;place-content:center;text-align:center;padding:24px;font-weight:600}
.m3 .m3-vw{position:absolute;left:12px;right:12px;bottom:12px;display:flex;gap:6px}.m3 .m3-vw button{flex:1;border-color:#ffffff66;background:#1c386dd9;color:#fff;padding:0 6px;font-size:14px}.m3 .m3-vw button[aria-pressed=true]{background:#fff;color:#1c386d}
.m3-in{padding:14px 16px calc(env(safe-area-inset-bottom) + 28px);display:flex;flex-direction:column;gap:12px}
.m3-in h2{font-size:22px;line-height:1.2;margin:0;letter-spacing:-.01em}.m3-in p{margin:0}
.m3-md{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:#eef2fb;color:#0B1B3B;padding:4px;border-radius:14px}.m3 .m3-md button{border:0}.m3 .m3-md button[data-e="1"][aria-pressed=true]{background:#b42318}
.m3-rw{display:flex;gap:10px;align-items:center}.m3 .m3-pl{min-width:104px;background:#2563EB;border-color:#2563EB;color:#fff}.m3-rw input{flex:1;height:44px;accent-color:#2563EB}
.m3-ky{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:15px}.m3-ky b{font-weight:500}.m3-ky b::before{content:'';display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:7px;background:var(--k)}
.m3-ol{margin:0;padding-left:22px}.m3-ol li{margin-top:6px}
.m3-er{padding:10px 12px;border-radius:12px;background:#FEF2F2;color:#991B1B}.m3-fn{font-size:14px;opacity:.75}
.m3-dlg{position:fixed;inset:0;z-index:10020;overflow-y:auto;overscroll-behavior:contain;background:#fff}
.m3 .m3-x{position:absolute;right:12px;top:calc(env(safe-area-inset-top) + 10px);z-index:2;width:46px;height:46px;border-radius:23px;background:#1c386dd9;border-color:#ffffff66;color:#fff;font-size:18px;padding:0}
@media(min-width:900px){.m3{display:grid;grid-template-columns:minmax(0,1fr) 420px;min-height:100svh}.m3-st{height:100svh;position:sticky;top:0}.m3-in{padding:28px 26px}}`;
const style = () => { if (document.getElementById('bp-m3-css')) return; const el = document.createElement('style'); el.id = 'bp-m3-css'; el.textContent = CSS; document.head.appendChild(el); };
const has = o => o && Object.keys(o).length;

/** Просмотр внутри host. t: тексты языка (как data/moves/en.json), без него русский. Возвращает { show(id, card, type), stop() }. */
export async function mountMove3d(host, { t = RU, head = '', tail = '' } = {}) {
  style(); const ui = { ...RU.ui, ...t.ui }, tr = s => (t.phases || {})[s] || s, vw = s => (t.views || {})[s] || s;
  host.classList.add('m3');
  host.innerHTML = `<div class="m3-st"><canvas aria-label="${esc(ui.drag)}"></canvas><p class="m3-ph"></p><div class="m3-vw"></div><div class="m3-ld" role="status">${esc(ui.loading)}</div></div>
    <div class="m3-in">${head}<h2></h2><p class="m3-ds" style="font-weight:700"></p>
      <div class="m3-md"><button type="button" data-e="0" aria-pressed="true">${esc(ui.right)}</button><button type="button" data-e="1" aria-pressed="false">${esc(ui.wrong)}</button></div>
      <div class="m3-rw"><button type="button" class="m3-pl">${esc(ui.pause)}</button><input type="range" min="0" max="1000" value="0" aria-label="${esc(ui.scrub)}"></div>
      <div class="m3-ky"></div><p class="m3-er" hidden></p><ol class="m3-ol"></ol><p class="m3-fe"></p><p class="m3-er m3-sp"></p>
      <button type="button" class="m3-mu" aria-pressed="true">${esc(ui.muscles)}</button><p class="m3-fn">${esc(ui.fine)}</p>${tail}</div>`;
  const $ = s => host.querySelector(s), st = $('.m3-st'), er = $('.m3-er'), press = (box, b) => { for (const x of box.children) x.setAttribute('aria-pressed', x === b); };
  let sim, EX, dead = false, raf = 0, ro = null, wrong = 0, mus = true, flip = false;
  const stop = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (sim) try { sim.dispose(); } catch (e) {} };
  try { const m = await import('./moves/sim.js'); if (dead) return { stop }; EX = m.EX;
    sim = await m.createSim($('canvas'), { base: 'data/moves/', pad: { x: .9, y: .66 }, onOrbit: () => press($('.m3-vw'), null) }); } catch (e) { $('.m3-ld').textContent = ui.fail; $('.m3-md').hidden = $('.m3-rw').hidden = $('.m3-mu').hidden = true; host.dataset.fail = '1'; console.warn('move3d', e); return { show(id, card) { $('h2').textContent = card.title; }, stop }; }
  if (!host.isConnected) { stop(); return { stop }; }
  // зеркальное упражнение (другая сторона): отражен холст, поэтому палец отражаем тоже, иначе фигура крутится навстречу
  for (const k of ['pointerdown', 'pointermove']) st.addEventListener(k, e => { if (!flip || e.target !== $('canvas')) return; const r = st.getBoundingClientRect(), x = r.left + r.right - e.clientX; Object.defineProperty(e, 'clientX', { value: x }); Object.defineProperty(e, 'pageX', { value: x + scrollX }); }, true);
  const setErr = e => { wrong = e; sim.err = e; press($('.m3-md'), $(`[data-e="${e}"]`)); er.hidden = !e; $('.m3-ol').hidden = !!e; $('.m3-fe').hidden = !!e; };
  const setPlay = v => { sim.play = v; $('.m3-pl').textContent = v ? ui.pause : ui.play; };
  $('.m3-md').onclick = e => { const b = e.target.closest('button'); if (b) setErr(+b.dataset.e); };
  $('.m3-pl').onclick = () => setPlay(!sim.play); $('input').oninput = e => { setPlay(false); sim.seek(e.target.value / 1000); };
  $('.m3-mu').onclick = e => { mus = !mus; sim.muscles = mus ? 1 : 0; e.currentTarget.setAttribute('aria-pressed', mus); };
  $('.m3-vw').onclick = e => { const b = e.target.closest('button'); if (b) { press($('.m3-vw'), b); sim.view(b.dataset.k); } };
  const fit = () => { if (st.clientWidth) sim.size(st.clientWidth, st.clientHeight); }; fit(); ro = new ResizeObserver(fit); ro.observe(st);
  let last = performance.now(), lab = '';
  const loop = n => { if (dead) return; if (!host.isConnected) return stop(); const dt = Math.min(.05, (n - last) / 1000); last = n;
    if (!document.hidden && sim.cur) { const c = sim.tick(dt); if (sim.play) $('input').value = sim.time * 1000;
      const l = esc(tr(c.label)) + (c.sub && !wrong ? `<span>${esc(tr(c.sub))}</span>` : ''); if (l !== lab) $('.m3-ph').innerHTML = lab = l; } raf = requestAnimationFrame(loop); };
  const show = (id0, card) => { const id = card.move || id0, x = EX[id]; if (!x || dead) return; flip = !!card.mirror; $('canvas').style.transform = flip ? 'scaleX(-1)' : ''; sim.load(id); setErr(0);
    $('h2').textContent = card.title; $('.m3-ds').textContent = card.dose || ''; er.innerHTML = card.watch ? `<b>Следите:</b> ${esc(card.watch)}` : `<b>${esc(ui.notthis)}</b> ${esc(card.mistake)}`;
    $('.m3-ol').innerHTML = (card.steps || []).map(s => `<li>${esc(s)}</li>`).join(''); $('.m3-fe').innerHTML = `<b>${esc(ui.feel)}</b> ${esc(card.feel)}`; $('.m3-sp').innerHTML = `<b>${esc(ui.stop)}</b> ${esc(card.stop)}`;
    $('.m3-vw').innerHTML = Object.entries(sim.views).map(([k, v], i) => `<button type="button" data-k="${esc(k)}" aria-pressed="${!i}">${esc(vw(v))}</button>`).join('');
    const ms = card.type === 'massage';
    $('.m3-ky').innerHTML = [(has(x.work) || (x.spots || []).some(s => s.k > 0)) && ['#d92c1c', ui.works], (has(x.stretch) || (x.spots || []).some(s => s.k < 0)) && ['#0a8f88', ms ? ui.releasing : ui.stretches], ms && /ball/.test(id) && ['#d98308', ui.ball]].filter(Boolean).map(([k, v]) => `<b style="--k:${k}">${esc(v)}</b>`).join('');
    $('.m3-ld').hidden = true; $('.m3-ld').style.display = 'none'; setPlay(!matchMedia('(prefers-reduced-motion:reduce)').matches); cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop); };
  return { show, stop, get sim() { return sim; } };
}
/** Полноэкранное окно поверх приложения. Закрывается крестиком, Esc и жестом «назад». */
export async function openMove3d(id, card, onClose = null) {
  const box = document.createElement('div'), was = document.activeElement, ov = document.documentElement.style.overflow; let v = null, off = false;
  box.className = 'm3-dlg'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', `${card.title}, 3D`);
  const inner = document.createElement('div'); box.appendChild(inner); document.body.appendChild(box); document.documentElement.style.overflow = 'hidden';
  const x = document.createElement('button'); x.type = 'button'; x.className = 'm3-x'; x.setAttribute('aria-label', RU.ui.close); x.textContent = '✕';
  const close = () => { if (off) return; off = true; removeEventListener('keydown', key, true); if (v) v.stop(); box.remove(); document.documentElement.style.overflow = ov; if (was && was.focus) was.focus({ preventScroll: true }); if (onClose) onClose(); };
  box._close = close; // жест «назад» (stepBack в js/app.js)
  const key = e => { if (/^Arrow/.test(e.key)) e.stopPropagation(); // стрелки двигают ползунок, а не занятие под окном
    if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'Tab') { const f = [...box.querySelectorAll('button,input')].filter(b => b.offsetParent), a = f[0], z = f.at(-1);
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } };
  x.onclick = close; addEventListener('keydown', key, true);
  const lt = LANG === 'ru' ? null : await fetch(`data/moves/${LANG}.json`).then(r => r.json()).catch(() => null), p = mountMove3d(inner, lt ? { t: lt } : {}); inner.querySelector('.m3-st').appendChild(x); x.focus();
  v = await p; if (off) { v.stop(); return; } v.show(id, lt && lt.cards[id] ? { ...card, ...lt.cards[id] } : card); return v;
}
