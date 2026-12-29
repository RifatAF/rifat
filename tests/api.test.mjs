// Проверка серверной части без сети: хранилище Vercel Blob подменено словарем в памяти.
// Запуск: npm test (нужен Node 22+).
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const R = new URL('../api/', import.meta.url).href;
process.env.SESSION_SECRET = 'test-secret'; process.env.CRON_SECRET = 'cron'; process.env.ADMIN_IDS = 't_1';
const store = new Map();
mock.module('@vercel/blob', { namedExports: {
  put: async (name, body) => { store.set(name, { body: String(body), uploadedAt: new Date().toISOString() }); return {}; },
  get: async name => { const b = store.get(name); if (!b) throw new Error('nf'); return { stream: (async function* () { yield Buffer.from(b.body); })() }; },
  del: async x => { for (const n of [].concat(x)) store.delete(n); },
  list: async ({ prefix, limit = 1000 }) => ({ blobs: [...store].filter(([k]) => k.startsWith(prefix)).slice(0, limit).map(([k, v]) => ({ pathname: k, url: k, uploadedAt: v.uploadedAt })), hasMore: false }),
} });
const SESS = await import(R + '_session.js'); SESS.APP.beta = false; // тесты тарифов в полном режиме; бета проверяется отдельно
const relay = (await import(R + 'relay.js')).default, ev = (await import(R + 'ev.js')).default, auth = (await import(R + 'auth.js')).default, cron = (await import(R + 'cron.js')).default;
const cookie = uid => { const b = Buffer.from(JSON.stringify({ uid, exp: Date.now() + 1e7 })).toString('base64url'); return `bp_s=${b}.${crypto.createHmac('sha256', 'test-secret').update(b).digest('base64url')}`; };
function call(h, { method = 'GET', query = {}, body, headers = {} } = {}) {
  return new Promise(ok => { const res = { code: 200, h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(j) { ok({ code: this.code, j }); }, end(b) { ok({ code: this.code, body: b }); } };
    Promise.resolve(h({ method, query, body, headers: { host: 'x.app', ...headers } }, res)); });
}
// trialUntil: 1 означает «пробный уже был»: старые тесты проверяют Free; пробный проверяется отдельно
const user = (id, role) => store.set(`users/${id}.json`, { body: JSON.stringify({ id, role, name: 'N', consentVersion: '2026-10-v3', trialUntil: 1 }), uploadedAt: new Date().toISOString() });
const env = JSON.stringify({ v: 1, iv: 'a', ct: 'b' });

test('relay: подписанный ящик, владелец, чужой специалист', async () => {
  user('t_1', 'specialist'); user('t_2', 'specialist'); user('t_3', 'client');
  assert.equal((await call(relay, { method: 'POST', query: { a: 'new' }, headers: { cookie: cookie('t_3') } })).code, 401, 'клиент не создает ящик');
  const r = await call(relay, { method: 'POST', query: { a: 'new' }, headers: { cookie: cookie('t_1') } }); assert.equal(r.code, 200); const id = r.j.id; assert.equal(id.length, 46);
  assert.equal((await call(relay, { method: 'POST', query: { id }, body: env })).code, 200, 'клиент без входа отправляет в подписанный');


  const own = await call(relay, { query: { ids: id }, headers: { cookie: cookie('t_1') } }); assert.equal(own.j[id].length, 1, 'владелец видит');
  const other = await call(relay, { query: { ids: id }, headers: { cookie: cookie('t_2') } }); assert.equal(other.j[id], undefined, 'чужой не видит');
  const p = own.j[id][0].p;
  assert.equal((await call(relay, { method: 'DELETE', query: { p }, headers: { cookie: cookie('t_2') } })).code, 403, 'чужой не удаляет');
  assert.equal((await call(relay, { method: 'DELETE', query: { p }, headers: { cookie: cookie('t_1') } })).code, 200, 'владелец удаляет');
  for (let i = 0; i < 20; i++) await call(relay, { method: 'POST', query: { id }, body: env });
  assert.equal((await call(relay, { method: 'POST', query: { id }, body: env })).code, 429, 'лимит 20 на ящик');
  assert.equal((await call(relay, { method: 'POST', query: { id }, body: '{"x":1}' })).code, 400, 'только конверт');

});
test('relay: лимит новых ящиков в сутки', async () => {
  user('t_5', 'specialist'); let last;
  for (let i = 0; i < 31; i++) last = await call(relay, { method: 'POST', query: { a: 'new' }, headers: { cookie: cookie('t_5') } });
  assert.equal(last.code, 429);
});
test('cron: без секрета 401, со старыми файлами удаляет', async () => {
  assert.equal((await call(cron, {})).code, 401);
  store.set('relay/old/1.json', { body: env, uploadedAt: new Date(Date.now() - 40 * 864e5).toISOString() });
  const r = await call(cron, { headers: { authorization: 'Bearer cron' } }); assert.equal(r.code, 200); assert.ok(r.j.deleted >= 1); assert.ok(!store.has('relay/old/1.json'));
});
test('ev: принимает обезличенные события, отбрасывает лишнее, сводка только админу', async () => {
  assert.equal((await call(ev, { method: 'POST', body: JSON.stringify({ s: 'abc123', r: 'client', ev: [{ e: 'app_open', t: 1 }, { e: 'hack', t: 2 }, { e: 'err', t: 3, p: { m: 'x', email: 'a@b' } }] }) })).code, 204);
  assert.equal((await call(ev, { method: 'POST', body: JSON.stringify({ s: 'abc123', ev: [{ e: 'nope' }] }) })).code, 400);
  assert.equal((await call(ev, { method: 'POST', body: 'x'.repeat(9000) })).code, 413);
  assert.equal((await call(ev, { method: 'POST', body: '{}', headers: { origin: 'https://evil.com' } })).code, 403);
  const saved = [...store].find(([k]) => k.startsWith('ev/')); const b = JSON.parse(saved[1].body);
  assert.deepEqual(b.ev.map(x => x.e), ['app_open', 'err']); assert.equal(b.ev[1].p.email, undefined, 'неизвестные ключи отброшены');
  assert.equal((await call(ev, { query: { a: 'stats' }, headers: { cookie: cookie('t_2') } })).code, 403);
  const s = await call(ev, { query: { a: 'stats', days: 1 }, headers: { cookie: cookie('t_1') } }); assert.equal(s.code, 200); assert.equal(Object.values(s.j.events['client:app_open'])[0], 1);
});
test('auth: без второго согласия новый вход запрещен; в config нет бесплатного периода', async () => {
  const c = await call(auth, { query: { a: 'config' } }); assert.equal(c.j.betaUntil, undefined);
  const me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_1') } }); assert.equal(me.j.user.consentOk, true);
  store.set('users/t_9.json', { body: JSON.stringify({ id: 't_9', role: 'client', consentVersion: '2026-10-beta' }), uploadedAt: '' });
  const me9 = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_9') } }); assert.equal(me9.j.user.consentOk, false, 'старая версия согласия');
});

