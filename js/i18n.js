// Язык экранов человека: /en и /ja это то же приложение, что и /, только текст переведен (словарь data/i18n, правила js/i18n-core.js).
// Кабинет специалиста, ссылки клиентам и отчеты пока только на русском: там перевод выключен, чтобы не смешивать языки на одном экране.
import { makeTr, cardPairs, CYR } from './i18n-core.js';
const W = typeof window !== 'undefined' && typeof document !== 'undefined' && typeof location !== 'undefined', LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
export const PATH_LANG = W ? (/^\/(en|ja)(?:\.html)?\/?$/.exec(location.pathname) || [])[1] || '' : '';
function detect() { if (!W) return 'ru'; const q = new URLSearchParams(location.search);
  if (PATH_LANG && /^#[a-z]+(-[a-z]+)*$/.test(location.hash) && location.hash.length > 4) { location.replace('/' + PATH_LANG + '-3d' + location.search + location.hash); return PATH_LANG; } // старые ссылки из роликов на упражнение в 3D
  if (q.get('lang') === 'ru') { LS.set('bp_l', 'ru'); q.delete('lang'); history.replaceState(history.state, '', location.pathname + (String(q) ? '?' + q : '') + location.hash); return 'ru'; }
  if (PATH_LANG) { LS.set('bp_l', PATH_LANG); return PATH_LANG; }
  if (location.pathname !== '/' || q.get('src') === 'pro' || q.get('pro') || q.get('pairs') || /^#(rep|r|join|inv|tgAuthResult)=/.test(location.hash) || LS.get('bp_acc') === 'pro' || LS.get('bp_mode') === 'pro' || LS.get('bp_reports') || LS.get('bp_inv') || LS.get('bp_me_from')) return 'ru';
  const l = LS.get('bp_l'); return l === 'en' || l === 'ja' ? l : 'ru'; }
export const LANG = detect();
/** Адрес главной этого языка. */
export const HOME_URL = LANG === 'ru' ? '/' : '/' + LANG;
let tr = null; export const miss = new Set();
if (W && LANG !== 'ru') { const j = u => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  try { const [d, p, m] = await Promise.all([j(`data/i18n/${LANG}.json`), j('data/pairs.json'), j(`data/moves/${LANG}.json`)]); tr = makeTr({ s: { ...cardPairs(p, m), ...d.s }, p: d.p }, LANG); start(); } catch (e) { console.warn('i18n', e); } }
/** Перевести строку, которая уходит не на экран: календарь, «Поделиться», confirm. */
export const T = s => { if (!tr || !s) return s; const r = tr(s); if (r === null) { if (CYR.test(s)) miss.add(String(s)); return s; } return r.replace(/<br>/g, ' '); };
function start() {
  document.documentElement.lang = LANG; const ATTR = ['aria-label', 'placeholder', 'alt', 'title'], SKIP = 'script,style,noscript,[data-noi18n]';
  if (LANG === 'ja') { const st = document.createElement('style'); st.textContent = 'html{line-break:strict;word-break:auto-phrase}.hm h1{font-size:clamp(30px,8.2vw,56px)!important;line-height:1.22!important}.hm h2{font-size:clamp(25px,6.6vw,40px)!important;line-height:1.3!important}.hm h1,.hm h2,.hm h3,h1,h2{letter-spacing:0!important}'; document.head.appendChild(st); }
  const off = el => { const l = el.closest(SKIP + ',[lang]'); return l && l !== document.documentElement && (l.matches(SKIP) || l.lang !== LANG); };
  const plain = el => el.children.length && [...el.children].every(c => /^(B|BR)$/.test(c.tagName) && !c.attributes.length);
  const text = n => { const s = n.data; if (!CYR.test(s)) { if (/^\s*[×−+-]?\d+,\d+\s?(°|%|cm)?\s*$/.test(s)) n.data = s.replace(',', '.'); return; } const p = n.parentElement; if (!p || p.tagName === 'TEXTAREA' || off(p)) return;
    if (plain(p) || (p.tagName === 'B' && !p.attributes.length && p.parentElement && plain(p.parentElement))) { const e = plain(p) ? p : p.parentElement, r = tr(e.innerHTML); if (r !== null) { e.innerHTML = r; return; } }
    const r = tr(s); if (r === null) { miss.add(s.trim()); return; } if (r.includes('<br>')) { if (p.childNodes.length === 1) p.innerHTML = r; else n.data = r.replace(/<br>/g, ' '); return; } n.data = (/^\s/.test(s) && LANG !== 'ja' ? ' ' : '') + r + (/\s$/.test(s) && LANG !== 'ja' ? ' ' : ''); };
  const DOC = /^\/(privacy|terms)(#\w+)?$/, attrs = el => { if (el.tagName === 'A') { const h = DOC.exec(el.getAttribute('href') || ''); if (h) el.setAttribute('href', `/${h[1]}-${LANG}${h[2] || ''}`); } for (const a of ATTR) { const v = el.getAttribute(a); if (v && CYR.test(v) && !off(el)) { const r = tr(v); if (r === null) miss.add(v); else el.setAttribute(a, r.replace(/<br>/g, ' ')); } } };
  const walk = root => { if (root.nodeType === 3) return text(root); if (root.nodeType !== 1 || !root.isConnected) return; attrs(root); root.querySelectorAll('[aria-label],[placeholder],[alt],[title],a[href^="/"]').forEach(attrs);
    const w = document.createTreeWalker(root, 4), l = []; while (w.nextNode()) l.push(w.currentNode); l.forEach(n => n.isConnected && text(n)); };
  new MutationObserver(ms => { for (const m of ms) m.type === 'attributes' ? attrs(m.target) : m.type === 'characterData' ? text(m.target) : m.addedNodes.forEach(walk); }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
  walk(document.body);
  for (const k of ['confirm', 'prompt', 'alert']) { const f = window[k].bind(window); window[k] = (s, ...a) => f(T(s), ...a); }
}
if (W) window.__i18n = { LANG, miss, T };
