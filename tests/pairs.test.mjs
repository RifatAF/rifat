import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setPairs, pickPairs, todayPairs, doseText, cardWords, factOf, pairsSection, cardHtml } from '../js/pairs.js';
import { existsSync } from 'node:fs';

const T = setPairs(JSON.parse(readFileSync(new URL('../data/pairs.json', import.meta.url), 'utf8')));
const M = JSON.parse(readFileSync(new URL('../data/muscles.json', import.meta.url), 'utf8')).muscles;
const m = (key, v, err, unit) => ({ key, v, err, unit });

test('таблица: 5 зон, у каждой массаж + растяжка и укрепление, мышцы есть в базе', () => {
  assert.equal(T.zones.length, 5);
  for (const z of T.zones) {
    for (const id of [...z.weak, ...z.tight]) assert.ok(M[id], `${z.id}: нет мышцы ${id}`);
    assert.equal(z.relax.length, 2, z.id); assert.equal(T.cards[z.relax[0]].type, 'massage'); assert.equal(T.cards[z.relax[1]].type, 'stretch');
    assert.equal(T.cards[z.strengthen].type, 'strength', z.id);
  }
});
test('дополнительные наборы (поясница, колени): карточки есть, по фото не назначаются, занятие до 10 минут', async () => {
  const { cardSec, zoneIds } = await import('../js/pairs.js'), { personPairs, sessionIds } = await import('../js/personplan.js');
  for (const z of T.extra) { assert.ok(T.zones.some(x => x.id === z.of), z.id); assert.ok(!T.zones.some(x => x.id === z.id)); for (const id of zoneIds(z)) assert.ok(T.cards[id], id); assert.ok(zoneIds(z).reduce((a, id) => a + cardSec(T.cards[id]), 0) <= 600, z.id); }
  const rec = { zones: [], by: {} }, ids = g => personPairs(rec, g, T).map(p => p.zone.id);
  assert.deepEqual(ids('core'), ['core', 'low_back', 'upper_back']); assert.deepEqual(ids('glute_side'), ['glute_side', 'knee', 'upper_back']); assert.deepEqual(ids('neck'), ['neck', 'upper_back']);
  const knee = personPairs(rec, 'glute_side', T)[1]; assert.deepEqual(sessionIds(knee, T), ['calf_wall_stretch', 'knee_extension', 'adductor_lift']);
  // икра по замеру длинная: не растягиваем, укрепление остается
  const tight = personPairs({ zones: [{ id: 'calf', side: 'LEFT', k: 'WEAK' }], by: {} }, 'glute_side', T).find(p => p.zone.id === 'knee'); assert.deepEqual(sessionIds(tight, T), ['knee_extension', 'adductor_lift']);
});
test('карточки: 3 шага, все поля, текст с цифрой клиента до 40 слов, схема существует', () => {
  for (const [id, c] of Object.entries(T.cards)) {
    assert.equal(c.steps.length, 3, id);
    for (const k of ['title', 'dose', 'why', 'feel', 'mistake', 'stop']) assert.ok(c[k], `${id}: нет ${k}`);
    assert.ok(cardWords(c) <= 34, `${id}: ${cardWords(c)} слов`); // + «у вас плечи впереди таза на 3 см» = до 40
    if (c.sided) assert.ok(c.weakDose && c.otherDose, id);
    assert.match(id, /^[a-z0-9_]+$/, 'имя файла видео латиницей');
  }
});
test('слабые нижние трапеции и ромбовидные → сначала грудные, потом «Буква Y»', () => {
  const zones = [{ id: 'lower_trap', side: 'RIGHT', k: 'WEAK', d: 2 }, { id: 'lower_trap', side: 'LEFT', k: 'WEAK', d: 2 }, { id: 'rhomboid', side: 'RIGHT', k: 'WEAK', d: 2 }];
  const by = { right: [m('shoulderShift', 3.2, 1.5, ' см')], left: [m('shoulderShift', 2.8, 1.5, ' см')] };
  const [p] = pickPairs(zones, by);
  assert.equal(p.zone.id, 'upper_back'); assert.deepEqual(p.relax, ['ball_pec', 'pec_wall_stretch']); assert.equal(p.strengthen, 'y_prone');
  assert.equal(p.side, null); assert.equal(p.fact.text, 'плечи впереди таза на 3 см');
});
test('сторона: слабая средняя ягодичная справа → справа 2 подхода, слева 1', () => {
  const zones = [{ id: 'glute_med', side: 'RIGHT', k: 'WEAK', d: 2 }, { id: 'adductors', side: 'RIGHT', k: 'SHORT', d: 1 }];
  const [p] = pickPairs(zones, { front: [m('kneeR', 9, 5, '°')] });
  assert.equal(p.zone.id, 'glute_side'); assert.equal(p.side, 'RIGHT'); assert.equal(p.fact.text, 'правое колено уходит внутрь на 9°');
  assert.equal(doseText(T.cards.clamshell, p.side), 'Справа 2 × 15, слева 1 × 15');
  assert.equal(doseText(T.cards.glute_bridge, p.side), '2 подхода по 12 раз');
});
test('выраженная зона первой, слабая мышца весит больше антагониста', () => {
  const zones = [{ id: 'pec_minor', side: 'RIGHT', k: 'SHORT', d: 1 }, { id: 'deep_neck_flex', side: 'RIGHT', k: 'WEAK', d: 3 }, { id: 'deep_neck_flex', side: 'LEFT', k: 'WEAK', d: 3 }];
  const l = pickPairs(zones, {});
  assert.deepEqual(l.map(p => p.zone.id), ['neck', 'upper_back']);
  assert.equal(l[0].fact.text, 'голова уходит вперёд'); // без замера общая фраза
});
test('не растягиваем длинную мышцу: sway back (сгибатели бедра слабые) → в паре ягодиц нет выпада', () => {
  const zones = [{ id: 'glute_max', side: 'RIGHT', k: 'WEAK', d: 2 }, { id: 'glute_max', side: 'LEFT', k: 'WEAK', d: 2 }, { id: 'iliopsoas', side: 'RIGHT', k: 'WEAK', d: 1 }];
  const [p] = pickPairs(zones, {});
  assert.equal(p.zone.id, 'glutes'); assert.deepEqual(p.relax, ['ball_quad']); assert.deepEqual(p.dropped, ['hip_flexor_stretch']);
});
test('без роста клиента: проценты роста в сантиметры для 170 см', () => {
  const z = T.zones.find(x => x.id === 'glutes');
  assert.equal(factOf(z, { right: [m('hipShift', 2.6, .9, '% роста')] }).text, 'таз впереди стоп примерно на 4 см');
});
test('замер в пределах погрешности или не в ту сторону: цифры нет', () => {
  const z = T.zones.find(x => x.id === 'neck');
  assert.equal(factOf(z, { right: [m('headForward', 3, 4, '°')] }).n, false);
  assert.equal(factOf(z, { right: [m('headForward', -9, 4, '°')] }).n, false);
  assert.equal(factOf(z, { right: [m('headForward', 9, 4, '°'), m('headForward', 9, 4, '°')], left: [{ ...m('headForward', 40, 4, '°'), suspect: true }] }).text, 'голова впереди плеч на 9°');
});
test('на сегодня одна пара и вторая по желанию; без зон пусто', () => {
  const l = [{ zone: { id: 'a' } }, { zone: { id: 'b' } }, { zone: { id: 'c' } }];
  assert.deepEqual(todayPairs(l).map(p => p.zone.id), ['a', 'b']);
  assert.deepEqual(todayPairs(l, 1).map(p => p.zone.id), ['b', 'c']);
  assert.deepEqual(todayPairs(l.slice(0, 1)).map(p => p.zone.id), ['a']);
  assert.deepEqual(pickPairs([], {}), []); assert.equal(pairsSection([]), '');
});
test('карточка: место под видео с файлом video/, постер до видео, кнопка 3D, текст экранирован', () => {
  const h = cardHtml('ball_quad', T.cards.ball_quad, { fact: { text: 'плечи <впереди>' } });
  assert.match(h, /data-src="video\/ball_quad\.mp4"/); assert.match(h, /data-poster="video\/ball_quad\.jpg"/);
  assert.match(h, /muted loop playsinline/); assert.doesNotMatch(h, /data-motion/); assert.match(h, /data-m3="ball_quad"/); assert.match(h, /плечи &lt;впереди&gt;/);
  assert.match(h, /Стоп, если:/);
});
test('ролики: у каждой карточки есть video/<id>.mp4 и постер, рисованной анимации нет', () => {
  for (const id of Object.keys(T.cards)) {
    for (const ext of ['mp4', 'jpg']) assert.ok(existsSync(new URL(`../video/${id}.${ext}`, import.meta.url)), `${id}: нет video/${id}.${ext}`);
  }
  assert.ok(!existsSync(new URL('../js/exmotion.js', import.meta.url)));
});

