// Статистика занятий программы «Осанка: 4 недели», 24.12.2026, Рифат: программа бесплатная, человек по желанию делится, как идут занятия.
// Только после отдельного согласия (js/share-stats.js). Человек известен серверу лишь как случайный номер с его телефона: без имени, почты, аккаунта, IP, фото, градусов и метки ролика.
// Файл st/<номер>/<вид>-<порядок>.json. Повторная отправка перезаписывает файл, поэтому двойного счета нет. Удаление по номеру: DELETE ?id=. Срок 12 месяцев (cron).
// Сводку видят администратор (GET ?a=summary) и менеджер владельца по ключу (api/manager.js ?a=progress): только суммы, без номеров.
import { put, list, get, del } from './_store.js';
import { currentUser, isAdmin } from './_session.js';

export const STATS_VER = '2026-12-24', KEEP_DAYS = 365, MIN_GROUP = 10;
// Россия: закон о персональных данных требует первичную запись данных граждан на серверах в стране, а хранилище в Северной Америке.
// До решения юриста просьбу делиться там не показываем и записи не принимаем. Снять запрет: убрать 'RU' отсюда.
const CLOSED = new Set(['RU']); export const closed = req => CLOSED.has(String(req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || '').toUpperCase());
const ID = /^[A-Za-z0-9_-]{22}$/, ZONES = new Set(['neck', 'upper_back', 'core', 'glutes', 'glute_side']), LOAD = new Set(['Легко', 'В самый раз', 'Тяжело']), PAIN = new Set(['Нет', 'Немного', 'Сильный']);
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, zone = z => ZONES.has(z) ? z : null;
const day = t => new Date(t).toISOString().slice(0, 10);
/** Белый список: лишнее поле не сохраняем, неверное значение отклоняем. */
export function cleanProgress(b) {
  if (!b || typeof b !== 'object' || !ID.test(b.id || '') || b.v !== STATS_VER) return null;
  if (b.k === 'start') return { id: b.id, name: 'start-0', row: { k: 'start', goal: zone(b.goal), found: [...new Set(Array.isArray(b.found) ? b.found.filter(z => ZONES.has(z)) : [])] } };
  if (b.k === 'session' && int(b.n, 1, 400) && int(b.w, 0, 60) && LOAD.has(b.load) && PAIN.has(b.pain)) return { id: b.id, name: 'session-' + b.n, row: { k: 'session', n: b.n, w: b.w, zone: zone(b.zone), load: b.load, pain: b.pain, done: int(b.done, 0, 6) ? b.done : null } };
  if (b.k === 'retest' && int(b.n, 2, 60) && int(b.days, 0, 800) && int(b.sessions, 0, 400) && int(b.from, 0, 40) && int(b.to, 0, 40)) { const c = b.ch && typeof b.ch === 'object' ? b.ch : {};
    return { id: b.id, name: 'retest-' + b.n, row: { k: 'retest', n: b.n, days: b.days, sessions: b.sessions, from: b.from, to: b.to, better: int(c.better, 0, 30) ? c.better : 0, same: int(c.same, 0, 30) ? c.same : 0, worse: int(c.worse, 0, 30) ? c.worse : 0 } }; }
  return null;
}
async function walk(prefix, fn) { let cursor; do { const r = await list({ prefix, limit: 1000, cursor }); cursor = r.hasMore ? r.cursor : undefined; await fn(r.blobs); } while (cursor); }
const text = async s => { const ch = []; for await (const c of s) ch.push(Buffer.from(c)); return Buffer.concat(ch).toString('utf8'); };
/** Суммы для владельца. people: Map(номер → записи). */
export function totals(people) {
  const o = { people: 0, sessions: 0, did: { 1: 0, 3: 0, 6: 0, 12: 0 }, weeks: [0, 0, 0, 0], goal: {}, found: {}, load: {}, pain: {}, byZone: {}, retest: { people: 0, daysMedian: null, fewer: 0, same: 0, more: 0, better: 0, unchanged: 0, worse: 0, regular: { n: 0, fewer: 0 }, rare: { n: 0, fewer: 0 } } }, add = (m, k) => { if (k) m[k] = (m[k] || 0) + 1; }, ds = [];
  for (const rows of people.values()) { o.people++; const s = rows.filter(r => r.k === 'session'), st = rows.find(r => r.k === 'start'), rt = rows.filter(r => r.k === 'retest').sort((a, b) => a.n - b.n).at(-1);
    if (st) { add(o.goal, st.goal); st.found.forEach(z => add(o.found, z)); }
    o.sessions += s.length; for (const n of [1, 3, 6, 12]) if (s.length >= n) o.did[n]++; for (let w = 0; w < 4; w++) if (s.some(r => r.w === w)) o.weeks[w]++;
    for (const r of s) { add(o.load, r.load); add(o.pain, r.pain); if (r.zone) { const z = (o.byZone[r.zone] ||= { n: 0, strong: 0, hard: 0 }); z.n++; if (r.pain === 'Сильный') z.strong++; if (r.load === 'Тяжело') z.hard++; } }
    if (rt) { const R = o.retest, d = rt.to - rt.from; R.people++; ds.push(rt.days); R[d < 0 ? 'fewer' : d > 0 ? 'more' : 'same']++; R.better += rt.better; R.unchanged += rt.same; R.worse += rt.worse; const g = R[rt.sessions >= 8 ? 'regular' : 'rare']; g.n++; if (d < 0) g.fewer++; } }
  if (ds.length) o.retest.daysMedian = ds.sort((a, b) => a - b)[Math.floor(ds.length / 2)];
  // меньше 10 человек: по разбивке можно догадаться о конкретном человеке, показываем только общий счет
  if (o.people < MIN_GROUP) return { people: o.people, sessions: o.sessions, small: true, need: MIN_GROUP }; if (o.retest.people < MIN_GROUP) o.retest = { people: o.retest.people, small: true }; return o;
}
export async function progressSummary() { const people = new Map(), names = []; await walk('st/', async bl => { names.push(...bl.map(b => b.pathname)); });
  const l = names.slice(-4000); for (let i = 0; i < l.length; i += 20) await Promise.all(l.slice(i, i + 20).map(async n => { try { const g = await get(n, { access: 'private', useCache: false }), id = n.split('/')[1]; const r = JSON.parse(await text(g.stream)); (people.get(id) || people.set(id, []).get(id)).push(r); } catch (e) {} }));
  return { ...totals(people), files: names.length, cut: names.length > l.length }; }
