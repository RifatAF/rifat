// Статистика занятий по желанию человека, 24.12.2026, Рифат: программа бесплатная, взамен просим (не требуем) рассказать, как идут занятия.
// До «Делиться» на сервер не уходит ничего. Что уходит: см. WHAT и api/progress.js. Отключение сразу удаляет отправленное.
import { esc, toast } from './app.js';
import { track, source } from './track.js';
import { quickLog, doneLog, pairsFeedback } from './quicklog.js';
import { personState, personPairs, GOALS } from './personplan.js';
import { loadPairs, quickChanges } from './pairs.js';
const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
export const STATS_VER = '2026-12-24';
const read = () => { try { const o = JSON.parse(LS.get('bp_stats') || 'null'); return o && o.ver === STATS_VER ? o : null; } catch (e) { return null; } };
/** '' ещё не спрашивали, 'on' делится, 'off' отказался. */
export const statsState = () => { const o = read(); return o ? (o.on ? 'on' : 'off') : ''; };
const newId = () => { const u = crypto.getRandomValues(new Uint8Array(16)); return btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const WHAT = ['какую область вы выбрали и какие области показал тест, без градусов и фото', 'сделано ли занятие, как прошла нагрузка и был ли дискомфорт', 'на повторном тесте: что стало лучше, хуже или не изменилось'];

const post = async b => { const r = await fetch('/api/progress', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ v: STATS_VER, ...b }), keepalive: true }); if (!r.ok) throw new Error(r.status); };
/** Отправить то, что ещё не ушло. Очередь это сам журнал на телефоне: без интернета ничего не теряется, уйдет в следующий раз. */
let busy = false;
export async function syncStats() {
  const o = read(); if (!o || !o.on || busy || /^claude-check/.test(source())) return; busy = true;
  try { const t = await loadPairs(), log = quickLog().filter(r => r.t >= (o.from || 0)), fb = pairsFeedback().filter(r => r.t >= (o.from || 0)), sent = new Set(o.sent || []), save = k => { const cur = read(); if (!cur || !cur.on || cur.id !== o.id) throw new Error('off'); sent.add(k); LS.set('bp_stats', JSON.stringify({ ...cur, sent: [...sent] })); };
    const last = log.at(-1), goal = GOALS.some(x => x[0] === LS.get('bp_goal')) ? LS.get('bp_goal') : null;
    if (last && !sent.has('start')) { await post({ id: o.id, k: 'start', goal, found: personPairs(last, '', t).filter(p => !p.extra).map(p => p.zone.of || p.zone.id) }); save('start'); }
    for (const [i, r] of fb.entries()) { const k = 's' + new Date(r.t).toDateString(); if (sent.has(k) || !log.length) continue; const base = log.filter(x => x.t <= r.t).at(-1) || log[0], w = Math.max(0, Math.floor((r.t - base.t) / (7 * 864e5))), z = r.z || null;
      await post({ id: o.id, k: 'session', n: i + 1, w: Math.min(60, w), zone: z, load: r.load, pain: r.pain, done: Math.min(6, r.done || 0) }); save(k); }
    for (let i = 1; i < log.length; i++) { const k = 'r' + log[i].t; if (sent.has(k)) continue; const a = log[i - 1], b = log[i], ch = quickChanges(a, b), n = x => ch.filter(c => c.trend === x).length;
      const s = personState({ log: [a], done: doneLog().filter(d => d.t < b.t), now: b.t }).sessions; await post({ id: o.id, k: 'retest', n: i + 1, days: Math.max(0, Math.round((b.t - a.t) / 864e5)), sessions: s, from: a.zones.length, to: b.zones.length, ch: { better: n('better'), same: n('same'), worse: n('worse') } }); save(k); }
  } catch (e) { /* нет интернета или только что отключили: повторим при следующем открытии */ } finally { busy = false; }
}
export function statsOn() { const first = quickLog()[0]; if (!LS.set('bp_stats', JSON.stringify({ ver: STATS_VER, on: true, id: newId(), at: Date.now(), from: first ? first.t : 0, sent: [] }))) return toast('Не удалось сохранить выбор'); track('stats_on', null, false); return syncStats(); }
export const statsNo = () => { LS.set('bp_stats', JSON.stringify({ ver: STATS_VER, on: false, at: Date.now() })); track('stats_no', null, false); };
/** Отключить и удалить отправленное. Пока сервер не подтвердил удаление, номер не забываем. */
export async function statsOff() { const o = read(); if (!o || !o.id) return true;
  LS.set('bp_stats', JSON.stringify({ ...o, on: false })); try { const r = await fetch('/api/progress?id=' + o.id, { method: 'DELETE' }); if (!r.ok) throw new Error(r.status); LS.set('bp_stats', JSON.stringify({ ver: STATS_VER, on: false, at: Date.now() })); return true; } catch (e) { return false; } }