test('сессия: таймер берет секунды удержания, кнопки «Сделано» и вопросы в конце', async () => {
  const { holdSec, feedbackTip } = await import('../js/pairs.js');
  assert.equal(holdSec(T.cards.pec_wall_stretch, 'RIGHT'), 30); assert.equal(holdSec(T.cards.ball_pec), 60);
  assert.equal(holdSec(T.cards.chin_nod_wall), 10); assert.equal(holdSec(T.cards.glute_bridge), 0);
  const h = cardHtml('pec_wall_stretch', T.cards.pec_wall_stretch, { side: 'RIGHT' });
  assert.match(h, /data-timer="30"/); assert.match(h, /data-done="pec_wall_stretch"/); assert.match(h, /Стоп, если/);
  assert.doesNotMatch(cardHtml('glute_bridge', T.cards.glute_bridge), /data-timer/);
  assert.match(feedbackTip('Легко', 'Сильный'), /врачу/); assert.match(feedbackTip('Тяжело', 'Нет'), /меньше/);
  assert.match(feedbackTip('Легко', 'Нет'), /медленнее/); assert.equal(feedbackTip(), '');
});

test('занятие по экранам: длительность по дозировке, фразы помощника без слов-команд, окно без неверного ролика', async () => {
  const { cardSec, segments, PREP, INTRO, twoSides, pairPhrases, voiceIntro, VOICE } = await import('../js/pairs.js');
  const own = PREP + INTRO; assert.equal(cardSec(T.cards.glute_bridge), 2 * 12 * 5 + 30 + own);
  assert.equal(cardSec(T.cards.ball_quad), 60 * 2 + 10 + own); assert.equal(cardSec({ dose: '' }), 120 + own);
  // время упражнения не съедает объяснение: каждая часть длится столько, сколько написано в дозировке
  assert.deepEqual(segments(T.cards.glute_bridge).map(x => x.k), ['hold']); assert.deepEqual(segments(T.cards.ball_low_back).map(x => [x.k, x.sec]), [['hold', 30], ['change', 10], ['hold', 30]]);
  assert.deepEqual(segments(T.cards.hip_flexor_stretch).map(x => [x.k, x.sec]), [['hold', 65], ['change', 10], ['hold', 65]]); assert.deepEqual(segments(T.cards.chin_nod_wall).map(x => [x.k, x.sec]), [['hold', 145]]);
  for (const [id, c] of Object.entries(T.cards)) { assert.ok(Array.isArray(c.need) && c.need.every(n => ['коврик', 'мяч', 'стена', 'полотенце', 'стул'].includes(n)), id + ': что приготовить'); assert.equal(c.type === 'massage', c.need.includes('мяч'), id);
    for (const sd of [null, 'RIGHT', 'LEFT']) for (const x of segments(c, sd)) assert.ok(x.label && x.sec > 0 && pairPhrases(T).includes(x.say), id + ': ' + x.say); }
  for (const z of T.zones) assert.ok([...z.relax, z.strengthen].reduce((a, id) => a + cardSec(T.cards[id]), 0) <= 600, z.id + ': занятие до 10 минут');
  for (const c of Object.values(T.cards)) { const s = cardSec(c); assert.ok(s >= 45 && s <= 300, c.title); }
  assert.ok(twoSides(T.cards.ball_quad)); assert.ok(!twoSides(T.cards.glute_bridge));
  const ph = pairPhrases(T); assert.ok(ph.length > 50); assert.ok(ph.every(x => !/дальше|далее/i.test(x)), 'голос не должен произносить команду «дальше»');
  const intro = voiceIntro(T.cards.glute_bridge, 2, 3); assert.equal(intro[0], VOICE.num(2, 3)); assert.ok(intro.slice(1).every(x => ph.includes(x)), 'каждая фраза вступления озвучивается при сборке');
  for (const [id, c] of Object.entries(T.cards)) { assert.ok(!c.noClip && !c.videoNote, id + ': ролик показывает само упражнение, оговорок нет'); assert.ok(cardHtml(id, c).includes('<video')); }
  assert.ok(cardHtml('y_prone', { ...T.cards.y_prone, noClip: true }).includes('скоро будет'), 'запасной вид без ролика жив');
  assert.ok(cardHtml('glute_bridge', T.cards.glute_bridge).includes('<video'));
});

