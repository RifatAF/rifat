// Менеджер владельца (VS Code и т.п.) читает всё о BodyPassport по одному ключу: участники и тарифы, статистика, отзывы
// и сводка кабинета специалиста (клиенты без фото), которую кабинет владельца отправляет сам, если это включено.
// Ключ создаёт администратор в «Администрировании»; сервер хранит только его хеш. Ключ даёт чтение и запись:
// тарифы участников, режимы приложения и команды кабинету (клиенты, ретесты, визиты, заметки).
import crypto from 'node:crypto';
import { put, get, del } from './_store.js';
import { currentUser, isAdmin, allUsers, noStats, effectivePlan, loadUser, saveUser, saveApp, loadApp, APP } from './_session.js';
import ev from './ev.js';
import feedback from './feedback.js';
import { progressSummary } from './progress.js';

const KEY = 'manager/key.json', CAB = 'manager/cabinet.json', CMD = 'manager/commands.json', MAX_CAB = 3_000_000;
// команды кабинету (выполняет кабинет администратора, когда открыт): см. runCommand в js/pro.js
const CAB_OPS = ['client_add', 'client_update', 'retest', 'visit_add', 'visit_done', 'note'];
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
async function readAll(st) { const ch = []; for await (const c of st) ch.push(Buffer.from(c)); return Buffer.concat(ch).toString('utf8'); }
async function load(n) { try { const r = await get(n, { access: 'private', useCache: false }); return r && r.stream ? JSON.parse(await readAll(r.stream)) : null; } catch (e) { return null; } }
const save = (n, o) => put(n, JSON.stringify(o), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
const body = req => (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}));

/** Пользователь по ключу менеджера (Authorization: Bearer). Только администратор, создавший ключ. */
async function byKey(req) {
  const k = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (k.length < 32) return null;
  const s = await load(KEY); if (!s || !same(s.h, sha(k))) return null;
  const u = await loadUser(s.uid); return isAdmin(u) ? u : null;
}

/** Вызвать GET-обработчик сайта от имени администратора и вернуть его JSON. */
function inner(handler, query, u) {
  return new Promise(ok => {
    let code = 200; const res = { setHeader() { return res; }, status(c) { code = c; return res; }, json(o) { ok(code < 300 ? o : { error: o && o.error || code }); return res; },
      send(o) { ok(o); return res; }, end() { ok(null); return res; } };
    Promise.resolve(handler({ method: 'GET', query, headers: {}, __asUser: u }, res)).catch(e => ok({ error: String(e && e.message || e) }));
  });
}

