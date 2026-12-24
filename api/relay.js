// Ретранслятор результатов «клиент → специалист».
// Сервер хранит только зашифрованные данные: ключ живет во фрагменте ссылки (#...), который браузер не отправляет на сервер.
// Ящик (id) выдает сервер вошедшему специалисту и подписывает: в id зашиты случайная часть, метка владельца и подпись.
// Отправить может любой, у кого есть ссылка (клиенту вход не обязателен), но только в подписанный ящик.
// Забрать и удалить может только владелец ящика.
import crypto from 'node:crypto';
import { put, list, get, del } from './_store.js';
import { currentUser, saveUser } from './_session.js';

const ID = /^[A-Za-z0-9_-]{16,64}$/;
const MAX = 3.5 * 1024 * 1024;
const PER_ID = 20; // не больше 20 неразобранных результатов на одну ссылку: защита от засорения хранилища
const PER_DAY = 30; // новых ящиков на специалиста в сутки
const KEEP_DAYS = 30; // неразобранные результаты старше удаляются по расписанию
const EV_KEEP_DAYS = 120; // события аналитики
// ящики старого формата (id создавал браузер) принимаются до этой даты, чтобы не сломать уже отправленные ссылки
const LEGACY_UNTIL = Date.parse(process.env.RELAY_LEGACY_UNTIL || '2026-11-30T23:59:59Z');

const SECRET = process.env.SESSION_SECRET || '';
const mac = (s, n) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url').slice(0, n);
const ownerTag = uid => mac('relay-owner:' + uid, 8);
// id = 22 знака случайности + 8 знаков метки владельца + 16 знаков подписи = 46
function issue(uid) { const r = crypto.randomBytes(16).toString('base64url'), t = ownerTag(uid); return r + t + mac('relay-id:' + r + t, 16); }
function parse(id) {
  if (!SECRET || id.length !== 46) return null;
  const r = id.slice(0, 22), t = id.slice(22, 30), s = Buffer.from(id.slice(30)), want = Buffer.from(mac('relay-id:' + r + t, 16));
  return s.length === want.length && crypto.timingSafeEqual(s, want) ? { tag: t } : null;
}
const legacyOk = () => Date.now() < LEGACY_UNTIL;
// может ли пользователь читать и удалять этот ящик
const owns = (u, id) => { const p = parse(id); return p ? p.tag === ownerTag(u.id) : legacyOk(); };

