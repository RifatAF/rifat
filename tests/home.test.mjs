// Две двери сайта: главная для людей и /pro для специалистов.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { proPage } from '../scripts/pro-page.mjs';
const R = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('pro.html: своя шапка, остальное как в index.html', () => { const a = R('index.html'), b = proPage(a);
  assert.match(a, /<title>[^<]*12 коротких занятий/); assert.match(b, /<title>[^<]*для специалистов/);
  assert.ok(b.includes('rel="canonical" href="https://bodypassport.app/pro"') && b.includes('content="https://bodypassport.app/pro"') && b.includes('img/og-pro.jpg'));
  // тело то же самое, кроме текста для роботов: на главной он про программу, на /pro про специалистов
  const cut = h => h.slice(h.indexOf('<style>')).replace(/<main class="seo">.*?<\/main>/s, ''); assert.equal(cut(a), cut(b)); });
test('главная для людей: без лишних обещаний, без пикселя, без тире в текстах', () => { const h = R('js/home.js');
  assert.ok(!/page_view'/.test(h) && !/from '\.\/pixel/.test(h)); assert.ok(!/—/.test(h)); assert.ok(!/вылеч|избав|выпрям|диагноз/i.test(h));
  for (const f of h.match(/img\/[\w/-]+\.(webp|jpg)/g)) readFileSync(new URL('../' + f, import.meta.url)); });
test('приглашение коллеги ведет на страницу специалистов', () => assert.match(R('js/plans.js'), /refLink = .*'\/pro\?src=pro'/));
