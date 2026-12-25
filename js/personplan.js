// Кабинет человека (пришел сам: ролик YouTube → /test → тест осанки по 4 фото): расчеты без DOM, проверяются в tests/person.test.mjs.
// План простой: 3 занятия в неделю, 4 недели, потом повторный тест. Полный план с проверкой точек автор дает на приеме.
import { pickPairs } from './pairs.js';
export const PER_WEEK = 3, WEEKS = 4, DAY = 864e5;
/** Название программы для человека, который пришел сам. Одно место: экраны, напоминания, ссылка другу. */
export const PROGRAM = 'Осанка: 4 недели';
export const GOALS = [['neck', 'Шея'], ['upper_back', 'Плечи и верх спины'], ['core', 'Поясница и живот'], ['glutes', 'Таз и ягодицы'], ['glute_side', 'Колени']];
const sod = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; };
const isPair = r => r && typeof r.id === 'string' && r.id.startsWith('pair:') && Number.isFinite(r.t);
/** Где человек в плане. log: тесты, done: журнал «Сделано», fb: ответы после занятий. Занятие это день, где сделано хотя бы одно упражнение пары. */
export function personState({ log = [], done = [], fb = [], now = Date.now() } = {}) {
  const last = log.at(-1), start = last ? sod(last.t) : sod(now), today = sod(now);
  const days = [...new Set(done.filter(isPair).map(r => sod(r.t)))].filter(d => d <= today).sort((a, b) => a - b), mine = days.filter(d => d >= start);
  const week = Math.max(0, Math.floor(Math.round((today - start) / DAY) / 7)), w0 = new Date(start); w0.setDate(w0.getDate() + week * 7);
  const retestAt = new Date(start); retestAt.setDate(retestAt.getDate() + WEEKS * 7);
  const weeks = Array.from({ length: WEEKS }, (_, i) => mine.filter(d => { const k = Math.floor(Math.round((d - start) / DAY) / 7); return k === i || (i === WEEKS - 1 && k >= WEEKS); }).length);
  const lastDay = days.filter(d => d < today).at(-1) || 0, doneToday = days.includes(today), next = new Date(today); next.setDate(next.getDate() + 2);
  return { last, first: log[0], week: Math.min(week, WEEKS - 1), weekRaw: week, weeks, inWeek: mine.filter(d => d >= +w0).length, perWeek: PER_WEEK, sessions: mine.length, total: PER_WEEK * WEEKS, allDays: days.length,
    doneToday, yesterday: lastDay && Math.round((today - lastDay) / DAY) === 1, gap: lastDay ? Math.round((today - lastDay) / DAY) : 0, next: +next, retestAt: +retestAt, due: !!last && today >= +retestAt,
    // очередь пар сдвигается от занятия к занятию: сегодня после отметок пара не меняется
    turn: mine.filter(d => d < today).length, fb: fb.filter(r => sod(r.t) < today).at(-1) || null, fbToday: fb.find(r => sod(r.t) === today) || null };
}
/** Пары по тесту: первой идет область, которую выбрал сам человек (мы обещаем это до теста), дальше найденное камерой.
 *  Перекосов нет: поддерживающие пары, чтобы человек не остался без занятия. Растяжку длинной мышцы убираем, как в pickPairs. */
export function personPairs(rec, goal, t) {
  const list = pickPairs(rec.zones || [], rec.by, t), long = new Set((rec.zones || []).filter(z => z.k !== 'SHORT').map(z => z.id));
  const extra = id => { const z = t.zones.find(x => x.id === id); if (!z) return null;
    return { zone: z, side: null, fact: null, extra: 1, strengthen: t.cards[z.strengthen] ? z.strengthen : null, relax: z.relax.filter(c => t.cards[c] && !(t.cards[c].type === 'stretch' && (t.cards[c].targets || []).some(m => long.has(m)))) }; };
  if (!list.length) return [...new Set([goal, 'upper_back', 'core'])].map(extra).filter(Boolean).slice(0, 2);
  if (!goal) return list; const i = list.findIndex(p => p.zone.id === goal);
  if (i > 0) return [list[i], ...list.slice(0, i), ...list.slice(i + 1)];
  if (i < 0) { const e = extra(goal); if (e) return [e, ...list]; }
  return list;
}
/** Упражнения занятия: без мяча убираем самомассаж, если после этого что-то остается. */
export function sessionIds(pair, t, noBall = false, skip = []) {
  const all = [...pair.relax, pair.strengthen].filter(id => id && t.cards[id] && !skip.includes(id)), l = noBall ? all.filter(id => t.cards[id].type !== 'massage') : all; return l.length ? l : all; }