test('auth: серверная копия выключена по умолчанию (ТЗ v4, п. 5.3)', async () => {
  const c = await call(auth, { query: { a: 'config' } }); assert.equal(c.j.cloudBackup, false);
  const r = await call(auth, { method: 'POST', query: { a: 'backup' }, body: JSON.stringify({ data: { ls: {}, pro: { clients: [{ id: 'x', name: 'Иван' }] } } }), headers: { cookie: cookie('t_1') } });
  assert.equal(r.code, 403); assert.ok(![...store.keys()].some(k => k.startsWith('backups/')), 'данные клиентов не сохранены');
});
const fb = (await import(R + 'feedback.js')).default;
test('feedback: проверка оценки, контакт только по согласию, список только админу', async () => {
  assert.equal((await call(fb, { method: 'POST', body: JSON.stringify({ k: 'result', s: 9 }) })).code, 400, 'оценка вне 1–5');
  assert.equal((await call(fb, { method: 'POST', body: JSON.stringify({ k: 'free' }) })).code, 400, 'пустой');
  assert.equal((await call(fb, { method: 'POST', body: JSON.stringify({ k: 'nps', s: 10, t: 'Супер <b>' }) })).code, 200);
  assert.equal((await call(fb, { method: 'POST', body: JSON.stringify({ k: 'result', s: 4, contact: true }), headers: { cookie: cookie('t_2') } })).code, 200);
  assert.equal((await call(fb, { method: 'POST', body: JSON.stringify({ k: 'nps', s: 3 }) })).code, 200);
  assert.equal((await call(fb, { headers: { cookie: cookie('t_2') } })).code, 403);
  const l = await call(fb, { headers: { cookie: cookie('t_1') } });
  assert.equal(l.j.items.length, 3); assert.equal(l.j.nps, 0, '1 промоутер и 1 критик'); assert.equal(l.j.resultAvg, 4);
  assert.ok(!l.j.items.find(x => x.k === 'nps' && x.s === 10).contact, 'без согласия контакта нет');
  assert.equal(l.j.items.find(x => x.k === 'nps' && x.s === 10).t, 'Супер b', 'угловые скобки вырезаны');
  assert.ok(l.j.items.find(x => x.k === 'result').contact.name, 'с согласием контакт есть');
});
test('feedback: анкета специалиста BP-17, ID и выгрузка CSV', async () => {
  assert.equal((await call(fb, { method: 'POST', body: JSON.stringify({ k: 'pro', s: 8, q: {} }), headers: { cookie: cookie('t_2') } })).code, 400, 'вопрос 3 обязателен');
  assert.equal((await call(fb, { method: 'POST', body: JSON.stringify({ k: 'pro', s: 11, q: { use: 'yes' } }) })).code, 400, 'шкала 1–10');
  assert.equal((await call(fb, { method: 'POST', body: JSON.stringify({ k: 'pro', r: 'pro', q: { use: 'maybe' } }) })).code, 200, 'остальное необязательно');
  assert.equal((await call(fb, { method: 'POST', body: JSON.stringify({ k: 'pro', r: 'pro', s: 9, q: { use: 'yes', why: 'экономит; время', pay: '=1000 ₽', missing: 'ретест\nс логотипом' } }), headers: { cookie: cookie('t_2') } })).code, 200);
  const l = await call(fb, { headers: { cookie: cookie('t_1') } }); assert.equal(l.j.proN, 2); assert.equal(l.j.proAvg, 9); assert.deepEqual(l.j.proUse, { yes: 1, no: 0, maybe: 1 });
  const it = l.j.items.find(x => x.k === 'pro' && x.s === 9); assert.equal(it.uid, 't_2', 'ID пользователя сохранен'); assert.ok(it.at > 0);
  assert.equal((await call(fb, { query: { k: 'pro', format: 'csv' }, headers: { cookie: cookie('t_2') } })).code, 403, 'выгрузка только админу');
  const c = await call(fb, { query: { k: 'pro', format: 'csv' }, headers: { cookie: cookie('t_1') } }); const lines = c.body.split('\r\n');
  assert.equal(lines.length, 3); assert.ok(lines[0].startsWith('\ufeffДата;ID пользователя'));
  assert.ok(c.body.includes('"экономит; время"') && c.body.includes("'=1000 ₽") && c.body.includes('ретест с логотипом'), 'экранирование и защита от формул');
});
test('рефералы: код, засчет нового специалиста один раз, +3 слота, не за себя', async () => {
  const s = await import(R + '_session.js');
  const owner = { id: 't_100', role: 'specialist', name: 'A', consentVersion: '2026-10-v3' }; await s.ensureRefIndex(owner); await s.saveUser(owner);
  assert.match(owner.refCode, /^r[0-9a-f]{8}$/);
  const newbie = { id: 't_101', role: 'specialist', ref: owner.refCode };
  await s.creditReferral(newbie, true); await s.creditReferral(newbie, false);
  let o = await s.loadUser('t_100'); assert.equal(o.invited, 1); assert.equal(o.invitedPro, 1, 'засчитан один раз');
  const client = { id: 't_102', role: 'client', ref: owner.refCode }; await s.creditReferral(client, true);
  o = await s.loadUser('t_100'); assert.equal(o.invited, 2); assert.equal(o.invitedPro, 1, 'клиент не дает бонуса');
  client.role = 'specialist'; await s.creditReferral(client, false);
  o = await s.loadUser('t_100'); assert.equal(o.invitedPro, 2, 'стал специалистом позже');
  const self = { id: 't_100', role: 'specialist', ref: owner.refCode, refCode: owner.refCode }; await s.creditReferral(self, true);
  o = await s.loadUser('t_100'); assert.equal(o.invited, 2, 'не за себя');
  assert.equal(s.maxClientSlots(o), 11, '5 + 3 × 2 коллеги');
  assert.equal(s.effectivePlan(o).plan, 'start', 'приглашения не дают Про, только слоты');
});
test('слоты: Free 5 навсегда, +3 за коллегу, без бесплатного периода', async () => {
  const s = await import(R + '_session.js');
  assert.equal(s.maxClientSlots(null), 5); assert.equal(s.maxClientSlots({}), 5); assert.equal(s.maxClientSlots({ invitedPro: 1 }), 8); assert.equal(s.maxClientSlots({ invitedPro: -4 }), 5);
  assert.equal(s.effectivePlan({ role: 'specialist', created: Date.now() }).plan, 'start', 'новый специалист сразу на Free');
  assert.equal(s.isPro({ plan: 'pro', planUntil: Date.now() + 1e6 }), true);
  assert.equal(s.isPro({ plan: 'pro', planUntil: Date.now() - 1 }), false, 'истекший Про');
});
test('регистрация по ?ref: у пригласившего maxClientSlots +3 в /me', async () => {
  const s = await import(R + '_session.js');
  const owner = { id: 't_200', role: 'specialist', name: 'O', consentVersion: '2026-10-v3', trialUntil: 1 }; await s.ensureRefIndex(owner); await s.saveUser(owner);
  let me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_200') } });
  assert.equal(me.j.user.maxClientSlots, 5); assert.equal(me.j.user.isPro, false); assert.equal(me.j.user.invitedColleagues, 0);
  // новый пользователь пришел по ссылке и выбрал роль специалиста
  store.set('users/t_201.json', { body: JSON.stringify({ id: 't_201', role: null, ref: owner.refCode, consentVersion: '2026-10-v3' }), uploadedAt: '' });
  assert.equal((await call(auth, { method: 'POST', query: { a: 'role' }, body: { role: 'specialist' }, headers: { cookie: cookie('t_201') } })).code, 200);
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_200') } });
  assert.equal(me.j.user.maxClientSlots, 8); assert.equal(me.j.user.invitedColleagues, 1);
  // повторный выбор роли не дает второй бонус
  await call(auth, { method: 'POST', query: { a: 'role' }, body: { role: 'specialist' }, headers: { cookie: cookie('t_201') } });
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_200') } }); assert.equal(me.j.user.maxClientSlots, 8);
});
test('PRO: включает только админ, isPro меняется, выключение возвращает Free', async () => {
  user('t_300', 'specialist');
  assert.equal((await call(auth, { method: 'POST', query: { a: 'setplan' }, body: { id: 't_300', plan: 'pro', days: 30 }, headers: { cookie: cookie('t_2') } })).code, 403, 'не админ');
  assert.equal((await call(auth, { method: 'POST', query: { a: 'setplan' }, body: { id: 't_300', plan: 'pro', days: 30 }, headers: { cookie: cookie('t_1') } })).code, 200);
  let me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_300') } }); assert.equal(me.j.user.isPro, true); assert.equal(me.j.user.plan, 'pro');
  await call(auth, { method: 'POST', query: { a: 'setplan' }, body: { id: 't_300', plan: 'start' }, headers: { cookie: cookie('t_1') } });
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_300') } }); assert.equal(me.j.user.isPro, false);
});
const share = (await import(R + 'share.js')).default;
test('share: отчет по ссылке создает только специалист, читает любой по id, только конверт', async () => {
  user('t_400', 'specialist'); user('t_401', 'client');
  assert.equal((await call(share, { method: 'POST', body: env })).code, 401, 'без входа');
  assert.equal((await call(share, { method: 'POST', body: env, headers: { cookie: cookie('t_401') } })).code, 401, 'клиент не создает');
  assert.equal((await call(share, { method: 'POST', body: '{"img":"x"}', headers: { cookie: cookie('t_400') } })).code, 400, 'только шифр');
  assert.equal((await call(share, { method: 'POST', body: env, headers: { cookie: cookie('t_400'), origin: 'https://evil.com' } })).code, 403);
  const r = await call(share, { method: 'POST', body: env, headers: { cookie: cookie('t_400') } }); assert.equal(r.code, 200); assert.match(r.j.id, /^[A-Za-z0-9_-]{22}$/);
  const g = await call(share, { query: { id: r.j.id } }); assert.equal(g.code, 200); assert.equal(g.j.ct, 'b');
  assert.equal((await call(share, { query: { id: 'x'.repeat(22) } })).code, 404);
  assert.equal((await call(share, { query: { id: '../users/t_1' } })).code, 400);
  assert.equal(g.j.o, undefined, 'метка автора не отдается');
  // домашка: автор обновляет шифр по той же ссылке, чужой специалист не может
  user('t_402', 'specialist'); const env2 = JSON.stringify({ v: 1, iv: 'a', ct: 'c' });
  const up = await call(share, { method: 'POST', query: { id: r.j.id }, body: env2, headers: { cookie: cookie('t_400') } }); assert.equal(up.code, 200); assert.equal(up.j.id, r.j.id);
  assert.equal((await call(share, { query: { id: r.j.id } })).j.ct, 'c');
  assert.equal((await call(share, { method: 'POST', query: { id: r.j.id }, body: env, headers: { cookie: cookie('t_402') } })).code, 404, 'чужой');
  assert.equal((await call(share, { method: 'POST', query: { id: 'y'.repeat(22) }, body: env, headers: { cookie: cookie('t_400') } })).code, 404, 'нет такой');
  assert.equal((await call(share, { query: { id: r.j.id } })).j.ct, 'c');
});
test('VAS: дельта, комплаенс и средние', async () => {
  const v = await import(new URL('../js/vas.js', import.meta.url).href);
  assert.equal(v.vasDelta(7, 4), 3); assert.equal(v.vasDelta(3, 5), -2); assert.equal(v.vasDelta(null, 4), null);
  const now = Date.parse('2026-10-10T12:00:00Z'), d = 864e5;
  const log = [{ t: now - 1 * d, pre: 6, post: 3, n: 4 }, { t: now - 1 * d + 3600e3, pre: 5, post: 4, n: 2 }, { t: now - 3 * d, pre: 4, post: 4, n: 3 }, { t: now - 20 * d, pre: 8, post: 2, n: 4 }, { t: now - 2 * d, n: 0 }];
  const w = v.vasStats(log, 7, now); assert.equal(w.activeDays, 2, 'два дня с упражнениями'); assert.equal(w.compliance, 29); assert.equal(w.avgDelta, 1.3); assert.equal(w.avgPre, 5);
  const m = v.vasStats(log, 30, now); assert.equal(m.activeDays, 3); assert.equal(m.compliance, 10); assert.equal(m.avgDelta, 2.5);
  assert.equal(v.vasStats([], 7, now).avgDelta, null);
});
const lava = (await import(R + 'lava.js')).default;
test('lava.top: оплата включает PRO по почте, продление по договору, повтор и возврат', async () => {
  process.env.LAVA_WEBHOOK_BASIC = 'bp:secret-pass';
  const auth64 = 'Basic ' + Buffer.from('bp:secret-pass').toString('base64');
  const post = (body, h = { authorization: auth64 }) => call(lava, { method: 'POST', body, headers: h });
  assert.equal((await post({ eventType: 'payment.success' }, {})).code, 401, 'без логина');
  assert.equal((await post({ eventType: 'payment.success' }, { authorization: 'Basic ' + Buffer.from('bp:wrong').toString('base64') })).code, 401);
  // специалист вошел через Telegram и указал почту для оплаты
  user('t_500', 'specialist');
  assert.equal((await call(auth, { method: 'POST', query: { a: 'payemail' }, body: { email: 'bad' }, headers: { cookie: cookie('t_500') } })).code, 400);
  assert.equal((await call(auth, { method: 'POST', query: { a: 'payemail' }, body: { email: 'Anna@Mail.ru' }, headers: { cookie: cookie('t_500') } })).code, 200);
  let r = await post({ eventType: 'payment.success', contractId: 'c-1', buyer: { email: 'anna@mail.ru' }, amount: 899, currency: 'RUB', status: 'completed' });
  assert.equal(r.code, 200); assert.equal(r.j.uid, 't_500');
  let me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_500') } }); assert.equal(me.j.user.isPro, true);
  const until1 = me.j.user.planUntil; assert.ok(until1 > Date.now() + 30 * 864e5);
  assert.equal((await post({ eventType: 'payment.success', contractId: 'c-1', buyer: { email: 'anna@mail.ru' } })).j.dup, true, 'повтор не продлевает');
  // продление: другой договор, родитель c-1, почта может не совпасть
  r = await post({ eventType: 'subscription.recurring.payment.success', contractId: 'c-2', parentContractId: 'c-1', buyer: { email: 'other@x.ru' } });
  assert.equal(r.j.uid, 't_500'); me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_500') } }); assert.ok(me.j.user.planUntil >= until1 + 30 * 864e5);
  // неизвестная почта: не привязано, лежит для администратора
  r = await post({ eventType: 'payment.success', contractId: 'c-9', buyer: { email: 'nobody@x.ru' } }); assert.equal(r.j.matched, false); assert.ok(store.has('lava/unmatched/c-9.json'));
  // отмена подписки ничего не выключает сразу
  assert.equal((await post({ eventType: 'subscription.cancelled', contractId: 'c-2', parentContractId: 'c-1' })).j.ignored, 'subscription.cancelled');
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_500') } }); assert.equal(me.j.user.isPro, true);
  // возврат выключает
  r = await post({ eventType: 'payment.refund', parentContractId: 'c-1' }); assert.equal(r.j.revoked, true);
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_500') } }); assert.equal(me.j.user.isPro, false);
  // ключ в заголовке как второй способ
  delete process.env.LAVA_WEBHOOK_BASIC; process.env.LAVA_WEBHOOK_KEY = 'k123';
  assert.equal((await post({ eventType: 'x' }, { 'x-api-key': 'k123' })).code, 200);
  assert.equal((await post({ eventType: 'x' }, { authorization: 'Bearer k123' })).code, 200);
  assert.equal((await post({ eventType: 'x' }, { authorization: 'k123' })).code, 200);
  assert.equal((await post({ eventType: 'x' }, { 'x-api-key': 'k124' })).code, 401);
  delete process.env.LAVA_WEBHOOK_KEY;
  assert.equal((await post({ eventType: 'x' }, { 'x-api-key': 'k123' })).code, 503, 'не настроено');
});