async function users() {
  const all = (await allUsers()).sort((x, y) => (y.created || 0) - (x.created || 0));
  return all.map(x => ({ id: x.id, name: x.name, email: x.email || null, username: x.username || null, provider: x.provider, role: x.role || null, specialty: x.specialty || null,
    plan: effectivePlan(x).plan, paidUntil: x.planUntil || 0, paidEver: !!x.paidEver, trialUntil: x.trialUntil || 0, trialEndedBy: x.trialEndedBy || null,
    created: x.created || 0, lastLogin: x.lastLogin || 0, ref: x.ref || null, invited: x.invited || 0, invitedPro: x.invitedPro || 0, balance: x.balance || 0, own: noStats(x) }));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const a = String(req.query.a || '');
    // из кабинета (вход по cookie): создать ключ и отправить сводку кабинета
    if (req.method === 'POST' && (a === 'newkey' || a === 'cabinet' || a === 'off')) {
      const u = await currentUser(req); if (!isAdmin(u)) return res.status(403).json({ error: 'только администратор' });
      if (a === 'newkey') { const key = crypto.randomBytes(30).toString('base64url'); await save(KEY, { h: sha(key), uid: u.id, at: Date.now() }); return res.status(200).json({ key }); }
      if (a === 'off') { await Promise.all([KEY, CAB, CMD].map(n => del(n).catch(() => null))); return res.status(200).json({ ok: true }); }
      const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
      if (raw.length > MAX_CAB) return res.status(413).json({ error: 'сводка больше 3 МБ' });
      await save(CAB, { at: Date.now(), uid: u.id, data: body(req) }); return res.status(200).json({ ok: true });
    }
    // кабинет забирает команды менеджера и отчитывается (вход по cookie)
    if (a === 'inbox' || a === 'done') {
      const u = await currentUser(req); if (!isAdmin(u)) return res.status(403).json({ error: 'только администратор' });
      const q = (await load(CMD)) || [];
      if (a === 'inbox') return res.status(200).json(q.filter(c => c.status === 'new'));
      if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
      const b = body(req), c = q.find(x => x.id === String(b.id || '')); if (!c) return res.status(404).json({ error: 'нет такой команды' });
      Object.assign(c, { status: b.ok === false ? 'failed' : 'done', result: String(b.result || '').slice(0, 2000), doneAt: Date.now() });
      await save(CMD, q); return res.status(200).json(c);
    }
    const u = await byKey(req);
    if (!u) return res.status(401).json({ error: 'нужен ключ менеджера: Authorization: Bearer <ключ из Администрирования>' });
    if (req.method === 'POST') {
      const b = body(req);
      if (a === 'setplan') { // тариф участника: start | pro | studio на days дней (по умолчанию 30)
        if (!['start', 'pro', 'studio'].includes(b.plan)) return res.status(400).json({ error: 'plan: start | pro | studio' });
        const all = b.id ? null : await allUsers(), t = b.id ? await loadUser(String(b.id)) : all.find(x => x.email && x.email.toLowerCase() === String(b.email || '').toLowerCase());
        if (!t) return res.status(404).json({ error: 'нет такого участника (id или email)' });
        const days = Number.isFinite(+b.days) && b.days != null ? Math.max(0, Math.min(400, +b.days)) : 30;
        t.plan = b.plan; t.planUntil = b.plan === 'start' ? 0 : Math.max(Date.now(), t.planUntil || 0) + days * 864e5;
        await saveUser(t); return res.status(200).json({ ok: true, id: t.id, plan: effectivePlan(t) });
      }
      if (a === 'appmode') { await loadApp(true); await saveApp(b.beta !== false); return res.status(200).json({ beta: APP.beta }); }
      if (a === 'calibmode') { await loadApp(true); await saveApp(APP.beta, b.calib === true); return res.status(200).json({ calib: APP.calib }); }
      if (a === 'command') { // команда кабинету: {op, ...}; результат: GET ?a=commands&id=
        if (!CAB_OPS.includes(b.op)) return res.status(400).json({ error: 'op', ops: CAB_OPS });
        const q = (await load(CMD)) || [], item = { id: crypto.randomUUID(), at: Date.now(), status: 'new', op: b.op, args: b };
        q.push(item); await save(CMD, q.slice(-200)); return res.status(200).json(item);
      }
      return res.status(400).json({ error: 'неизвестное действие', a: ['setplan', 'appmode', 'calibmode', 'command'] });
    }
    if (req.method !== 'GET') return res.status(405).json({ error: 'method' });
    if (a === 'commands') { const q = (await load(CMD)) || []; const id = req.query.id ? String(req.query.id) : null, st = req.query.status ? String(req.query.status) : null;
      return res.status(200).json(q.filter(c => (!id || c.id === id) && (!st || c.status === st))); }
    const days = Math.max(1, Math.min(90, +req.query.days || 14));
    if (a === 'users') return res.status(200).json({ users: await users() });
    if (a === 'stats') return res.status(200).json(await inner(ev, { a: 'stats', days: String(days) }, u));
    if (a === 'funnel') return res.status(200).json(await inner(ev, { a: 'funnel', days: String(days) }, u)); // путь: ссылка → тест → запись → оплата, легкий запрос
    if (a === 'progress') return res.status(200).json(await progressSummary()); // как идут занятия у тех, кто согласился делиться: только суммы
    if (a === 'feedback') return res.status(200).json(await inner(feedback, { days: String(+req.query.days || 30) }, u));
    if (a === 'cabinet') { const c = await load(CAB); return c ? res.status(200).json(c) : res.status(404).json({ error: 'кабинет ещё не отправлял сводку' }); }
    if (a === 'summary' || a === '') {
      // сводка легкая (участники и кабинет): события и отзывы читают сотни файлов и не укладываются в лимит Worker, их берут отдельно
      const [us, cab] = await Promise.all([users(), load(CAB)]);
      const real = us.filter(x => !x.own), now = Date.now();
      const counts = { users: real.length, specialists: real.filter(x => x.role === 'specialist').length, pro: real.filter(x => x.plan === 'pro').length,
        paidEver: real.filter(x => x.paidEver).length, trial: real.filter(x => x.trialUntil > now).length, new7d: real.filter(x => x.created > now - 7 * 864e5).length,
        active7d: real.filter(x => x.lastLogin > now - 7 * 864e5).length };
      return res.status(200).json({ at: now, site: 'bodypassport.app', counts, users: us, cabinet: cab, more: ['?a=funnel&days=14', '?a=stats&days=14', '?a=progress', '?a=feedback&days=30'] });
    }
    return res.status(400).json({ error: 'неизвестный запрос', a: ['summary', 'users', 'funnel', 'stats', 'feedback', 'cabinet', 'commands'] });
  } catch (e) { console.error('manager', e); return res.status(500).json({ error: 'server' }); }
}