/** Подсказка на сегодня по ответам прошлого занятия. */
export function dayAdvice(fb) { if (!fb) return '';
  if (fb.pain === 'Сильный') return 'В прошлый раз был сильный дискомфорт. Если он не прошёл, сегодня не занимайтесь и обратитесь к врачу. Прошёл, начните медленно и пропустите всё, что неприятно.';
  if (fb.load === 'Тяжело' || fb.pain === 'Немного') return 'В прошлый раз было непросто. Сегодня сделайте на один подход меньше и двигайтесь медленнее.';
  if (fb.load === 'Легко') return 'В прошлый раз было легко. Сегодня делайте столько же, но медленнее.'; return ''; }

// ---------- ссылка на кабинет (#me=…): вся информация внутри самой ссылки, после «#», на сервер она не уходит ----------
const VIEWS = new Set(['front', 'right', 'back', 'left', 'squat']), MK = /^[A-Za-z]{2,24}$/, ZK = /^[a-z_]{2,30}$/, TXT = /^[\p{L}\d\s.,–\-%°()]{0,60}$/u, UNITS = new Set(['', '°', '% роста', ' см', ' % роста']);
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi, when = t => num(t, 1.7e12, Date.now() + DAY);
/** Данные из ссылки приходят с чужого устройства: берем только ожидаемые поля и значения, остальное отбрасываем. */
export function cleanCabinet(o) {
  if (!o || typeof o !== 'object' || o.v !== 1 || !Array.isArray(o.q)) throw new Error('bad cabinet');
  const q = o.q.slice(-6).filter(r => r && when(r.t) && r.by && typeof r.by === 'object' && Array.isArray(r.zones)).map(r => { const by = {};
    for (const [v, l] of Object.entries(r.by)) if (VIEWS.has(v) && Array.isArray(l)) by[v] = l.slice(0, 12).filter(m => m && MK.test(m.key || '') && num(m.v, -400, 400)).map(m => ({ key: m.key, v: m.v, err: num(m.err, 0, 50) ? m.err : 0, unit: UNITS.has(m.unit) ? m.unit : '',
      ...(typeof m.name === 'string' && TXT.test(m.name) ? { name: m.name } : {}), ...(typeof m.dir === 'string' && TXT.test(m.dir) ? { dir: m.dir } : {}), ...(m.suspect ? { suspect: true } : {}) }));
    return { t: r.t, by, h: num(r.h, 100, 230) ? r.h : 0, zones: r.zones.slice(0, 40).filter(z => z && ZK.test(z.id || '') && ['RIGHT', 'LEFT'].includes(z.side) && ['WEAK', 'SHORT', 'HYPER'].includes(z.k)).map(z => ({ id: z.id, side: z.side, k: z.k, ...(num(z.d, 0, 3) ? { d: z.d } : {}), ...(z.c ? { c: 1 } : {}), ...(MK.test(z.key || '') ? { key: z.key } : {}) })) }; });
  if (!q.length) throw new Error('no tests');
  const d = (Array.isArray(o.d) ? o.d : []).slice(-200).filter(r => isPair(r) && /^pair:[a-z_]{2,30}$/.test(r.id) && when(r.t)).map(r => ({ id: r.id, t: r.t }));
  const f = (Array.isArray(o.f) ? o.f : []).slice(-60).filter(r => r && when(r.t) && ['Легко', 'В самый раз', 'Тяжело'].includes(r.load) && ['Нет', 'Немного', 'Сильный'].includes(r.pain)).map(r => ({ t: r.t, load: r.load, pain: r.pain, done: num(r.done, 0, 20) ? r.done : 0, ...(GOALS.some(g => g[0] === r.z) ? { z: r.z } : {}) }));
  // убранные после боли упражнения и отметка «сначала к врачу» переезжают вместе с программой
  const n = [...new Set((Array.isArray(o.n) ? o.n : []).filter(x => typeof x === 'string' && ZK.test(x)))].slice(0, 20), x = ['1', 'urgent'].includes(o.x) ? o.x : '';
  return { v: 1, q, d, f, n, x, g: GOALS.some(x => x[0] === o.g) ? o.g : '' };
}
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
export async function packCabinet(o) { const raw = new TextEncoder().encode(JSON.stringify(cleanCabinet(o))); return typeof CompressionStream === 'undefined' ? '0' + b64(raw) : '1' + b64(await pipe(raw, new CompressionStream('deflate-raw'))); }
export async function unpackCabinet(code) { if (!/^[01][A-Za-z0-9_-]{20,60000}$/.test(code || '')) throw new Error('bad link');
  let u = un64(code.slice(1)); if (code[0] === '1') u = await pipe(u, new DecompressionStream('deflate-raw')); if (u.length > 4e5) throw new Error('too big'); return cleanCabinet(JSON.parse(new TextDecoder().decode(u))); }
