// Мост «приложение Тренировки ↔ менеджер». Приложение присылает снимок данных и забирает команды,
// менеджер читает снимок и ставит команды. Доступ по одному секретному ключу (Authorization: Bearer ...).
// Первый, кто прислал снимок с ключом, закрепляет его: сервер хранит только хеш ключа. Всё лежит в хранилище сайта (_store.js: Cloudflare R2).
import crypto from 'node:crypto';
import { put, get, del } from './_store.js';

const P = 'trainer/';
const MAX_COMMANDS = 200;

async function readAll(stream) { const ch = []; for await (const c of stream) ch.push(Buffer.from(c)); return Buffer.concat(ch).toString('utf8'); }
async function load(name) {
  try { const r = await get(P + name, { access: 'private', useCache: false }); return r && r.stream ? JSON.parse(await readAll(r.stream)) : null; } catch (e) { return null; }
}
async function save(name, obj) {
  await put(P + name, JSON.stringify(obj), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
}
const hash = k => crypto.createHash('sha256').update(k).digest('hex');
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const body = req => (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}));

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const op = String(req.query.op || '');
    const key = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (key.length < 24) return res.status(401).json({ error: 'нужен ключ: Authorization: Bearer <ключ из приложения>' });
    const owner = await load('owner.json');
    if (!owner) {
      // Ещё никто не подключился: закрепить ключ может только приложение своим первым снимком.
      if (!(req.method === 'POST' && op === 'push')) return res.status(401).json({ error: 'приложение ещё не подключено' });
      await save('owner.json', { h: hash(key), at: Date.now() });
    } else if (!same(owner.h, hash(key))) return res.status(401).json({ error: 'неверный ключ' });

    if (req.method === 'POST' && op === 'push') {
      await save('snapshot.json', { at: Date.now(), data: body(req) });
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'GET' && (op === 'snapshot' || op === '')) {
      const s = await load('snapshot.json');
      return s ? res.status(200).json(s) : res.status(404).json({ error: 'снимка ещё нет' });
    }
    if (req.method === 'POST' && op === 'command') {
      const b = body(req);
      const text = String(b.text || '').trim().slice(0, 2000);
      if (!text) return res.status(400).json({ error: 'нужен text' });
      const q = (await load('commands.json')) || [];
      const item = { id: crypto.randomUUID(), text, at: Date.now(), status: 'new' };
      q.push(item);
      await save('commands.json', q.slice(-MAX_COMMANDS));
      return res.status(200).json(item);
    }
    if (req.method === 'GET' && op === 'commands') {
      const q = (await load('commands.json')) || [];
      const st = req.query.status ? String(req.query.status) : null;
      const id = req.query.id ? String(req.query.id) : null;
      return res.status(200).json(q.filter(c => (!st || c.status === st) && (!id || c.id === id)));
    }
    if (req.method === 'POST' && op === 'done') {
      const b = body(req);
      const q = (await load('commands.json')) || [];
      const c = q.find(x => x.id === String(b.id || ''));
      if (!c) return res.status(404).json({ error: 'нет такой команды' });
      c.status = b.ok === false ? 'failed' : 'done';
      c.result = String(b.result || '').slice(0, 4000);
      c.doneAt = Date.now();
      await save('commands.json', q);
      return res.status(200).json(c);
    }
    if (req.method === 'POST' && op === 'reset') {
      // Сменить ключ: всё стирается, следующий снимок приложения закрепит новый ключ.
      await Promise.all(['owner.json', 'snapshot.json', 'commands.json'].map(n => del(P + n).catch(() => null)));
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'неизвестная операция', ops: ['GET snapshot', 'POST command {text}', 'GET commands[?status=new|done&id=]', 'POST push', 'POST done {id,result,ok}', 'POST reset'] });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
}