/** Можно ли просить здесь (api/progress.js: страны, где сбор закрыт). Нет связи: не просим. */
let openP = null; export const statsOpen = () => openP ||= fetch('/api/progress?a=open', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => !!(j && j.open)).catch(() => { openP = null; return false; });
/** Просьба после первого занятия: две равные кнопки, отказ ничего не меняет. */
export const statsAsk = () => `<section class="card" id="pstat" style="display:flex;flex-direction:column;gap:12px"><b style="font-size:18px;line-height:1.25">Поможете сделать программу лучше?</b>
  <p style="font-size:16px;line-height:1.45">Программа бесплатная. Если согласны, мы будем получать статистику занятий. Так увидим, какие упражнения подходят людям, а какие надо менять.</p>
  <details><summary style="font-size:16px;min-height:44px;display:flex;align-items:center;cursor:pointer">Что именно мы получим</summary><ul style="margin:0;padding-left:20px;font-size:15px;line-height:1.45">${WHAT.map(x => `<li style="margin:4px 0">${esc(x)}</li>`).join('')}</ul><p class="sub" style="font-size:15px;line-height:1.45;margin-top:8px">Без имени, почты и фото, под случайным номером. Ролик, с которого вы пришли, не записываем. Хранится до 12 месяцев на серверах Cloudflare в Северной Америке. Отключите в любой момент, и данные удалятся. <a href="/privacy#stats" target="_blank" rel="noopener">Подробнее</a></p></details>
  <p class="sub" style="font-size:15px;line-height:1.45">Это сведения о самочувствии, поэтому нужно ваше согласие. Без него программа работает так же.</p>
  <div class="row" style="gap:10px"><button class="btn line" id="stno" style="flex:1">Не делиться</button><button class="btn line" id="styes" style="flex:1">Согласен</button></div></section>`;
export const statsRow = () => { const o = read(); return o && (o.on || o.id) ? `<button class="btn ghost" id="stoff" style="border:0">${o.on ? 'Не делиться больше и удалить мою статистику' : 'Удалить мою статистику: ещё не удалена'}</button>` : `<button class="btn ghost" id="styes" style="border:0">Делиться статистикой занятий</button>`; };
/** Кнопки просьбы и строки внизу. redraw: перерисовать экран. */
export function bindStats(redraw) { const g = i => document.getElementById(i), y = () => scrollY, back = p => redraw().then(() => scrollTo(0, p));
  if (g('styes')) g('styes').onclick = () => { if (!g('pstat')) { const d = document.createElement('div'); d.className = 'sheet'; d.innerHTML = `<div role="dialog" aria-modal="true">${statsAsk()}</div>`; document.body.appendChild(d); d.querySelector('#stno').onclick = () => d.remove(); d.querySelector('#styes').onclick = () => { const p = y(); d.remove(); statsOn(); toast('Спасибо. Отключить можно внизу программы'); back(p); }; return; }
    const p = y(); statsOn(); toast('Спасибо. Отключить можно внизу программы'); back(p); };
  if (g('stno')) g('stno').onclick = () => { const p = y(); statsNo(); back(p); };
  if (g('stoff')) g('stoff').onclick = async () => { const p = y(); g('stoff').disabled = true; toast(await statsOff() ? 'Статистика отключена и удалена' : 'Отключено. Удалить не вышло: нет интернета, нажмите ещё раз позже'); back(p); }; }