// уведомление владельцу ящика: метка владельца → id аккаунта хранится отдельно (сам id ящика его не раскрывает).
// Telegram-аккаунтам бот пишет сразу; сообщение без имени клиента и без данных теста, они зашифрованы.
const ownerPath = tag => `relayowner/${tag}.json`;
/** Удаление аккаунта: все ящики владельца закрываются и очищаются, связь метки с аккаунтом стирается. */
export async function purgeOwner(uid) { const tag = ownerTag(uid); let cursor, n = 0; const ids = new Set();
  do { const r = await list({ prefix: 'relay/', limit: 1000, cursor }); cursor = r.hasMore ? r.cursor : undefined;
    const mine = r.blobs.filter(b => { const id = b.pathname.split('/')[1] || ''; const p = parse(id); if (p && p.tag === tag) { ids.add(id); return true; } return false; });
    if (mine.length) { await del(mine.map(b => b.url)); n += mine.length; } } while (cursor);
  for (const id of ids) await put(`relayrevoked/${id}.json`, JSON.stringify({ at: Date.now(), by: 'account_deleted' }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
  await del(ownerPath(tag)).catch(() => {}); return n; }
async function rememberOwner(u) { if (u.relayTag === ownerTag(u.id)) return;
  await put(ownerPath(ownerTag(u.id)), JSON.stringify({ uid: u.id }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
  u.relayTag = ownerTag(u.id); await saveUser(u); }
async function notifyOwner(tag, origin) {
  const tok = process.env.TELEGRAM_BOT_TOKEN; if (!tok) return;
  const r = await get(ownerPath(tag), { access: 'private', useCache: false }).catch(() => null); if (!r || !r.stream) return;
  const { uid } = JSON.parse(await readAll(r.stream)); if (!/^t_\d+$/.test(uid || '')) return;
  await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(4000),
    body: JSON.stringify({ chat_id: uid.slice(2), text: 'BodyPassport: клиент прошел тест по вашей ссылке. Результат в кабинете: ' + (origin || 'https://bodypassport.app') + '/?pro=1', disable_web_page_preview: true }) }).catch(() => {});
}
async function readAll(stream) { const chunks = []; for await (const c of stream) chunks.push(Buffer.from(c)); return Buffer.concat(chunks).toString('utf8'); }

// ежедневная уборка (Vercel Cron): старые неразобранные результаты и события
export async function cleanup() {
  let n = 0;
  for (const [prefix, days] of [['relay/', KEEP_DAYS], ['ev/', EV_KEEP_DAYS], ['fn/', EV_KEEP_DAYS], ['feedback/', 365], ['share/', 90], ['sharecount/', 2]]) {
    const edge = Date.now() - days * 864e5; let cursor;
    do { const r = await list({ prefix, limit: 1000, cursor }); cursor = r.hasMore ? r.cursor : undefined;
      const old = r.blobs.filter(b => new Date(b.uploadedAt).getTime() < edge).map(b => b.url);
      if (old.length) { await del(old); n += old.length; } } while (cursor);
  }
  return n;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const a = String(req.query.a || '');
  const revoked = async id => { try { const { blobs } = await list({ prefix: `relayrevoked/${id}`, limit: 1 }); return blobs.length > 0; } catch (e) { return false; } };
  try {
    // жива ли ссылка: специалист мог удалить клиента и закрыть доступ (ответ без данных, только да/нет)
    // жива ли ссылка и какой тест сейчас назначен (специалист мог сменить тест после отправки; это только названия шагов, без данных клиента)
    if (req.method === 'GET' && a === 'alive') { const id = String(req.query.id || ''); if (!ID.test(id)) return res.status(400).json({ error: 'bad id' });
      const pr = await get(`relayproto/${id}.json`, { access: 'private', useCache: false }).catch(() => null); let p = null;
      if (pr && pr.stream) { try { p = JSON.parse(await readAll(pr.stream)).p; } catch (e) {} }
      return res.status(200).json({ alive: !(await revoked(id)), ...(Array.isArray(p) ? { p } : {}) }); }
    if (req.method === 'POST' && a !== 'new' && a !== 'revoke' && a !== 'proto') {
      const id = String(req.query.id || '');
      if (!ID.test(id)) return res.status(400).json({ error: 'bad id' });
      if (!parse(id) && !legacyOk()) return res.status(410).json({ error: 'link expired' });
      const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
      if (body.length > MAX) return res.status(413).json({ error: 'too large' });
      // принимаем только конверт шифрования, а не произвольные данные
      let env; try { env = JSON.parse(body); } catch (e) { return res.status(400).json({ error: 'bad body' }); }
      if (!env || env.v !== 1 || typeof env.iv !== 'string' || typeof env.ct !== 'string') return res.status(400).json({ error: 'bad body' });
      if (await revoked(id)) return res.status(410).json({ error: 'revoked' });
      const { blobs } = await list({ prefix: `relay/${id}/`, limit: PER_ID });
      if (blobs.length >= PER_ID) return res.status(429).json({ error: 'too many' });
      const name = `relay/${id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`;
      await put(name, body, { access: 'private', contentType: 'application/json', addRandomSuffix: false });
      const pid = parse(id); if (pid) await notifyOwner(pid.tag, req.headers.host ? 'https://' + req.headers.host : null).catch(() => {});
      return res.status(200).json({ ok: true });
    }
    const u = await currentUser(req);
    if (!u || u.role !== 'specialist') return res.status(401).json({ error: 'login' });
    await rememberOwner(u).catch(() => {}); // старые ссылки тоже начнут присылать уведомления, как только специалист откроет кабинет
    // специалист удалил клиента: ящик закрывается навсегда, неразобранные результаты стираются
    if (req.method === 'POST' && a === 'revoke') { const id = String(req.query.id || ''); if (!ID.test(id)) return res.status(400).json({ error: 'bad id' });
      if (!owns(u, id)) return res.status(403).json({ error: 'forbidden' });
      await put(`relayrevoked/${id}.json`, JSON.stringify({ at: Date.now() }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
      const { blobs } = await list({ prefix: `relay/${id}/`, limit: 100 }); if (blobs.length) await del(blobs.map(b => b.url));
      return res.status(200).json({ ok: true }); }
    // смена теста по уже отправленной ссылке: только владелец ящика
    if (req.method === 'POST' && a === 'proto') { const id = String(req.query.id || ''); if (!ID.test(id)) return res.status(400).json({ error: 'bad id' });
      if (!owns(u, id)) return res.status(403).json({ error: 'forbidden' });
      let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
      const p = b && Array.isArray(b.p) ? [...new Set(b.p.filter(x => typeof x === 'string' && /^[a-z_]{1,20}$/.test(x)))].slice(0, 12) : [];
      if (!p.length) return res.status(400).json({ error: 'bad protocol' });
      await put(`relayproto/${id}.json`, JSON.stringify({ p, at: Date.now() }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
      return res.status(200).json({ ok: true }); }
    if (req.method === 'POST') { // a === 'new': новый подписанный ящик
      if (!SECRET) return res.status(503).json({ error: 'not configured' });
      const day = new Date().toISOString().slice(0, 10);
      if (u.relayDay !== day) { u.relayDay = day; u.relayN = 0; }
      if (u.relayN >= PER_DAY) return res.status(429).json({ error: 'лимит новых ссылок на сегодня' });
      u.relayN++; await saveUser(u);
      return res.status(200).json({ id: issue(u.id) });
    }
    if (req.method === 'GET') {
      const ids = [...new Set(String(req.query.ids || '').split(',').filter(x => ID.test(x) && owns(u, x)))].slice(0, 200);
      const out = {};
      // параллельно пачками по 10: последовательный обход упирался бы в лимит времени функции
      for (let i = 0; i < ids.length; i += 10) {
        await Promise.all(ids.slice(i, i + 10).map(async id => {
          const { blobs } = await list({ prefix: `relay/${id}/`, limit: PER_ID });
          out[id] = (await Promise.all(blobs.map(async b => { const r = await get(b.pathname, { access: 'private', useCache: false }).catch(() => null); return r && r.stream ? { p: b.pathname, data: await readAll(r.stream) } : null; }))).filter(Boolean);
        }));
      }
      return res.status(200).json(out);
    }
    if (req.method === 'DELETE') {
      const p = String(req.query.p || ''), m = p.match(/^relay\/([A-Za-z0-9_-]{16,64})\/[0-9a-z-]+\.json$/);
      if (!m) return res.status(400).json({ error: 'bad path' });
      if (!owns(u, m[1])) return res.status(403).json({ error: 'forbidden' });
      await del(p); return res.status(200).json({ ok: true });
    }
    res.status(405).json({ error: 'method' });
  } catch (e) { console.error('relay', e); res.status(500).json({ error: 'server' }); }
}