test('блок тренировки: кнопка занятия с голосом и план пар для экранов', () => {
  const by = { front: [m('pelvicTilt', 3, 1.5, '°')], back: [], right: [m('headForward', 30, 4, '°')], left: [] };
  const list = pickPairs([{ id: 'pec_maj', side: 'RIGHT', k: 'SHORT' }, { id: 'glute_max', side: 'LEFT', k: 'WEAK' }], by, T);
  const html = pairsSection(list, { t: T }); assert.ok(html.includes('data-play="0"')); assert.ok(/Начать занятие с голосом · \d+ мин/.test(html));
  const raw = html.match(/data-plan="([^"]+)"/)[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const plan = JSON.parse(raw); assert.ok(plan[0].ids.length >= 2); assert.ok(plan[0].ids.every(id => T.cards[id]));
});

test('слабая сторона в занятии: голос и время по ней, смена стороны после слабой', async () => {
  const { voiceDose, segments, voiceIntro, pairPhrases } = await import('../js/pairs.js');
  assert.equal(voiceDose(T.cards.ball_quad, 'LEFT'), 'Слева 60 секунд, справа 30 секунд.');
  assert.equal(voiceDose(T.cards.pec_wall_stretch, 'RIGHT'), 'Справа 2 раза по 30 секунд, слева 1 раз, 30 секунд.');
  assert.equal(voiceDose(T.cards.ball_quad), '60 секунд на сторону.');
  assert.deepEqual(segments(T.cards.ball_quad, 'LEFT').map(x => [x.k, x.sec, x.side]), [['hold', 60, 'LEFT'], ['change', 10, undefined], ['hold', 30, 'RIGHT']]);
  assert.deepEqual(segments(T.cards.clamshell, 'RIGHT').filter(x => x.k === 'hold').map(x => x.side), ['RIGHT', 'LEFT']); assert.ok(!segments(T.cards.glute_bridge, 'LEFT').some(x => x.k === 'change'));
  const ph = pairPhrases(T); for (const sd of ['LEFT', 'RIGHT']) assert.ok(voiceIntro(T.cards.clamshell, 1, 2, sd).slice(1).every(x => ph.includes(x)), sd);
});

