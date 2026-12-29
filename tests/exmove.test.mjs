// Полная база: у каждого упражнения отчета и домашки есть 3D-движение, ролик и картинка, а сторона показана верно.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync as rf, existsSync, readdirSync } from 'node:fs';
import { MOVE, exMove, exCard } from '../js/exmove.js';
const L = JSON.parse(rf('data/exercises.json', 'utf8')).exercises, src = rf('js/moves/exercises.js', 'utf8') + '\n' + rf('js/moves/home.js', 'utf8');
test('каждое упражнение связано с движением, ролик и картинка на месте, лишних связок нет', () => {
  const bases = new Set(L.map(e => e.id.replace(/_(left|right)$/, ''))); assert.deepEqual([...bases].filter(b => !MOVE[b]), []); assert.deepEqual(Object.keys(MOVE).filter(b => !bases.has(b)), []);
  for (const e of L) { const m = exMove(e.id); assert.match(src, new RegExp(`^${m.move}:\\{`, 'm'), e.id); for (const f of [m.video, m.poster]) assert.ok(existsSync(f), `${e.id}: нет ${f}`); }
  for (const f of readdirSync('video').filter(x => /^m_.*mp4$/.test(x))) assert.ok(Object.values(MOVE).some(r => 'm_' + r[0] + '.mp4' === f), f + ' нигде не показан');
});
test('левая и правая сторона: одна из пары зеркальная', () => {
  for (const e of L) if (e.id.endsWith('_left')) { const a = exMove(e.id), b = exMove(e.id.replace(/_left$/, '_right')); assert.equal(a.move, b.move); assert.notEqual(a.mirror, b.mirror, e.id); }
  assert.equal(exMove('ex_clamshell_left').mirror, true); assert.equal(exMove('ex_calf_raise_left').mirror, false); assert.equal(exMove('ex_lateral_breath_left').mirror, true); assert.equal(exMove('нет'), null);
});
test('окно 3D получает шаги и предостережение', () => { for (const e of L) { const c = exCard(e); assert.ok(c.title && c.steps.length && c.stop && c.move, e.id); assert.ok(!/undefined/.test(JSON.stringify(c))); } });
