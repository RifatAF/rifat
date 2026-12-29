import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { personState, personPairs, sessionIds, dayAdvice, cleanCabinet, packCabinet, unpackCabinet, mergeRows, reminderPlan, reminderIcs, googleCal, PROGRAM } from '../js/personplan.js';
import { guideLang } from '../js/lang.js';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), T = JSON.parse(rd('data/pairs.json')), D = JSON.parse(rd('data/demo-quick.json')), DAY = 864e5;
const at = (d, h = 12) => +new Date(2026, 11, 24 + d, h), q = D.tests[0].a.quick, rec = t => ({ t, by: q.by, zones: q.zones, h: 170 });
const mark = (d, id = 'ball_pec') => ({ id: 'pair:' + id, t: at(d) });

test('план: день без отметок, неделя 3 занятия, повторный тест через 4 недели', () => {
  const log = [rec(at(0))], a = personState({ log, now: at(0) });
  assert.equal(a.doneToday, false); assert.equal(a.sessions, 0); assert.equal(a.due, false); assert.equal(new Date(a.retestAt).toDateString(), new Date(2027, 0, 21).toDateString());
  const b = personState({ log, done: [mark(0), mark(0, 'y_prone'), mark(2), mark(4)], now: at(4, 20) });
  assert.equal(b.sessions, 3); assert.equal(b.inWeek, 3); assert.equal(b.doneToday, true); assert.equal(b.turn, 2, 'после отметок сегодня пара не меняется');
  const c = personState({ log, done: [mark(0), mark(8)], now: at(9) }); assert.equal(c.week, 1); assert.equal(c.inWeek, 1); assert.equal(c.yesterday, true);
  assert.equal(personState({ log, now: at(28, 1) }).due, true); assert.equal(personState({ log, now: at(27, 23) }).due, false);
  assert.equal(personState({ log, done: [{ id: 'glute_bridge', t: at(0) }], now: at(1) }).sessions, 0, 'чужие отметки не считаем');
});
test('пары: выбранная область всегда первой; ровный результат не оставляет без занятия; без мяча', () => {
  const l = personPairs(rec(1), '', T); assert.ok(l.length >= 1);
  const last = l.at(-1).zone.id; assert.equal(personPairs(rec(1), last, T)[0].zone.id, last);
  const none = T.zones.map(z => z.id).find(id => !l.some(p => p.zone.id === id)); if (none) { const g = personPairs(rec(1), none, T); assert.equal(g[0].zone.id, none); assert.equal(g[1].zone.id, l[0].zone.id); }
  const clean = personPairs({ by: {}, zones: [] }, '', T); assert.equal(clean.length, 2); assert.equal(personPairs({ by: {}, zones: [] }, 'neck', T)[0].zone.id, 'neck');
  for (const p of [...l, ...clean]) { const n = sessionIds(p, T, true); assert.ok(n.length && n.every(id => T.cards[id].type !== 'massage')); }
});
test('программа: занятия по неделям, название в одном месте', () => {
  const log = [rec(at(0))], s = personState({ log, done: [mark(0), mark(2), mark(8), mark(27)], now: at(27, 20) }); assert.deepEqual(s.weeks, [2, 1, 0, 1]);
  assert.deepEqual(personState({ log, now: at(0) }).weeks, [0, 0, 0, 0]); assert.match(PROGRAM, /4 недели/);
});
test('язык: русский и соседние без строки, остальным предлагаем гид', () => {
  assert.equal(guideLang(['en-US', 'ru-RU']), 'ru'); assert.equal(guideLang(['kk']), 'ru'); assert.equal(guideLang([]), 'ru');
  assert.equal(guideLang(['ja-JP', 'en']), 'ja'); assert.equal(guideLang(['en-US', 'ja']), 'en'); assert.equal(guideLang(['es-AR']), 'en');
});
test('подсказка на сегодня по прошлым ответам', () => { assert.equal(dayAdvice(null), ''); assert.match(dayAdvice({ load: 'Легко', pain: 'Сильный' }), /врачу/); assert.match(dayAdvice({ load: 'Тяжело', pain: 'Нет' }), /меньше/); });
test('ссылка на кабинет: туда и обратно без потерь, чужое и опасное отбрасывается', async () => {
  const now = Date.now() - DAY, o = { v: 1, q: [rec(now)], d: [{ id: 'pair:ball_pec', t: now }], f: [{ t: now, load: 'Легко', pain: 'Нет', done: 3 }], g: 'neck' };
  const code = await packCabinet(o); assert.ok(code.length < 4000, 'длина ' + code.length); const r = await unpackCabinet(code);
  assert.equal(r.q[0].by.front.length, q.by.front.length); assert.equal(r.q[0].by.right[1].unit, q.by.right[1].unit); assert.equal(r.q[0].zones.length, q.zones.length); assert.equal(r.g, 'neck'); assert.equal(r.d.length, 1);
  const x = '<img src=x onerror=alert(1)>', bad = cleanCabinet({ v: 1, q: [{ t: now, h: 9, by: { front: [{ key: 'headTilt', v: 1, unit: x, name: x, dir: x }, { key: x, v: 1 }], evil: [] }, zones: [{ id: x, side: 'LEFT', k: 'WEAK' }] }], d: [{ id: 'pair:' + x, t: now }], f: [{ t: now, load: x, pain: x }], g: x });
  assert.doesNotMatch(JSON.stringify(bad), /[<>]/); assert.equal(bad.q[0].by.front.length, 1);
  for (const c of ['', '1', 'zzz', '1' + 'A'.repeat(50)]) await assert.rejects(() => unpackCabinet(c)); assert.throws(() => cleanCabinet({ v: 1, q: [] }));
  assert.equal(mergeRows(r.q, [rec(now), rec(now + 5)], z => z.t).length, 2);
});
test('напоминания: не сегодня, если уже занимался; три дня в неделю до повторного теста', () => {
  const p = reminderPlan({ hour: 19, doneToday: true, retestAt: at(28), now: at(0) }); assert.equal(new Date(p.start).getDate(), 26); assert.equal(p.days.length, 3); assert.equal(new Set(p.days).size, 3);
  assert.equal(new Date(reminderPlan({ hour: 19, doneToday: false, retestAt: at(28), now: at(0) }).start).getDate(), 24); assert.equal(new Date(reminderPlan({ hour: 8, doneToday: false, retestAt: at(28), now: at(0) }).start).getDate(), 25);
  const ics = reminderIcs(p, 'https://x/'); assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2); assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=/); assert.match(googleCal(p, 'https://x/', 'Europe/Moscow'), /recur=RRULE/);
});
test('тексты кабинета: без тире, обещаний и состояний мышц; запасной путь камеры есть', () => {
  const s = rd('js/person.js'); for (const w of ['—', '–', 'вылеч', 'гарант', 'гипертонус', 'спазм']) assert.ok(!s.includes(w), w);
  assert.match(rd('js/quick.js'), /Q\.self && !Q\.pub \? '' : `<label class="mt-glass"/);
});

test('статистика: белый список, лишнее и чужое не проходит, суммы верные', async () => {
  const { cleanProgress, totals, STATS_VER } = await import('../api/progress.js'), id = 'A'.repeat(22), ok = { v: STATS_VER, id, k: 'session', n: 1, w: 0, zone: 'neck', load: 'Легко', pain: 'Нет', done: 3 };
  assert.deepEqual(cleanProgress({ ...ok, name: 'Иван', deg: 15 }).row, { k: 'session', n: 1, w: 0, zone: 'neck', load: 'Легко', pain: 'Нет', done: 3 });
  for (const b of [null, { ...ok, id: '../x' }, { ...ok, v: 'old' }, { ...ok, pain: 'болит сильно тут' }, { ...ok, n: 1.5 }, { ...ok, k: 'zzz' }]) assert.equal(cleanProgress(b), null);
  assert.deepEqual(cleanProgress({ v: STATS_VER, id, k: 'start', src: 'youtube/x', goal: 'x', found: ['neck', 'neck', 'evil'] }).row, { k: 'start', goal: null, found: ['neck'] });
  const S = n => ({ k: 'session', n, w: n > 2 ? 1 : 0, zone: 'neck', load: 'Легко', pain: n === 3 ? 'Сильный' : 'Нет' }), P = n => new Map(Array.from({ length: n }, (_, i) => ['p' + i, i ? [S(1)] : [{ k: 'start', goal: 'neck', found: ['core'] }, S(1), S(2), S(3), { k: 'retest', n: 2, days: 28, sessions: 9, from: 5, to: 3, better: 2, same: 3, worse: 0 }]]));
  assert.deepEqual(totals(P(9)), { people: 9, sessions: 11, small: true, need: 10 }, 'малую группу не раскрываем');
  const t = totals(P(10)); assert.equal(t.sessions, 12); assert.deepEqual(t.did, { 1: 10, 3: 1, 6: 0, 12: 0 }); assert.deepEqual(t.weeks, [10, 1, 0, 0]); assert.equal(t.byZone.neck.strong, 1); assert.deepEqual(t.retest, { people: 1, small: true });
  assert.match(rd('worker/index.js'), /norms, progress, relay/); assert.match(rd('privacy.html'), /id="stats"/);
});
test('убранное после боли упражнение не возвращается, даже если пара остается пустой', () => {
  const p = personPairs({ by: {}, zones: [] }, 'core', T)[0]; assert.ok(!sessionIds(p, T, false, ['ball_low_back']).includes('ball_low_back')); assert.deepEqual(sessionIds(p, T, true, ['knees_to_chest', 'dead_bug', 'ball_low_back']), []);
});

test('программа от специалиста: 4 недели с дня передачи, имя и ящик проходят проверку, лишнее нет', async () => {
  const { cleanCabinet, personState } = await import('../js/personplan.js'), now = Date.now(), t = now - 40 * 864e5, q = [{ t, s: now, by: { front: [] }, zones: [], h: 0 }];
  const c = cleanCabinet({ v: 1, q, a: 'Рифат Аюпов', b: { i: 'a'.repeat(46), k: 'b'.repeat(43), z: 1 } }); assert.equal(c.q[0].s, now); assert.equal(c.a, 'Рифат Аюпов'); assert.deepEqual(Object.keys(c.b), ['i', 'k']);
  assert.equal(personState({ log: c.q }).due, false, 'старый скрининг не требует сразу повторить тест'); assert.equal(personState({ log: [{ ...q[0], s: 0 }] }).due, true);
  const bad = cleanCabinet({ v: 1, q, a: '<img onerror=1>', b: { i: '../x', k: 'k' } }); assert.ok(!('a' in bad) && !('b' in bad));
});

test('разметка снимка: стоящий человек проходит, улетевшие точки нет', async () => {
  let plausible; try { ({ plausible } = await import('../js/core.js')); } catch (e) { const s = (await import('node:fs')).readFileSync(new URL('../js/core.js', import.meta.url), 'utf8'), m = /export (function plausible[\s\S]*? })\n/.exec(s); plausible = new Function('return ' + m[1])(); }
  const L = o => { const l = Array.from({ length: 33 }, () => ({ x: .5, y: .5 })); for (const [k, v] of Object.entries(o)) l[k] = { x: v[0], y: v[1] }; return l; };
  const ok = { 7: [.5, .15], 8: [.5, .15], 11: [.47, .25], 12: [.47, .25], 23: [.5, .49], 24: [.5, .49], 27: [.5, .85], 28: [.5, .85] };
  assert.equal(plausible(L(ok)), true); assert.equal(plausible(L({ ...ok, 7: [.67, .46], 8: [.67, .46], 11: [.51, .35], 12: [.51, .35], 23: [-.3, .2], 24: [-.3, .2] })), false, 'как на снимке Рифата'); assert.equal(plausible(null), false);
});

// ---------- путь новичка с ролика, 29.12.2026 ----------
test('короткий список противопоказаний закрывает все признаки полного', () => { const s = rd('js/person.js'), a = rd('js/auth.js');
  const full = [...a.slice(a.indexOf('export const FLAGS'), a.indexOf('const RF_DAYS')).matchAll(/\['(\w+)', '/g), ...s.slice(s.indexOf('const PFLAGS'), s.indexOf('export const doctor')).matchAll(/\['(\w+)', '/g)].map(m => m[1]);
  const short = [...s.slice(s.indexOf('export const SAFE_SHORT'), s.indexOf('function safety(cont)')).matchAll(/\['([a-z ]+)', '/g)].flatMap(m => m[1].split(' '));
  assert.equal(full.length, 12); assert.deepEqual([...new Set(short)].sort(), [...full].sort()); });
test('съемка новичка: отказ в камере не тупик, модель качается заранее, после чистых снимков сразу отчет', () => { const q = rd('js/quick.js'), c = rd('js/core.js');
  for (const id of ['chagain', 'chup', 'chtry']) assert.ok(q.includes(`id="${id}"`) && q.includes(`'#${id}'`), id);
  assert.match(q.slice(q.indexOf('function pubPrep()'), q.indexOf('function pubCheck()')), /prefetchPose\(\)/); assert.match(q, /&& !Q\.views\[w\.id\]\.issue\) \? pubResult\(\) : pubCheck\(\)/);
  // экран человека без инклинометра и «Свет», у специалиста они остаются
  const pub = q.slice(q.indexOf('function camPub('), q.indexOf('function camHelp(')); assert.ok(!/qinc|qlight/.test(pub)); assert.ok(/id="qhint"/.test(pub) && /id="qlevel"/.test(pub) && /id="qfile"/.test(pub));
  assert.match(c, /device\.iosWeb && !device\.camera/); });
test('напоминание о тесте на вечер: одно событие, свой язык и адрес', async () => { const { laterIcs } = await import('../js/cabinetdata.js'), x = laterIcs('20261229T200000', '20261229T201000', 'ru');
  assert.equal(x.match(/BEGIN:VEVENT/g).length, 1); assert.ok(x.includes('URL:https://bodypassport.app/test') && x.includes('DTSTART:20261229T200000') && x.includes('5 минут') && x.includes('осанки BodyPassport\\, 5')); assert.ok(laterIcs('a', 'b', 'en').includes('https://bodypassport.app/en')); });