/** Слияние: ничего не теряем и не задваиваем. */
export const mergeRows = (a, b, key) => { const m = new Map(); for (const r of [...a, ...b]) if (!m.has(key(r))) m.set(key(r), r); return [...m.values()].sort((x, y) => x.t - y.t); };

// ---------- напоминания в календарь телефона ----------
const WD = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], p2 = n => String(n).padStart(2, '0'), stamp = d => `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(d.getHours())}${p2(d.getMinutes())}00`;
/** Первое занятие завтра или сегодня, если время еще не прошло и сегодня не занимались; дальше три дня в неделю до повторного теста. */
export function reminderPlan({ hour, doneToday, retestAt, now = Date.now() }) {
  const s = new Date(now); s.setHours(hour, 0, 0, 0); if (doneToday || +s <= now + 30 * 6e4) s.setDate(s.getDate() + (doneToday ? 2 : 1));
  const days = [0, 2, 4].map(k => WD[(s.getDay() + k) % 7]), end = new Date(s); end.setMinutes(15);
  const stop = new Date(Math.max(retestAt, +s + DAY)), r = new Date(stop); r.setHours(hour, 0, 0, 0); stop.setHours(23, 59, 0, 0);
  const rule = `FREQ=WEEKLY;BYDAY=${days.join(',')};UNTIL=${stamp(stop)}`;
  return { start: +s, days, rule, retest: +r, startS: stamp(s), endS: stamp(end), retestS: stamp(r), retestE: stamp(new Date(+r + 9e5)) };
}
export function reminderIcs(pl, url) { const ev = (uid, a, b, sum, rule) => ['BEGIN:VEVENT', 'UID:' + uid + '@bodypassport.app', 'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + a, 'DTEND:' + b, ...(rule ? ['RRULE:' + rule] : []), 'SUMMARY:' + sum, 'DESCRIPTION:' + url, 'URL:' + url, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:' + sum, 'END:VALARM', 'END:VEVENT'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BodyPassport//RU', ...ev('bp-train', pl.startS, pl.endS, 'Занятие BodyPassport\\, до 10 минут', pl.rule), ...ev('bp-retest', pl.retestS, pl.retestE, 'Повторный тест осанки'), 'END:VCALENDAR'].join('\r\n'); }
export const googleCal = (pl, url, tz) => 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: 'Занятие BodyPassport, до 10 минут', details: 'Повторный тест: ' + pl.retestS.slice(6, 8) + '.' + pl.retestS.slice(4, 6) + '\n' + url, dates: pl.startS + '/' + pl.endS, recur: 'RRULE:' + pl.rule, ...(tz ? { ctz: tz } : {}) });