test('режим: владелец по почте — админ, бета дает всем PRO, переключает только админ', async () => {
  store.set('users/g_owner.json', { body: JSON.stringify({ id: 'g_owner', email: 'aypovrifat@gmail.com', role: 'specialist', consentVersion: '2026-10-v3', trialUntil: 1 }), uploadedAt: '' });
  user('t_600', 'specialist');
  let me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('g_owner') } }); assert.equal(me.j.user.admin, true, 'владелец админ без ADMIN_IDS');
  assert.equal((await call(auth, { method: 'POST', query: { a: 'appmode' }, body: { beta: true }, headers: { cookie: cookie('t_600') } })).code, 403);
  assert.equal((await call(auth, { method: 'POST', query: { a: 'appmode' }, body: { beta: true }, headers: { cookie: cookie('g_owner') } })).j.beta, true);
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_600') } }); assert.equal(me.j.user.isPro, true); assert.equal(me.j.user.planBeta, true);
  assert.equal((await call(auth, { query: { a: 'config' } })).j.beta, true);
  assert.equal((await call(auth, { method: 'POST', query: { a: 'appmode' }, body: { beta: false }, headers: { cookie: cookie('g_owner') } })).j.beta, false);
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_600') } }); assert.equal(me.j.user.isPro, false);
});
test('ev: сброс только админом и только со словом СБРОС', async () => {
  await call(ev, { method: 'POST', body: JSON.stringify({ s: 'reset1', r: 'client', ev: [{ e: 'app_open', t: 1 }] }) });
  assert.ok([...store.keys()].some(k => k.startsWith('ev/')));
  assert.equal((await call(ev, { method: 'DELETE', query: { a: 'reset', confirm: 'СБРОС' }, headers: { cookie: cookie('t_2') } })).code, 403);
  assert.equal((await call(ev, { method: 'DELETE', query: { a: 'reset' }, headers: { cookie: cookie('t_1') } })).code, 400, 'без подтверждения');
  const r = await call(ev, { method: 'DELETE', query: { a: 'reset', confirm: 'СБРОС' }, headers: { cookie: cookie('t_1') } }); assert.equal(r.code, 200); assert.ok(r.j.deleted >= 1);
  assert.ok(![...store.keys()].some(k => k.startsWith('ev/') || k.startsWith('feedback/')));
});
const remind = (await import(R + 'remind.js')).default, remindMod = await import(R + 'remind.js');
test('напоминания: расписание от специалиста, рассылка раз в событие, выключение удаляет', async () => {
  user('t_700', 'specialist'); const now = Date.now();
  assert.equal((await call(remind, { method: 'POST', body: { on: true, items: [] } })).code, 401, 'без входа');
  const items = [{ t: now + 20 * 3600e3, k: 'retest', n: 'Сидорова' }, { t: now + 30 * 3600e3, k: 'consult', n: 'Иванов', timed: true }, { t: now + 5 * 864e5, k: 'retest', n: 'Позже' }, { t: now, k: 'hack', n: 'x' }];
  const r = await call(remind, { method: 'POST', body: { on: true, items, tz: 180 }, headers: { cookie: cookie('t_700') } }); assert.equal(r.j.count, 3, 'неизвестный тип отброшен');
  const rec = JSON.parse(store.get('users/t_700.json') ? store.get('remind/t_700.json').body : '{}');
  assert.equal(remindMod.due(rec).length, 2, 'только ближайшие 36 часов');
  assert.match(remindMod.message(remindMod.due(rec), 180, 'https://x.app'), /Повторный тест: Сидорова[\s\S]*Консультация в \d\d:\d\d: Иванов/);
  assert.equal((await call(remind, { query: { a: 'cron' } })).code, 401, 'cron без секрета');
  const off = await call(remind, { method: 'POST', body: { on: false }, headers: { cookie: cookie('t_700') } }); assert.equal(off.j.on, false); assert.ok(!store.has('remind/t_700.json'));
});

