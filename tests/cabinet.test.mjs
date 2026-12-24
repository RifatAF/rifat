import test from 'node:test';
import assert from 'node:assert/strict';
// localStorage на node: кабинет хранит журнал теста осанки, отметки и ответы на телефоне
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
const { quickLog, saveQuick, markPair, savePairsFeedback, pairsFeedback, useKey } = await import('../js/quicklog.js');
const { quickChanges } = await import('../js/pairs.js');
const m = (key, v, err, unit, extra = {}) => ({ key, v, err, unit, name: key, dir: 'вправо', ...extra });

test('тест осанки сохраняется без фото и лишних полей, повтор того же теста заменяет запись', () => {
  mem.clear();
  saveQuick({ t: 1000, by: { front: [m('shoulderTilt', 3, 1.5, '°', { pts: [1, 2], photo: 'data:x' })] }, zones: [{ id: 'trap_upper', side: 'RIGHT', k: 'SHORT', d: 2, extra: 'x' }], h: 172 });
  saveQuick({ t: 1000, by: { front: [m('shoulderTilt', 2, 1.5, '°')] }, zones: [], h: 172 });
  const l = quickLog();
  assert.equal(l.length, 1); assert.equal(l[0].by.front[0].v, 2);
  saveQuick({ t: 500, by: {}, zones: [] });
  assert.deepEqual(quickLog().map(r => r.t), [500, 1000]);
  assert.ok(!JSON.stringify(quickLog()).includes('photo'));
});

test('ключи с id аккаунта: у каждого свой кабинет', () => {
  mem.clear(); useKey(k => k + ':u1');
  saveQuick({ t: 1, by: {}, zones: [] }); assert.ok(mem.has('bp_quick:u1')); assert.ok(!mem.has('bp_quick'));
  useKey(k => k); assert.equal(quickLog().length, 0);
});

test('«Сделано» у пары: одна отметка в день в журнале занятий, снятие убирает её', () => {
  mem.clear();
  markPair('glute_bridge', true); markPair('glute_bridge', true); markPair('dead_bug', true);
  let d = JSON.parse(mem.get('bp_done')); assert.deepEqual(d.map(r => r.id).sort(), ['pair:dead_bug', 'pair:glute_bridge']);
  markPair('dead_bug', false); d = JSON.parse(mem.get('bp_done')); assert.deepEqual(d.map(r => r.id), ['pair:glute_bridge']);
});

test('ответ после тренировки: последний за день заменяет прежний', () => {
  mem.clear();
  savePairsFeedback({ load: 'Легко', pain: 'Нет', done: 3 }); savePairsFeedback({ load: 'Тяжело', pain: 'Немного', done: 3 });
  const l = pairsFeedback(); assert.equal(l.length, 1); assert.equal(l[0].load, 'Тяжело');
});

test('сравнение тестов: лучше, хуже и в пределах погрешности', () => {
  const a = { by: { front: [m('shoulderTilt', 4, 1.5, '°'), m('pelvicTilt', 1, 1.5, '°')], back: [], right: [m('headForward', 10, 4, '°')], left: [] } };
  const b = { by: { front: [m('shoulderTilt', -1.5, 1.5, '°'), m('pelvicTilt', 4, 1.5, '°')], back: [], right: [m('headForward', 12, 4, '°')], left: [] } };
  const r = Object.fromEntries(quickChanges(a, b).map(x => [x.k, x]));
  assert.equal(r.shoulderTilt.trend, 'better'); assert.equal(r.shoulderTilt.from, '4°'); assert.equal(r.shoulderTilt.to, '1,5°');
  assert.equal(r.pelvicTilt.trend, 'worse'); assert.equal(r.headForward.trend, 'same');
  assert.equal(r.kneeR, undefined);
});
