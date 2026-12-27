import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync as rf, existsSync } from 'node:fs';
import { makeTr, cardPairs, spoken, CYR } from '../js/i18n-core.js'; import { setPairs, pairPhrases, doseText, quickChanges, feedbackTip } from '../js/pairs.js'; import { SHOOT_PHRASES, selfSay } from '../js/shoot-say.js';
import { langPage, langManifest } from '../scripts/lang-page.mjs'; import { proPage } from '../scripts/pro-page.mjs';
const J = f => JSON.parse(rf(f, 'utf8')), P = setPairs(J('data/pairs.json')), D = { en: J('data/i18n/en.json'), ja: J('data/i18n/ja.json') }, tr = {};
for (const l of ['en', 'ja']) tr[l] = makeTr({ s: { ...cardPairs(P, J(`data/moves/${l}.json`)), ...D[l].s }, p: D[l].p }, l);
const ok = (l, x) => { const r = tr[l](x); assert.ok(r !== null && !CYR.test(r), `${l}: нет перевода «${x}» → ${r}`); return r; };

test('словари: одинаковый набор строк, без русских букв и длинных тире', () => { assert.deepEqual(Object.keys(D.en.s), Object.keys(D.ja.s)); assert.deepEqual(D.en.p.map(x => x[0]), D.ja.p.map(x => x[0]));
  for (const l of ['en', 'ja']) for (const v of [...Object.values(D[l].s), ...D[l].p.map(x => x[1])]) assert.ok(v && !CYR.test(v) && !v.includes('—'), l + ': ' + v); });
test('голос: каждая фраза занятия и съемки есть на трех языках', () => { for (const l of ['en', 'ja']) for (const x of [...pairPhrases(P), ...SHOOT_PHRASES]) { const s = spoken(ok(l, x), l); assert.ok(!/×/.test(s), s); }
  // подсказки съемки из кода есть среди записанных
  const src = rf('js/quick-metrics.js', 'utf8'), body = src.slice(src.indexOf('export function turnIssue')); for (const m of body.matchAll(/'([А-ЯЁ][^']{12,})'/g)) { const t = selfSay(m[1]); if (/^Человек не найден|^Нужен вид $/.test(t) || t.endsWith(' вид ')) continue; assert.ok(SHOOT_PHRASES.some(x => x.startsWith(t)), 'нет записи: ' + t); } });
test('экраны человека: каждый русский текст между тегами переводится', () => {
  const frag = (f, from, to) => { let s = rf(f, 'utf8'); if (from) s = s.slice(s.indexOf(from), to ? s.indexOf(to) : undefined); const out = new Set();
    s = s.replace(/^\s*\/\/.*$|^\s*\/?\*.*$/gm, '').replace(/([;{}]) \/\/ .*$/gm, '$1'); for (const m of s.matchAll(/>([^<>`$]*[А-Яа-яЁё][^<>`$]*)</g)) out.add(m[1].trim()); for (const m of s.matchAll(/toast\('([^']+)'\)/g)) out.add(m[1]); return [...out].filter(x => !/=>|\bconst\b|\?\s*'|&&|\|\|/.test(x)); };
  const all = [...frag('js/home.js'), ...frag('js/person.js'), ...frag('js/pairplayer.js'), ...frag('js/me-cloud.js'), ...frag('js/share-stats.js'), ...frag('js/quick.js', 'export async function publicTest', '/** Блоки кабинета по тестам осанки'), ...frag('js/app.js', 'function appStart()', undefined)];
  const skip = /специалист: $|^Программу для вас подготовил|^Он видит|Есть обновление/, bad = []; assert.ok(all.length > 150, 'строк ' + all.length);
  for (const x of new Set(all)) if (!skip.test(x)) for (const l of ['en', 'ja']) { const r = tr[l](x); if (r === null) bad.push(l + ': ' + x); } assert.deepEqual(bad, []); });
test('составные строки', () => { assert.equal(ok('en', '27 декабря'), 'December 27'); assert.equal(ok('ja', '27 декабря'), '12月27日'); assert.equal(ok('en', 'Правая сторона · Подход 1 из 2 · 15 раз'), 'Right side · Set 1 of 2 · 15 reps');
  assert.equal(ok('en', 'Следующее: вторник, 29 декабря. Шея'), 'Next: Tuesday, December 29. Neck'); assert.equal(ok('ja', '1,5 см'), '1.5 cm'); assert.equal(ok('en', 'коврик или плед, теннисный мяч.'), 'a mat or blanket, a tennis ball.');
  for (const c of Object.values(P.cards)) for (const s of [null, 'LEFT', 'RIGHT']) for (const l of ['en', 'ja']) ok(l, doseText(c, s)); for (const z of P.zones) for (const l of ['en', 'ja']) { ok(l, z.title); ok(l, z.plan); for (const f of z.facts) ok(l, 'У вас ' + f.text.replace('на {n}', 'примерно на {n}').replace('{n}', '5 см') + '. ' + z.plan); }
  for (const a of ['Легко', 'В самый раз', 'Тяжело']) for (const b of ['Нет', 'Немного', 'Сильный']) for (const l of ['en', 'ja']) ok(l, feedbackTip(a, b)); });
test('страницы /en и /ja: свой заголовок, текст и ссылки; /pro остается для специалистов', () => { const h = rf('index.html', 'utf8');
  for (const l of ['en', 'ja']) { const p = langPage(h, l); assert.ok(p.includes(`<html lang="${l}"`) && p.includes(`rel="canonical" href="https://bodypassport.app/${l}"`) && p.includes(`manifest-${l}.webmanifest`)); const seo = p.match(/<main class="seo">.*?<\/main>/s)[0]; assert.ok(!CYR.test(seo)); assert.ok(seo.includes(`/privacy-${l}`));
    assert.equal(JSON.parse(langManifest(rf('manifest.webmanifest', 'utf8'), l)).start_url, '/' + l); for (const d of ['privacy', 'terms']) { const t = rf(`${d}-${l}.html`, 'utf8'); assert.ok(!CYR.test(t) && t.includes(`href="/${l}"`)); } assert.ok(rf(`privacy-${l}.html`, 'utf8').includes('id="stats"'));
    for (const k of ['try-right', 'try-back', 'try-left', 'home-cabinet']) assert.ok(existsSync(`img/lp/${k}-${l}.webp`), k + l); }
  assert.ok(/<main class="seo"><h1>12 коротких/.test(h)); assert.ok(proPage(h).includes('осанка в цифрах для вас, в 3D для клиента')); });