test('пробный PRO: 7 дней с первого входа в полном режиме, кончается первым ретестом (у новых 4-м клиентом), не повторяется', async () => {
  SESS.APP.beta = false;
  store.set('users/t_800.json', { body: JSON.stringify({ id: 't_800', role: 'specialist', consentVersion: '2026-10-v3' }), uploadedAt: '' });
  let me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_800') } });
  assert.equal(me.j.user.trial, true); assert.equal(me.j.user.isPro, true); assert.ok(me.j.user.trialUntil > Date.now() + 6.9 * 864e5 && me.j.user.trialUntil < Date.now() + 7.1 * 864e5, '7 дней'); assert.equal(me.j.user.locked, false);
  me = await call(auth, { method: 'POST', query: { a: 'trialend' }, headers: { cookie: cookie('t_800') } });
  assert.equal(me.j.user.isPro, false); assert.equal(me.j.user.trialEndedBy, 'retest'); assert.equal(me.j.user.locked, true, 'после пробного только просмотр');
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_800') } }); assert.equal(me.j.user.trial, false, 'второй раз не стартует');
  await call(auth, { method: 'POST', query: { a: 'trialseen' }, headers: { cookie: cookie('t_800') } });
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_800') } }); assert.equal(me.j.user.trialEndSeen, true);
  // новые условия (зарегистрированы с 31.10.2026): 3 слота, пробный кончается на 4-м клиенте, ретест его не трогает
  const T2 = SESS.TERMS2_FROM + 1;
  store.set('users/t_802.json', { body: JSON.stringify({ id: 't_802', role: 'specialist', consentVersion: '2026-10-v3', created: T2 }), uploadedAt: '' });
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_802') } });
  assert.equal(me.j.user.trial, true); assert.equal(me.j.user.trialClients, 3); assert.equal(me.j.user.maxClientSlots, 3);
  me = await call(auth, { method: 'POST', query: { a: 'trialend' }, headers: { cookie: cookie('t_802') } }); assert.equal(me.j.user.trial, true, 'ретест не завершает пробный у новых');
  me = await call(auth, { method: 'POST', query: { a: 'trialend' }, body: { by: 'clients' }, headers: { cookie: cookie('t_802') } });
  assert.equal(me.j.user.isPro, false); assert.equal(me.j.user.trialEndedBy, 'clients');
  me = await call(auth, { method: 'POST', query: { a: 'trialend' }, body: { by: 'clients' }, headers: { cookie: cookie('t_800') } }); assert.equal(me.j.user.trialEndedBy, 'retest', 'у прежних клиенты не завершают');
  assert.equal(SESS.maxClientSlots({ created: T2, invitedPro: 1 }), 6); assert.equal(SESS.maxClientSlots({ created: SESS.TERMS2_FROM - 1 }), 5);
  // условия с 10.11.2026: пробный только по дате, без счета клиентов
  store.set('users/t_804.json', { body: JSON.stringify({ id: 't_804', role: 'specialist', consentVersion: '2026-10-v3', created: SESS.TERMS3_FROM + 1 }), uploadedAt: '' });
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_804') } }); assert.equal(me.j.user.trial, true); assert.equal(me.j.user.trialClients, null);
  store.set('users/t_805.json', { body: JSON.stringify({ id: 't_805', role: 'specialist', consentVersion: '2026-10-v3', created: SESS.TERMS3_FROM + 1, trialUntil: Date.now() - 1 }), uploadedAt: '' });
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_805') } }); assert.equal(me.j.user.locked, true, 'пробный истек');
  // в бете пробный не стартует
  SESS.APP.beta = true; store.set('users/t_801.json', { body: JSON.stringify({ id: 't_801', role: 'specialist', consentVersion: '2026-10-v3' }), uploadedAt: '' });
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_801') } }); assert.equal(me.j.user.trialUntil, null); SESS.APP.beta = false;
});
test('пригласи коллегу: месяц PRO только за настоящего коллегу (свое устройство, работа в 2 разных дня) или за его оплату', async () => {
  SESS.APP.beta = false; const H = (uid, dev, ip) => ({ cookie: cookie(uid), 'x-bp-dev': dev, 'x-forwarded-for': ip });
  const yday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  store.set('users/t_950.json', { body: JSON.stringify({ id: 't_950', role: 'specialist', consentVersion: '2026-10-v3', trialUntil: 1 }), uploadedAt: '' });
  await call(auth, { headers: H('t_950', 'aaaaaaaaaaaaaaaa', '1.1.1.1'), query: { a: 'me' } });
  // свой второй аккаунт с того же телефона: не засчитывается
  store.set('users/t_951.json', { body: JSON.stringify({ id: 't_951', role: 'specialist', consentVersion: '2026-10-v3', trialUntil: 1, referredBy: 't_950', acts: 2, actDays: [yday] }), uploadedAt: '' });
  await call(auth, { method: 'POST', query: { a: 'act' }, body: { d: 'aaaaaaaaaaaaaaaa' }, headers: H('t_951', 'aaaaaaaaaaaaaaaa', '2.2.2.2') });
  let o = await call(auth, { query: { a: 'me' }, headers: H('t_950', 'aaaaaaaaaaaaaaaa', '1.1.1.1') }); assert.equal(o.j.user.isPro, false, 'тот же телефон');
  // другой телефон, но все тесты в один день: рано
  store.set('users/t_952.json', { body: JSON.stringify({ id: 't_952', role: 'specialist', consentVersion: '2026-10-v3', trialUntil: 1, referredBy: 't_950', acts: 2 }), uploadedAt: '' });
  await call(auth, { method: 'POST', query: { a: 'act' }, body: { d: 'bbbbbbbbbbbbbbbb' }, headers: H('t_952', 'bbbbbbbbbbbbbbbb', '3.3.3.3') });
  o = await call(auth, { query: { a: 'me' }, headers: H('t_950', 'aaaaaaaaaaaaaaaa', '1.1.1.1') }); assert.equal(o.j.user.isPro, false, 'один день');
  // настоящий коллега: свой телефон, 3 теста в 2 дня
  store.set('users/t_953.json', { body: JSON.stringify({ id: 't_953', role: 'specialist', consentVersion: '2026-10-v3', trialUntil: 1, referredBy: 't_950', acts: 2, actDays: [yday] }), uploadedAt: '' });
  await call(auth, { method: 'POST', query: { a: 'act' }, body: { d: 'cccccccccccccccc' }, headers: H('t_953', 'cccccccccccccccc', '4.4.4.4') });
  o = await call(auth, { query: { a: 'me' }, headers: H('t_950', 'aaaaaaaaaaaaaaaa', '1.1.1.1') });
  assert.equal(o.j.user.isPro, true); assert.ok(o.j.user.planUntil > Date.now() + 29 * 864e5 && o.j.user.planUntil < Date.now() + 31 * 864e5); assert.equal(o.j.user.refBonus, 1);
  await call(auth, { method: 'POST', query: { a: 'act' }, body: { d: 'cccccccccccccccc' }, headers: H('t_953', 'cccccccccccccccc', '4.4.4.4') });
  o = await call(auth, { query: { a: 'me' }, headers: H('t_950', 'aaaaaaaaaaaaaaaa', '1.1.1.1') }); assert.equal(o.j.user.refBonus, 1, 'за одного коллегу один раз');
  // не больше 5 коллег: шестой месяц не дает
  store.set('users/t_960.json', { body: JSON.stringify({ id: 't_960', role: 'specialist', consentVersion: '2026-10-v3', trialUntil: 1, refBonus: [1, 2, 3, 4, 5].map(t => ({ t, by: 'paid' })) }), uploadedAt: '' });
  store.set('users/t_961.json', { body: JSON.stringify({ id: 't_961', role: 'specialist', consentVersion: '2026-10-v3', trialUntil: 1, referredBy: 't_960' }), uploadedAt: '' });
  assert.equal(await SESS.grantRefBonus(JSON.parse(store.get('users/t_961.json').body), 'paid'), null, 'шестой коллега');
  // оплата коллеги засчитывается без проверки устройства
  const owner = { id: 'o', planUntil: 0 }; assert.equal(SESS.refQualified({ id: 'c', acts: 3, actDays: ['a', 'b'], devs: ['x'], ips: ['n'] }, { ...owner, devs: ['y'], ips: ['n'] }), false, 'только сеть пригласившего');
  assert.equal(SESS.refQualified({ id: 'c', acts: 3, actDays: ['a', 'b'], devs: ['x'], ips: ['n', 'm'] }, { ...owner, devs: ['y'], ips: ['n'] }), true, 'одна студия, но заходил и из другой сети');
});
test('баланс за коллег: 20% от оплаты коллеги, годовой +365 дней, оплата балансом', async () => {
  SESS.APP.beta = false; process.env.LAVA_WEBHOOK_BASIC = 'bp:pw'; const h = { authorization: 'Basic ' + Buffer.from('bp:pw').toString('base64') };
  store.set('users/t_900.json', { body: JSON.stringify({ id: 't_900', role: 'specialist', consentVersion: '2026-10-v3', trialUntil: 1, balance: 800 }), uploadedAt: '' });
  store.set('users/t_901.json', { body: JSON.stringify({ id: 't_901', role: 'specialist', name: 'Коллега Петров', consentVersion: '2026-10-v3', trialUntil: 1, referredBy: 't_900', payEmail: 'kol@x.ru' }), uploadedAt: '' });
  const r = await call(lava, { method: 'POST', body: { eventType: 'payment.success', contractId: 'y-1', buyer: { email: 'kol@x.ru' }, amount: 6990 }, headers: h });
  assert.equal(r.j.uid, 't_901'); assert.ok(r.j.until > Date.now() + 360 * 864e5, 'годовой');
  let me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_900') } }); assert.equal(me.j.user.balance, 800 + 1398);
  assert.equal(me.j.user.balanceLog.at(-1).n, 'Коллега');
  me = await call(auth, { method: 'POST', query: { a: 'paybalance' }, headers: { cookie: cookie('t_900') } });
  assert.equal(me.j.user.balance, 800 + 1398 - 725); assert.equal(me.j.user.isPro, true);
  // цена в долларах: $90 за год — это год, коллеге 20% в рублях по курсу (80 по умолчанию)
  store.set('users/t_903.json', { body: JSON.stringify({ id: 't_903', role: 'specialist', consentVersion: '2026-10-v3', trialUntil: 1, referredBy: 't_900', payEmail: 'usd@x.ru' }), uploadedAt: '' });
  const ru = await call(lava, { method: 'POST', body: { eventType: 'payment.success', contractId: 'y-usd', buyer: { email: 'usd@x.ru' }, amount: 90, currency: 'USD' }, headers: h });
  assert.ok(ru.j.until > Date.now() + 360 * 864e5, 'годовой в долларах');
  me = await call(auth, { query: { a: 'me' }, headers: { cookie: cookie('t_900') } }); assert.equal(me.j.user.balance, 800 + 1398 - 725 + 1440);
  store.set('users/t_902.json', { body: JSON.stringify({ id: 't_902', role: 'specialist', consentVersion: '2026-10-v3', trialUntil: 1, balance: 100 }), uploadedAt: '' });
  assert.equal((await call(auth, { method: 'POST', query: { a: 'paybalance' }, headers: { cookie: cookie('t_902') } })).code, 400, 'мало на балансе');
  delete process.env.LAVA_WEBHOOK_BASIC;
});
test('анкета беты при выходе: оценка, цель, трудности; сводка админу', async () => {
  assert.equal((await call(fb, { method: 'POST', body: JSON.stringify({ k: 'exit', s: 7 }) })).code, 400);
  assert.equal((await call(fb, { method: 'POST', body: JSON.stringify({ k: 'exit', s: 4, w: 'exit', q: { goal: 'partly', issues: ['Камера', 'Долго'], sec: 300 } }) })).code, 200);
  const l = await call(fb, { headers: { cookie: cookie('t_1') } }); assert.equal(l.j.exitN, 1); assert.equal(l.j.exitGoals.partly, 1); assert.equal(l.j.exitIssues['Камера'], 1);
});

