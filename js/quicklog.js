// Кабинет человека после быстрого теста осанки: что хранится на телефоне.
// Только замеры, зоны и рост, без фото и точек. Ключи с id аккаунта: app.js передает свой K() через useKey;
// данные попадают в общую копию (js/backup.js), которая уходит на сервер только при включенном CLOUD_BACKUP.
import { mergeRows } from './personplan.js';
let K = k => k;
export const useKey = fn => { K = fn; };
const read = k => { try { const l = JSON.parse(localStorage.getItem(K(k)) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
const write = (k, l, max) => { try { localStorage.setItem(K(k), JSON.stringify(l.slice(-max))); } catch (e) {} };
const MKEYS = ['key', 'name', 'v', 'err', 'unit', 'dir', 'suspect'];

/** Тесты осанки по фото, старые первыми. */
export const quickLog = () => read('bp_quick').filter(r => r && Number.isFinite(r.t) && r.by && Array.isArray(r.zones));
/** Сохранить результат: замеры без лишних полей. Тот же тест (то же время) перезаписывается. */
export function saveQuick({ t, by, zones, h, s, m }) {
  const light = {}; for (const [v, list] of Object.entries(by || {})) if (Array.isArray(list)) light[v] = list.map(m => Object.fromEntries(MKEYS.filter(k => m[k] !== undefined).map(k => [k, m[k]])));
  const z = (zones || []).map(x => ({ id: x.id, side: x.side, k: x.k, ...(x.d ? { d: x.d } : {}), ...(x.c ? { c: x.c } : {}), ...(x.key ? { key: x.key } : {}) }));
  // особый случай от специалиста (m) сохраняется и после повторного теста, который человек сделал сам
  const all = quickLog(), md = m || (all.at(-1) || {}).m || '', l = all.filter(r => r.t !== t); l.push({ t, ...(s ? { s } : {}), ...(md ? { m: md } : {}), by: light, zones: z, h: h || 0 }); l.sort((a, b) => a.t - b.t); write('bp_quick', l, 20); return l;
}
/** «Переснять» сразу после отчета: неудачный тест в кабинете не остается. */
export const dropQuick = t => write('bp_quick', quickLog().filter(r => r.t !== t), 20);
const today = t => new Date(t).toDateString() === new Date().toDateString();
/** «Сделано» у карточки пары: одна отметка в день в общем журнале занятий (серия, календарь, план). */
export function markPair(id, on) {
  const l = read('bp_done').filter(r => !(r.id === 'pair:' + id && today(r.t))); if (on) l.push({ id: 'pair:' + id, t: Date.now() }); write('bp_done', l, 500);
}
/** Ответы после тренировки: нагрузка и дискомфорт. Последний ответ за день заменяет прежний. */
export function savePairsFeedback({ load, pain, done, z }) {
  const l = read('bp_pairs_fb').filter(r => !today(r.t)); l.push({ t: Date.now(), load, pain, done: done || 0, ...(z ? { z } : {}) }); write('bp_pairs_fb', l, 200); return l;
}
export const doneLog = () => read('bp_done');
/** Кабинет из ссылки (#me=, js/personplan.js cleanCabinet) добавляется к тому, что уже есть на телефоне. */
export function mergeCabinet({ q, d, f }) {
  write('bp_quick', mergeRows(quickLog(), q, r => r.t), 20); write('bp_done', mergeRows(doneLog(), d, r => r.id + r.t), 500); write('bp_pairs_fb', mergeRows(pairsFeedback(), f, r => new Date(r.t).toDateString()), 200);
}
/** «Заменить мою»: убрать программу этого телефона перед открытием другой по ссылке. */
export const clearCabinet = () => { for (const [k, m] of [['bp_quick', 20], ['bp_done', 500], ['bp_pairs_fb', 200]]) write(k, [], m); };
export const pairsFeedback = () => read('bp_pairs_fb');
