// Состав программы человека и проверка ее полей: общий файл телефона (js/personplan.js) и сервера (api/cabinet.js). Без импортов: сборка сервера не должна тянуть экраны и 3D.
const DAY = 864e5;
export const GOALS = [['neck', 'Шея'], ['upper_back', 'Плечи и верх спины'], ['core', 'Поясница и живот'], ['glutes', 'Таз и ягодицы'], ['glute_side', 'Колени']];
export const isPair = r => r && typeof r.id === 'string' && r.id.startsWith('pair:') && Number.isFinite(r.t);
const p2 = n => String(n).padStart(2, '0');
export const stamp = d => `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(d.getHours())}${p2(d.getMinutes())}00`;
const VIEWS = new Set(['front', 'right', 'back', 'left', 'squat']), MK = /^[A-Za-z]{2,24}$/, ZK = /^[a-z_]{2,30}$/, TXT = /^[\p{L}\d\s.,–\-%°()]{0,60}$/u, UNITS = new Set(['', '°', '% роста', ' см', ' % роста']);
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi, when = t => num(t, 1.7e12, Date.now() + DAY);
/** Данные из ссылки приходят с чужого устройства: берем только ожидаемые поля и значения, остальное отбрасываем. */
export function cleanCabinet(o) {
  if (!o || typeof o !== 'object' || o.v !== 1 || !Array.isArray(o.q)) throw new Error('bad cabinet');
  const q = o.q.slice(-6).filter(r => r && when(r.t) && r.by && typeof r.by === 'object' && Array.isArray(r.zones)).map(r => { const by = {};
    for (const [v, l] of Object.entries(r.by)) if (VIEWS.has(v) && Array.isArray(l)) by[v] = l.slice(0, 12).filter(m => m && MK.test(m.key || '') && num(m.v, -400, 400)).map(m => ({ key: m.key, v: m.v, err: num(m.err, 0, 50) ? m.err : 0, unit: UNITS.has(m.unit) ? m.unit : '',
      ...(typeof m.name === 'string' && TXT.test(m.name) ? { name: m.name } : {}), ...(typeof m.dir === 'string' && TXT.test(m.dir) ? { dir: m.dir } : {}), ...(m.suspect ? { suspect: true } : {}) }));
    return { t: r.t, ...(when(r.s) && r.s > r.t ? { s: r.s } : {}), ...(typeof r.m === 'string' && ZK.test(r.m) ? { m: r.m } : {}), by, h: num(r.h, 100, 230) ? r.h : 0, zones: r.zones.slice(0, 40).filter(z => z && ZK.test(z.id || '') && ['RIGHT', 'LEFT'].includes(z.side) && ['WEAK', 'SHORT', 'HYPER'].includes(z.k)).map(z => ({ id: z.id, side: z.side, k: z.k, ...(num(z.d, 0, 3) ? { d: z.d } : {}), ...(z.c ? { c: 1 } : {}), ...(MK.test(z.key || '') ? { key: z.key } : {}) })) }; });
  if (!q.length) throw new Error('no tests');
  const d = (Array.isArray(o.d) ? o.d : []).slice(-200).filter(r => isPair(r) && /^pair:[a-z_]{2,30}$/.test(r.id) && when(r.t)).map(r => ({ id: r.id, t: r.t }));
  const f = (Array.isArray(o.f) ? o.f : []).slice(-60).filter(r => r && when(r.t) && ['Легко', 'В самый раз', 'Тяжело'].includes(r.load) && ['Нет', 'Немного', 'Сильный'].includes(r.pain)).map(r => ({ t: r.t, load: r.load, pain: r.pain, done: num(r.done, 0, 20) ? r.done : 0, ...(GOALS.some(g => g[0] === r.z) ? { z: r.z } : {}) }));
  // убранные после боли упражнения и отметка «сначала к врачу» переезжают вместе с программой
  const n = [...new Set((Array.isArray(o.n) ? o.n : []).filter(x => typeof x === 'string' && ZK.test(x)))].slice(0, 20), x = ['1', 'urgent'].includes(o.x) ? o.x : '';
  // программу передал специалист: от кого и ящик, куда телефон шлет отметки занятий (только запись, зашифровано ключом из ссылки)
  const b = o.b && /^[A-Za-z0-9_-]{16,64}$/.test(o.b.i || '') && /^[A-Za-z0-9_-]{43}$/.test(o.b.k || '') ? { i: o.b.i, k: o.b.k } : null, a = typeof o.a === 'string' && /^[\p{L}\d\s.,\-]{1,60}$/u.test(o.a) ? o.a : '';
  return { v: 1, q, d, f, n, x, g: GOALS.some(x => x[0] === o.g) ? o.g : '', ...(b ? { b } : {}), ...(a ? { a } : {}) };
}
/** Тексты календаря: занятие, повторный тест. Этим файлом пользуется и сервер, поэтому без словаря. */
export const CAL = { ru: ['Занятие BodyPassport, до 10 минут', 'Повторный тест осанки'], en: ['BodyPassport session, up to 10 min', 'Repeat posture test'], ja: ['BodyPassport エクササイズ（10分以内）', '姿勢の再チェック'] };
export function reminderIcs(pl, url, l = 'ru') { const c = (CAL[l] || CAL.ru).map(x => x.replace(/,/g, '\\,')); const ev = (uid, a, b, sum, rule) => ['BEGIN:VEVENT', 'UID:' + uid + '@bodypassport.app', 'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + a, 'DTEND:' + b, ...(rule ? ['RRULE:' + rule] : []), 'SUMMARY:' + sum, 'DESCRIPTION:' + url, 'URL:' + url, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:' + sum, 'END:VALARM', 'END:VEVENT'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BodyPassport//' + l.toUpperCase(), ...ev('bp-train', pl.startS, pl.endS, c[0], pl.rule), ...ev('bp-retest', pl.retestS, pl.retestE, c[1]), 'END:VCALENDAR'].join('\r\n'); }
/** Одно событие на вечер «пройти тест осанки»: для телефона (файл) и для сервера (iPhone). */
const LATER = { ru: 'Тест осанки BodyPassport, 5 минут', en: 'BodyPassport posture check, 5 min', ja: 'BodyPassport 姿勢チェック（5分）' };
export function laterIcs(a, b, l = 'ru') { const sum = (LATER[l] || LATER.ru).replace(/,/g, '\\,'), url = 'https://bodypassport.app' + (l === 'en' || l === 'ja' ? `/${l}` : '/test');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BodyPassport//' + l.toUpperCase(), 'BEGIN:VEVENT', 'UID:bp-later@bodypassport.app', 'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + a, 'DTEND:' + b, 'SUMMARY:' + sum, 'DESCRIPTION:' + url, 'URL:' + url, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:' + sum, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'); }