test('калибровка: отправляет только вошедший, без имени в пути, список и файлы только админу', async () => {
  const calib = (await import(R + 'calib.js')).default; user('t_1', 'specialist'); user('t_5', 'specialist');
  const body = JSON.stringify({ app: 'x.app', case: { caseId: 'abc', expert: { labels: [{ muscle: 'calf', side: 'LEFT', state: 'WEAK' }] }, assessments: [{ protocol: 'full' }] } });
  SESS.APP.calib = false; SESS.APP.at = Date.now();
  assert.equal((await call(calib, { method: 'POST', body, headers: { cookie: cookie('t_5') } })).code, 204, 'калибровка выключена: не принимаем');
  SESS.APP.calib = true;
  assert.equal((await call(calib, { method: 'POST', body })).code, 401, 'без входа нельзя');
  assert.equal((await call(calib, { method: 'POST', body: '{"case":{}}', headers: { cookie: cookie('t_5') } })).code, 400, 'нужна оценка и тесты');
  assert.equal((await call(calib, { method: 'POST', body, headers: { cookie: cookie('t_5') } })).code, 200);
  assert.equal((await call(calib, { headers: { cookie: cookie('t_5') } })).code, 403, 'не админ не видит');
  const ls = await call(calib, { headers: { cookie: cookie('t_1') } }); assert.equal(ls.code, 200); assert.equal(ls.j.items.length, 1);
  const one = await call(calib, { query: { p: ls.j.items[0].p }, headers: { cookie: cookie('t_1') } });
  assert.equal(one.j.case.caseId, 'abc'); assert.equal(one.j.from.id, 't_5');
  assert.equal((await call(calib, { query: { p: '../users/t_1.json' }, headers: { cookie: cookie('t_1') } })).code, 400, 'чужие пути нельзя');
});

