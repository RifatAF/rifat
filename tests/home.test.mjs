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
test('ссылка на разбор в Telegram несет метку источника, личный код приглашения не уходит', async () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), box = {};
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = String(v); } } });
  const ls = globalThis.addEventListener, doc = globalThis.document, si = globalThis.setInterval; globalThis.setInterval = (...a) => si(...a).unref(); globalThis.addEventListener = () => {}; globalThis.document = { addEventListener() {} }; // track.js ставит слушатели и таймер при загрузке
  try {
    const { tgLink } = await import('../js/track.js'), text = () => { const u = new URL(tgLink()); assert.equal(u.origin + u.pathname, 'https://t.me/rifataiupov'); return u.searchParams.get('text'); };
    assert.ok(!/Откуда/.test(text()), 'без метки лишней строки нет');
    Object.assign(box, { bp_ref: 'telegram', bp_camp: 'cherdak' }); assert.match(text(), /\n\nОткуда узнал: telegram\/cherdak$/);
    Object.assign(box, { bp_ref: 'r1a2b3c4d', bp_camp: '' }); assert.match(text(), /Откуда узнал: referral$/);
    assert.ok(!text().includes('1a2b3c4d'));
  } finally { globalThis.setInterval = si; globalThis.addEventListener = ls; globalThis.document = doc; if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage; }
  // каждая кнопка разбора ведет через метку и считается
  for (const f of ['app', 'home', 'person', 'quick']) { const h = R(`js/${f}.js`); assert.ok(!h.includes('t.me/rifataiupov'), f); for (const a of h.match(/<a [^>]*\$\{tgLink\(\)\}[^>]*>/g)) assert.match(a, /data-consult=/, f); }
});