test('отметки дня привязаны к аккаунту', async () => {
  const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  const { usePairsKey, dayState, saveDayState } = await import('../js/pairs.js');
  usePairsKey(k => k + ':a'); saveDayState({ done: ['ball_quad'] });
  usePairsKey(k => k + ':b'); assert.deepEqual(dayState().done, []);
  usePairsKey(k => k + ':a'); assert.deepEqual(dayState().done, ['ball_quad']); usePairsKey(k => k);
});

test('особый случай «Сильная диафрагма»: свой набор, карточки, движения и ролики на месте, доезжает до телефона клиента', async () => {
  const { ownPhrases, cardSec, voiceIntro, segments } = await import('../js/pairs.js'), { personPairs, packCabinet, unpackCabinet, sessionIds } = await import('../js/personplan.js');
  const src = readFileSync(new URL('../js/moves/exercises.js', import.meta.url), 'utf8'), ph = ownPhrases(T), zid = JSON.parse(readFileSync(new URL('../data/muscles.json', import.meta.url), 'utf8')).muscles;
  assert.equal(ph.length > 40, true); assert.ok(ph.every(x => !/дальше|далее/i.test(x)));
  for (const [id, c] of Object.entries(T.own)) { assert.equal(T.cards[id], c); assert.ok(!Object.keys(T.cards).includes(id), id + ' не в общих списках');
    for (const e of ['mp4', 'jpg']) assert.ok(existsSync(new URL(`../video/${id}.${e}`, import.meta.url)), id + '.' + e);
    assert.match(src, new RegExp(`^${c.move || id}:\\{`, 'm'), id); assert.ok(voiceIntro(c, 1, 5).slice(1).every(x => ph.includes(x))); assert.ok(!segments(c).some(x => x.k === 'free' || x.k === 'change'), id);
    assert.equal(!!c.mirror, id.endsWith('_right') !== (c.move === 'clamshell'), id + ': сторона ролика'); if (/_(left|right)$/.test(id)) assert.match([c.title, c.dose, ...c.steps].join(' '), /лев|прав/i); }
  for (const [m, d] of Object.entries(T.modes)) { const zones = [{ id: 'rectus_fem', side: 'LEFT', k: 'SHORT' }], l = personPairs({ m, by: {}, zones }, 'core', T); assert.equal(l.length, 1); const ids = sessionIds(l[0], T);
    assert.equal(ids.length, 5); assert.ok(!ids.includes('ball_quad') && !ids.includes('knees_to_chest') && !ids.includes('ball_low_back')); assert.ok(ids.reduce((s, id) => s + cardSec(T.cards[id]), 0) < 18 * 60);
    assert.ok(d.zones.every(z => zid[z.id])); const L = m.endsWith('left') ? 'left' : 'right'; assert.ok(ids.filter(x => /ab_press|clam|bridge/.test(x)).every(x => x.endsWith(L)));
    const back = await unpackCabinet(await packCabinet({ v: 1, q: [{ t: Date.now() - 1e6, m, by: { front: [] }, zones: d.zones, h: 180 }], d: [{ id: 'pair:exhale_long', t: Date.now() - 1e3 }], f: [], n: [], x: '', g: '' })); assert.equal(back.q[0].m, m); assert.equal(back.q[0].zones.length, d.zones.length); assert.equal(back.d.length, 1); }
  assert.equal(personPairs({ m: 'нет такого', by: {}, zones: [] }, '', T).length, 2);
});

test('дополнительные наборы с несколькими укрепляющими карточками открываются в «Все мои упражнения»', async () => {
  const { pairHtml, zoneIds } = await import('../js/pairs.js'), { personPairs } = await import('../js/personplan.js');
  for (const g of ['core', 'glute_side']) for (const p of personPairs({ by: {}, zones: [] }, g, T)) { const h = pairHtml(p, 1, T); for (const id of zoneIds(p)) assert.ok(h.includes(`data-card="${id}"`), g + ' ' + id); }
});