test('веса калибровки: читают все, меняет только админ, откат и сброс', async () => {
  const calib = (await import(R + 'calib.js')).default; user('t_1', 'specialist'); user('t_5', 'specialist');
  assert.deepEqual((await call(calib, { query: { a: 'weights' } })).j.w, {}, 'по умолчанию пусто');
  assert.equal((await call(calib, { method: 'POST', query: { a: 'weights' }, body: { w: { 'a|b': .5 } }, headers: { cookie: cookie('t_5') } })).code, 403);
  await call(calib, { method: 'POST', query: { a: 'weights' }, body: { w: { 'elbow_bend_r|triceps': .35, 'bad key': 1, 'x|y': 9 } }, headers: { cookie: cookie('t_1') } });
  assert.deepEqual((await call(calib, { query: { a: 'weights' } })).j.w, { 'elbow_bend_r|triceps': .35 }, 'лишнее отброшено');
  await call(calib, { method: 'POST', query: { a: 'weights' }, body: { w: { 'elbow_bend_r|triceps': .3 } }, headers: { cookie: cookie('t_1') } });
  await call(calib, { method: 'POST', query: { a: 'weights' }, body: { undo: true }, headers: { cookie: cookie('t_1') } });
  assert.equal((await call(calib, { query: { a: 'weights' } })).j.w['elbow_bend_r|triceps'], .35, 'откат к предыдущим');
  await call(calib, { method: 'POST', query: { a: 'weights' }, body: { reset: true }, headers: { cookie: cookie('t_1') } });
  assert.deepEqual((await call(calib, { query: { a: 'weights' } })).j.w, {}, 'сброс');
});

test('нормы: только числа признаков, сводка только админу, плохая съемка не идет в нормы', async () => {
  const norms = (await import(R + 'norms.js')).default; user('t_1', 'specialist'); user('t_5', 'specialist');
  assert.equal((await call(norms, { method: 'POST', body: { f: { a: 1 } } })).code, 400, 'слишком мало признаков');
  for (const v of [2, 4, 6, 8, 10]) assert.equal((await call(norms, { method: 'POST', body: { f: { pelvic_tilt: v, valgus_max: v * 2, sq_heel: .1, name: 'Иван', 'bad key': 1, const_r: 1 }, q: 90 } })).code, 204);
  await call(norms, { method: 'POST', body: { f: { pelvic_tilt: 99, valgus_max: 99, sq_heel: 99 }, q: 30 } });
  assert.equal((await call(norms, { headers: { cookie: cookie('t_5') } })).code, 403);
  const r = await call(norms, { headers: { cookie: cookie('t_1') } });
  assert.equal(r.j.tests, 5, 'съемка 30 из 100 отброшена'); assert.equal(r.j.features.pelvic_tilt.p50, 6); assert.equal(r.j.features.name, undefined); assert.equal(r.j.features.const_r, undefined);
});

test('статистика: устройства, каналы и экраны в сводке', async () => {
  user('t_1', 'specialist');
  const evs = [{ e: 'app_open', t: 1, p: { r: 'direct', c: 'calib' } }, { e: 'device', t: 2, p: { c: 'Android 14 · Chrome', m: 'SM-A525F', n: 4, r: 'web' } },
    { e: 'test_start', t: 3 }, { e: 'cam_q', t: 4, p: { n: 24, q: 90, c: 'GPU full' } }, { e: 'test_done', t: 5, p: { n: 4, d: 200 } }, { e: 'screen', t: 6, p: { c: 'prep', d: 40, n: 3, q: 2 } }];
  assert.equal((await call(ev, { method: 'POST', body: JSON.stringify({ s: 'abcd1234', r: 'client', ev: evs }) })).code, 204);
  const r = await call(ev, { query: { a: 'stats', days: 1 }, headers: { cookie: cookie('t_1') } });
  const D = r.j.devices['Android 14 · Chrome']; assert.equal(D.test_done, 1); assert.equal(D.fps, 24); assert.equal(r.j.models['SM-A525F'], 1);
  assert.equal(r.j.channels.calib.test_done, 1); assert.equal(r.j.screens.prep.miss, 2);
});

test('remind: клиент подключает бота, напоминание за день, /stop', async () => {
  const sent = []; const f0 = globalThis.fetch; globalThis.fetch = async (u, o) => { if (String(u).includes('api.telegram.org')) { sent.push(JSON.parse(o.body)); return { ok: true }; } return f0(u, o); };
  try {
    assert.equal((await call(remind, { method: 'POST', query: { a: 'client' }, body: { d: Date.now() + 864e5 } })).code, 503, 'бот не настроен');
    process.env.TELEGRAM_BOT_TOKEN = 'tok'; process.env.TELEGRAM_BOT_USERNAME = '@bp_bot'; process.env.TG_WEBHOOK_SECRET = 'whs';
    const r = await call(remind, { method: 'POST', query: { a: 'client' }, body: { d: Date.now() + 20 * 3600e3, n: 'Анна', s: 'Иван' } }); assert.equal(r.code, 200); assert.equal(r.j.bot, 'bp_bot'); assert.match(r.j.code, /^[a-z0-9]{20}$/);
    assert.equal((await call(remind, { method: 'POST', query: { a: 'tg' }, body: { message: { chat: { id: 55 }, text: '/start c_' + r.j.code } } })).code, 401, 'вебхук без секрета');
    const wh = { 'x-telegram-bot-api-secret-token': 'whs' };
    await call(remind, { method: 'POST', query: { a: 'tg' }, headers: wh, body: { message: { chat: { id: 55 }, text: '/start c_' + r.j.code } } });
    assert.equal(sent.at(-1).chat_id, 55); assert.match(sent.at(-1).text, /Анна[\s\S]*Иван/);
    const again = await call(remind, { method: 'POST', query: { a: 'client' }, body: { code: r.j.code, d: Date.now() + 20 * 3600e3, n: 'Анна' } }); assert.equal(again.j.code, r.j.code); assert.equal(again.j.linked, true, 'тот же код, чат сохранен');
    const n0 = sent.length; const cr = await call(remind, { query: { a: 'cron' }, headers: { authorization: 'Bearer cron' } });
    assert.ok(sent.slice(n0).some(m => m.chat_id === 55 && /завтра повторный тест/i.test(m.text)), 'напоминание клиенту');
    const n1 = sent.length; await call(remind, { query: { a: 'cron' }, headers: { authorization: 'Bearer cron' } }); assert.ok(!sent.slice(n1).some(m => m.chat_id === 55), 'второй раз не шлем');
    await call(remind, { method: 'POST', query: { a: 'tg' }, headers: wh, body: { message: { chat: { id: 55 }, text: '/stop' } } });
    assert.ok(!store.has(`remindc/${r.j.code}.json`), '/stop удаляет запись');
  } finally { globalThis.fetch = f0; delete process.env.TELEGRAM_BOT_TOKEN; delete process.env.TELEGRAM_BOT_USERNAME; delete process.env.TG_WEBHOOK_SECRET; }
});