/** Уборка по расписанию: записи старше срока. */
export async function sweepProgress(now = Date.now()) { let n = 0; await walk('st/', async bl => { const old = bl.filter(b => +new Date(b.uploadedAt) < now - KEEP_DAYS * 864e5).map(b => b.url); if (old.length) { await del(old); n += old.length; } }); return n; }

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET' && req.query.a === 'open') return res.status(200).json({ open: !closed(req) });
    if (req.method === 'GET') { const u = await currentUser(req); if (!isAdmin(u)) return res.status(403).json({ error: 'forbidden' }); return res.status(200).json(await progressSummary()); }
    const origin = req.headers.origin; let oh = null; try { oh = origin ? new URL(origin).host : null; } catch (e) { oh = '?'; } if (origin && oh !== req.headers.host) return res.status(403).json({ error: 'origin' });
    if (req.method === 'DELETE') { const id = String(req.query.id || ''); if (!ID.test(id)) return res.status(400).json({ error: 'bad id' }); let n = 0; await walk(`st/${id}/`, async bl => { const u = bl.map(b => b.url); if (u.length) { await del(u); n += u.length; } }); return res.status(200).json({ ok: true, deleted: n }); }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' }); if (closed(req)) return res.status(451).json({ error: 'region' });
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}); if (raw.length > 1024) return res.status(413).json({ error: 'too large' });
    let c; try { c = cleanProgress(JSON.parse(raw)); } catch (e) { c = null; } if (!c) return res.status(400).json({ error: 'bad body' });
    await put(`st/${c.id}/${c.name}.json`, JSON.stringify({ ...c.row, d: day(Date.now()).slice(0, 7) }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
    return res.status(204).end();
  } catch (e) { console.error('progress', e); return res.status(500).json({ error: 'server' }); }
}
