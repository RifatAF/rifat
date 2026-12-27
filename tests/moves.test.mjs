import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { page } from '../scripts/moves-pages.mjs';
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), P = JSON.parse(rd('data/pairs.json')), src = rd('js/moves/exercises.js');
const labels = [...src.matchAll(/\{n:'([^']+)',s:'([^']*)'/g)].flatMap(m => [m[1], m[2]]).filter(Boolean), views = [...src.matchAll(/n:'([^']+)',d:\[/g)].map(m => m[1]);

test('3D: у каждой карточки есть движение, файлы модели на месте', () => {
  for (const id of Object.keys(P.cards)) assert.match(src, new RegExp(`(^|[\\s,{])${id}\\s*:\\s*\\{`, 'm'), id);
  for (const f of ['model.json', 'skin.jpg', 'hair.png', 'brow.png', 'eye.png', 'lash.png']) assert.ok(existsSync(new URL('../data/moves/' + f, import.meta.url)), f);
});
for (const lang of ['en', 'ja']) test(`гид ${lang}: все тексты есть, русских букв нет, страница собрана из свежих текстов`, async () => {
  const t = JSON.parse(rd(`data/moves/${lang}.json`));
  assert.deepEqual(Object.keys(t.cards).sort(), Object.keys(P.cards).sort());
  for (const [id, c] of Object.entries(t.cards)) { assert.equal(c.steps.length, 3, id); for (const k of ['title', 'dose', 'why', 'feel', 'mistake', 'stop']) assert.ok(c[k], id + ' ' + k); }
  for (const z of P.zones) assert.ok(t.zones[z.id], z.id);
  for (const l of labels) assert.ok(t.phases[l], 'нет перевода фазы: ' + l);
  for (const v of views) assert.ok(t.views[v], 'нет перевода ракурса: ' + v);
  assert.doesNotMatch(JSON.stringify([t.ui, t.zones, t.cards, Object.values(t.phases), Object.values(t.views)]), /[а-яё]/i);
  assert.equal(rd(lang + '-3d.html'), await page(lang), 'запустите node scripts/moves-pages.mjs');
});
test('японский: нет обещаний вылечить (закон 薬機法) и чужих званий; английский: нет cure и guarantee', () => {
  assert.doesNotMatch(rd('data/moves/ja.json'), /100%/); assert.doesNotMatch(rd('data/moves/ja.json') + rd('ja-3d.html'), /治る|治す|治療|完治|必ず|根本改善|医師|理学療法士/);
  assert.doesNotMatch(rd('data/moves/en.json') + rd('en-3d.html'), /\bcures?\b|guarantee|\bheals?\b|Dr\./i);
});