test('удаление аккаунта: ящики клиентов, напоминания и учетная запись стираются', async () => {
  user('t_900', 'specialist'); user('t_901', 'specialist');
  const mine = (await call(relay, { method: 'POST', query: { a: 'new' }, headers: { cookie: cookie('t_900') } })).j.id;
  const other = (await call(relay, { method: 'POST', query: { a: 'new' }, headers: { cookie: cookie('t_901') } })).j.id;
  await call(relay, { method: 'POST', query: { id: mine }, body: env }); await call(relay, { method: 'POST', query: { id: other }, body: env });
  store.set('remind/t_900.json', { body: '{"items":[]}', uploadedAt: new Date().toISOString() });
  const r = await call(auth, { method: 'POST', query: { a: 'delete' }, headers: { cookie: cookie('t_900') } }); assert.equal(r.code, 200);
  assert.ok(![...store.keys()].some(k => k.startsWith(`relay/${mine}/`)), 'результаты клиентов удалены');
  assert.ok(store.has(`relayrevoked/${mine}.json`), 'ссылка закрыта');
  assert.ok([...store.keys()].some(k => k.startsWith(`relay/${other}/`)), 'чужие ящики целы');
  assert.ok(!store.has('remind/t_900.json') && !store.has('users/t_900.json'), 'напоминания и аккаунт удалены');
});

test('вход по коду на почту: код, неверный код, лимит, вход', async () => {
  const mails = []; const f0 = globalThis.fetch; globalThis.fetch = async (u, o) => { if (String(u).includes('api.resend.com')) { mails.push(JSON.parse(o.body)); return { ok: true }; } return f0(u, o); };
  const fresh = (await import(R + 'auth.js?mail=1')).default; // модуль читает ключ при загрузке
  try {
    assert.equal((await call(auth, { method: 'POST', query: { a: 'mailcode' }, body: { email: 'a@b.ru' } })).code, 503, 'без ключа выключено');
    process.env.RESEND_API_KEY = 'k'; const h = (await import(R + 'auth.js?mail=2')).default;
    assert.equal((await call(h, { method: 'POST', query: { a: 'mailcode' }, body: { email: 'плохо' } })).code, 400);
    assert.equal((await call(h, { method: 'POST', query: { a: 'mailcode' }, body: { email: 'Anna@Mail.ru' } })).code, 200);
    const code = /(\d{6})/.exec(mails.at(-1).subject)[1]; assert.deepEqual(mails.at(-1).to, ['anna@mail.ru']);
    assert.equal((await call(h, { method: 'POST', query: { a: 'mailcode' }, body: { email: 'anna@mail.ru' } })).code, 429, 'не чаще раза в минуту');
    assert.equal((await call(h, { method: 'POST', query: { a: 'mail' }, body: { email: 'anna@mail.ru', code: code === '000000' ? '111111' : '000000', consent: true, health: true } })).code, 401, 'неверный код');
    const ok = await call(h, { method: 'POST', query: { a: 'mail' }, body: { email: 'anna@mail.ru', code, consent: true, health: true } });
    assert.equal(ok.code, 200); assert.match(ok.j.user.id, /^e_[0-9a-f]{24}$/); assert.equal(ok.j.user.email, 'anna@mail.ru');
    assert.equal((await call(h, { method: 'POST', query: { a: 'mail' }, body: { email: 'anna@mail.ru', code, consent: true, health: true } })).code, 401, 'код одноразовый');
  } finally { globalThis.fetch = f0; delete process.env.RESEND_API_KEY; void fresh; }
});

test('вход по ссылке из письма: согласие и роль сохранены с кодом', async () => {
  const mails = []; const f0 = globalThis.fetch; globalThis.fetch = async (u, o) => { if (String(u).includes('api.resend.com')) { mails.push(JSON.parse(o.body)); return { ok: true }; } return f0(u, o); };
  process.env.RESEND_API_KEY = 'k'; const h = (await import(R + 'auth.js?mail=3')).default;
  try {
    assert.equal((await call(h, { method: 'POST', query: { a: 'mailcode' }, body: { email: 'spec@mail.ru', role: 'specialist', consent: true, health: true } })).code, 200);
    const m = /\?ml=([A-Za-z0-9_-]+)\.(\d{6})/.exec(mails.at(-1).html); assert.ok(m, 'в письме кнопка со ссылкой');
    assert.equal(Buffer.from(m[1], 'base64url').toString(), 'spec@mail.ru');
    const ok = await call(h, { method: 'POST', query: { a: 'mail' }, body: { email: 'spec@mail.ru', code: m[2] } }); // другой браузер: без согласий в запросе
    assert.equal(ok.code, 200); assert.equal(ok.j.user.role, 'specialist');
  } finally { globalThis.fetch = f0; delete process.env.RESEND_API_KEY; }
});

test('аккаунты владельца и тестовые не попадают в статистику', async () => {
  const { noStats } = await import('../api/_session.js');
  assert.equal(noStats({ id: 'g_1', email: 'SportNauka1@gmail.com' }), true);
  assert.equal(noStats({ id: 't_2', username: 'aypovrifat' }), true);
  assert.equal(noStats({ id: 'g_3', email: 'x@gmail.com', payEmail: 'mustardmood@gmail.com' }), true);
  assert.equal(noStats({ id: 'g_4', email: 'learnnowru@gmail.com' }), false);
  assert.equal(noStats(null), false);
});

