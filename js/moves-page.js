// Гид по 15 упражнениям в 3D на английском (/en) и японском (/ja): страница для зрителей роликов с YouTube, без входа и камеры.
// Тексты: data/moves/en.json и ja.json (написаны заново под страну, не подстрочник). Сами страницы собирает scripts/moves-pages.mjs.
// Пиксель Meta здесь не загружается. В статистику уходит только шаг moves_open или move3d, язык и метка ссылки.
import { mountMove3d } from './move3d.js';
const lang = document.documentElement.lang, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cl = s => String(s || '').replace(/[^\w.-]/g, '').slice(0, 40), q = new URLSearchParams(location.search), sid = Math.random().toString(36).slice(2, 12);
const src = (cl(q.get('ref')) || 'direct') + (cl(q.get('utm_campaign')) ? '/' + cl(q.get('utm_campaign')) : '');
const ev = (e, c) => { try { if (localStorage.getItem('bp_noev') === '1') return; } catch (x) {} try { navigator.sendBeacon('/api/ev', JSON.stringify({ s: sid, r: 'client', src, ev: [{ e, t: Math.round(performance.now()), p: { c } }] })); } catch (x) {} };
const [t, pairs] = await Promise.all([fetch(`data/moves/${lang}.json`).then(r => r.json()), fetch('data/pairs.json').then(r => r.json())]);
const zoneOf = id => pairs.zones.find(z => z.relax.includes(id) || z.strengthen === id), ids = z => [...z.relax, z.strengthen];
const card = id => ({ ...t.cards[id], type: pairs.cards[id].type });
const fromHash = () => { const h = location.hash.slice(1).replace(/-/g, '_'); return t.cards[h] ? h : ''; };
let cur = fromHash() || 'glute_bridge';
const host = document.getElementById('m3'), v = await (async () => { ev('moves_open', lang);
  const p = mountMove3d(host, { t, head: `<nav class="mz"></nav><div class="mt"></div>` }); paint(); return p; })();
function paint() { const z = zoneOf(cur), nz = host.querySelector('.mz'), nt = host.querySelector('.mt');
  nz.innerHTML = pairs.zones.map(x => `<button type="button" data-id="${ids(x)[0]}" aria-pressed="${x === z}">${esc(t.zones[x.id])}</button>`).join('');
  nt.innerHTML = ids(z).map(id => `<button type="button" data-id="${id}" aria-pressed="${id === cur}"><small>${esc(t.ui[card(id).type])}</small>${esc(t.cards[id].title)}</button>`).join('');
  const on = nz.querySelector('[aria-pressed=true]'); nz.scrollLeft = on.offsetLeft - nz.offsetLeft - 16; }
function show(id, push) { cur = id; paint(); if (v.show) v.show(id, card(id)); if (push) { history.replaceState(null, '', '#' + id.replace(/_/g, '-')); ev('move3d', id); } }
host.addEventListener('click', e => { const b = e.target.closest('.mz [data-id],.mt [data-id]'); if (b) show(b.dataset.id, true); });
document.getElementById('all').addEventListener('click', e => { const b = e.target.closest('a[data-id]'); if (!b) return; e.preventDefault(); show(b.dataset.id, true); scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); });
addEventListener('hashchange', () => { const h = fromHash(); if (h && h !== cur) show(h); });
show(cur); window.__m3 = v;
