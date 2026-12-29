// Число упражнений в домашке решает специалист: ни на одном шаге (выбор, отчет, ссылка, телефон клиента) список не обрезается.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = f => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
test('домашка нигде не режется до 6 или 8 упражнений', () => {
  const q = src('quick.js'), p = src('pro.js'), a = src('app.js');
  const hw = q.split('\n').find(l => l.startsWith('export const hwEx ='));
  assert.ok(hw && !/slice|size/.test(hw), 'hwEx отдает весь список');
  assert.ok(!/Не больше 8 упражнений|До 8 упражнений/.test(q)); assert.ok(!/hwEx\(a\)\)\.slice/.test(q));
  assert.ok(!/ex: \(?pl\.ex[^,]*\.slice/.test(p)); assert.ok(!/r\.all\)\]\)\]\.slice/.test(p));
  assert.ok(!/exIds\.slice\(0, 6\)/.test(a)); assert.match(a, /&& ex\(id\)\)\.slice\(0, 200\)/);
});