test('путь: шаги теста и записи считаются по источникам, без личных данных', async () => {
  const { PATH } = await import(R + 'ev.js'); user('t_1', 'specialist'); user('t_2', 'specialist');
  const post = (b, q = {}, headers = {}) => call(ev, { method: 'POST', query: q, body: JSON.stringify(b), headers });
  const steps = ['pub_quick_open', 'pub_quick_start', 'pub_quick_result', 'consult_click'];
  assert.equal((await post({ s: 'path01', src: 'youtube/profile', ev: steps.map((e, i) => ({ e, t: i })) })).code, 204);
  assert.equal((await post({ s: 'path01', src: 'youtube/profile', ev: [{ e: 'consult_click', t: 9 }] })).code, 204, 'повтор в той же вкладке');
  const site = { origin: 'https://rifataiupov.com' };
  assert.equal((await post({ s: 'site01', src: 'youtube/profile', e: 'site_order' }, { a: 'site' }, site)).code, 204);
  assert.equal((await post({ s: 'site01', src: 'youtube/profile', e: 'site_order' }, { a: 'site' }, { origin: 'https://evil.com' })).code, 403);
  assert.equal((await post({ s: 'site01', src: 'x', e: 'site_order' }, { a: 'site' })).code, 403, 'без адреса сайта нельзя');
  assert.equal((await post({ s: 'site01', src: 'x', e: 'consult_click' }, { a: 'site' }, site)).code, 400, 'с сайта только шаги сайта');
  assert.equal((await post({ s: 'site02', src: 'ann@mail.ru/<b>~x', e: 'site_open' }, { a: 'site' }, site)).code, 204);
  assert.equal((await post({ s: 'site03', src: 'r1234abcd/x', e: 'site_open' }, { a: 'site' }, site)).code, 204);
  assert.equal((await post({ s: 'site04', src: '__proto__', e: 'site_open' }, { a: 'site' }, site)).code, 204);
  assert.equal((await post({ s: 'check01', src: 'claude-check/path', e: 'site_pay' }, { a: 'site' }, site)).code, 204);
  assert.equal((await call(ev, { query: { a: 'funnel' }, headers: { cookie: cookie('t_2') } })).code, 403, 'только администратору');
  const f = (await call(ev, { query: { a: 'funnel', days: 1 }, headers: { cookie: cookie('t_1') } })).j;
  assert.deepEqual(f.sources['youtube/profile'], { pub_quick_open: 1, pub_quick_start: 1, pub_quick_result: 1, consult_click: 1, site_order: 1 });
  assert.equal(f.total.site_pay, undefined, 'проверка не попадает в счет людей'); assert.deepEqual(f.check, { site_pay: 1 }); assert.ok(!f.sources['claude-check/path']);
  assert.equal({}.site_open, undefined, 'чужая метка не портит объекты');
  assert.ok(f.sources['referral/x'], 'личный код приглашения не виден'); assert.ok(!JSON.stringify(f).includes('@'));
  const fs = await import('node:fs'), tr = fs.readFileSync(new URL('../js/track.js', import.meta.url), 'utf8');
  for (const [k] of PATH) if (!/^(site_|visit_)/.test(k)) assert.ok(tr.includes(`'${k}'`), k + ' есть в js/track.js');
});

test('lava: первый прием считается один раз и не включает PRO', async () => {
  const lava = (await import(R + 'lava.js')).default, was = process.env.LAVA_WEBHOOK_KEY; process.env.LAVA_WEBHOOK_KEY = 'k-visit';
  const pay = { eventType: 'payment.success', contractId: 'visit-1', product: { id: 'ed5a6dc1-b672-4568-945f-043a38a3d152' }, buyer: { email: 'visitor@example.com' }, amount: 9, currency: 'USD' };
  for (let i = 0; i < 2; i++) { const r = await call(lava, { method: 'POST', body: pay, headers: { 'x-api-key': 'k-visit' } }); assert.equal(r.code, 200); assert.equal(r.j.visit, true); }
  if (was === undefined) delete process.env.LAVA_WEBHOOK_KEY; else process.env.LAVA_WEBHOOK_KEY = was;
  assert.equal([...store.keys()].filter(k => k.includes('/visit_paid~')).length, 1);
  assert.ok(!store.get('lava/visits/visit-1.json').body.includes('visitor@'), 'почта покупателя не хранится');
});

test('программа на почте: согласие, код, вход, конфликт версий, шифр, удаление, Россия', async () => {
  const mails = [], f0 = globalThis.fetch; globalThis.fetch = async (u, o) => { if (String(u).includes('api.resend.com')) { mails.push(JSON.parse(o.body)); return { ok: true }; } return f0(u, o); }; process.env.RESEND_API_KEY = 'k';
  const { default: cab, ME_CONSENT, sweepCabinets } = await import(R + 'cabinet.js'), P = (a, body, headers) => call(cab, { method: 'POST', query: { a }, body: JSON.stringify(body), headers });
  try {
    const c0 = { v: 1, q: [{ t: Date.now() - 1e6, by: { front: [{ key: 'shoulderTilt', v: 3, err: 1, unit: '°' }] }, zones: [], h: 170 }], d: [], f: [], n: [], x: '', g: 'neck', evil: 'x' };
    assert.equal((await call(cab, { query: { a: 'open' } })).j.open, true); assert.equal((await call(cab, { query: { a: 'open' }, headers: { 'cf-ipcountry': 'RU' } })).j.open, false);
    assert.equal((await P('code', { email: 'o@mail.com' })).code, 400, 'без согласия письма нет'); assert.equal(mails.length, 0);
    assert.equal((await P('code', { email: 'o@mail.com', consent: ME_CONSENT }, { 'cf-ipcountry': 'RU' })).code, 451);
    assert.equal((await P('code', { email: 'Olga@Mail.com', consent: ME_CONSENT }, { origin: 'https://evil.com' })).code, 403);
    assert.equal((await P('code', { email: 'Olga@Mail.com', consent: ME_CONSENT })).code, 200); assert.equal((await P('code', { email: 'olga@mail.com', consent: ME_CONSENT })).code, 429);
    const code = /(\d{6})/.exec(mails[0].subject)[1]; assert.ok(!/\?ml=/.test(mails[0].html), 'это не вход специалиста');
    assert.equal((await P('login', { email: 'olga@mail.com', code: code === '000000' ? '111111' : '000000' })).code, 401);
    const l = await P('login', { email: 'olga@mail.com', code }); assert.equal(l.code, 200); assert.equal(l.j.cabinet, null); assert.equal((await P('login', { email: 'olga@mail.com', code })).code, 401, 'код одноразовый');
    const h = { 'x-me-token': l.j.token }; assert.equal((await P('save', { rev: 0, cabinet: c0 })).code, 401);
    const s = await P('save', { rev: 0, cabinet: c0 }, h); assert.equal(s.code, 200); assert.equal((await P('save', { rev: 0, cabinet: c0 }, h)).code, 409, 'старая версия не затирает новую');
    const g = await call(cab, { headers: h }); assert.equal(g.j.rev, s.j.rev); assert.equal(g.j.cabinet.g, 'neck'); assert.ok(!('evil' in g.j.cabinet));
    const files = [...store].filter(([k]) => /^me(code)?\//.test(k)), raw = JSON.stringify(files); assert.ok(files.length >= 2); assert.ok(!/olga|shoulderTilt|neck/i.test(raw), 'в хранилище нет ни почты, ни замеров');
    assert.equal((await call(cab, { headers: { 'x-me-token': l.j.token.slice(0, -2) + 'xx' } })).code, 401); assert.equal((await P('save', { rev: s.j.rev, cabinet: { v: 1, q: [] } }, h)).code, 400);
    assert.equal(await sweepCabinets(Date.now() + 100 * 864e5) >= 1, true); assert.ok([...store.keys()].some(k => k.startsWith('me/')), 'кабинет живет год');
    assert.equal((await call(cab, { method: 'DELETE', headers: h })).code, 200); assert.ok(![...store.keys()].some(k => k.startsWith('me/')));
    const later = await call(cab, { query: { a: 'later', s: '20261229T200000', e: '20261229T201000', l: 'ru' } }); assert.equal(later.code, 200); assert.match(later.body, /DTSTART:20261229T200000/); assert.equal((await call(cab, { query: { a: 'later', s: 'x', e: 'y' } })).code, 400);
    const ics = await call(cab, { query: { a: 'ics', s: '20261225T190000', e: '20261225T191500', rs: '20270121T190000', re: '20270121T191500', d: 'FR,SU,TU', u: '20270121T235900' } }); assert.equal(ics.code, 200); assert.match(ics.body, /BYDAY=FR,SU,TU/); assert.equal((await call(cab, { query: { a: 'ics', s: 'x\r\nATTACH:1' } })).code, 400);
  } finally { globalThis.fetch = f0; delete process.env.RESEND_API_KEY; }
});
