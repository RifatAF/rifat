// Вход человека в свою программу по почте, 25.12.2026, Рифат: «пользователи через емейл заходили в свой личный кабинет».
// Это не аккаунт специалиста (api/auth.js): нет роли, тарифа и списка пользователей. Почту не храним, только ее необратимый отпечаток с ключом сервера.
// Кабинет: замеры, зоны, отметки занятий и ответы после них, без фото. Лежит в me/<отпечаток>.json зашифрованным (AES-256-GCM). Срок: 12 месяцев без записи (cron).
//   GET ?a=open              можно ли входить отсюда
//   POST ?a=code {email, consent}   код на почту; POST ?a=login {email, code} → {token, cabinet, rev}
//   GET / POST ?a=save {rev, cabinet} / DELETE  с заголовком x-me-token
//   GET ?a=ics&…             события для календаря iPhone (Safari не открывает файл, собранный на странице)
import crypto from 'node:crypto';
import { put, get, del, list } from './_store.js';
import { closed } from './progress.js';
import { cleanCabinet, reminderIcs, laterIcs } from '../js/cabinetdata.js';

export const ME_CONSENT = '2026-12-25', KEEP_DAYS = 365, TOKEN_DAYS = 180, MAX = 250e3;
const S = () => process.env.SESSION_SECRET || '', mailKey = () => process.env.RESEND_API_KEY || '', EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
const mac = s => crypto.createHmac('sha256', S()).update(s).digest('base64url'), norm = e => String(e || '').trim().toLowerCase().slice(0, 120);
const meId = e => mac('me-id:' + e).slice(0, 32), codePath = id => `mecode/${id}.json`, cabPath = id => `me/${id}.json`;
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const token = id => { const p = id + '.' + (Date.now() + TOKEN_DAYS * 864e5).toString(36); return p + '.' + mac('me-tok:' + p); };
const tokenId = t => { const m = /^([A-Za-z0-9_-]{32})\.([0-9a-z]{6,12})\.([A-Za-z0-9_-]{43})$/.exec(String(t || '')); return m && same(m[3], mac('me-tok:' + m[1] + '.' + m[2])) && parseInt(m[2], 36) > Date.now() ? m[1] : null; };
const key = () => crypto.createHash('sha256').update('me-key:' + S()).digest();
const seal = o => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(), iv), ct = Buffer.concat([c.update(JSON.stringify(o), 'utf8'), c.final()]); return { v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') }; };
const open = b => { const d = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(b.iv, 'base64')); d.setAuthTag(Buffer.from(b.tag, 'base64')); return JSON.parse(Buffer.concat([d.update(Buffer.from(b.ct, 'base64')), d.final()]).toString('utf8')); };
// файла нет и хранилище не ответило это разные случаи: при сбое нельзя сказать «программы нет» и затереть ее пустой
async function read(p) { let r; try { r = await get(p, { access: 'private', useCache: false }); } catch (e) { if (/nf|not.?found|404/i.test(e.name + e.message)) return null; throw e; } if (!r || !r.stream) return null; const ch = []; for await (const c of r.stream) ch.push(Buffer.from(c)); return JSON.parse(Buffer.concat(ch).toString('utf8')); }
const write = (p, o) => put(p, JSON.stringify(o), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
const load = async id => { const b = await read(cabPath(id)); return b ? open(b) : null; };

const lang = l => l === 'en' || l === 'ja' ? l : 'ru';
const LETTER = { ru: ['Здравствуйте! Ваш код для входа в программу «Осанка: 4 недели»:', 'Введите его в приложении. Код действует 10 минут.', 'Если вы не входили, просто удалите это письмо. Код никому не сообщайте.', 'Код для входа'],
  en: ['Hello! Here is your code to open “Posture: 4 Weeks”:', 'Enter it in the app. The code works for 10 minutes.', "If this wasn't you, just delete this email. Don't share the code with anyone.", 'Your sign-in code'],
  ja: ['こんにちは。「姿勢 4週間プログラム」のログインコードをお送りします。', 'アプリの画面に入力してください。コードの有効期限は10分です。', 'お心当たりがない場合は、このメールを削除してください。コードは誰にも教えないでください。', 'ログインコード'] };
async function sendCode(email, l) {
  const e = norm(email); if (!EMAIL.test(e)) return [400, 'Проверьте адрес почты']; if (!mailKey() || !S()) return [503, 'Вход по почте временно не работает'];
  const id = meId(e), now = Date.now(), old = await read(codePath(id)), sent = ((old && old.sent) || []).filter(t => now - t < 3600e3);
  if (sent.length && old.h && now - sent.at(-1) < 60e3) return [429, 'Письмо уже отправлено. Новое можно через минуту']; if (sent.length >= 5) return [429, 'Слишком много писем. Попробуйте через час'];
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#13212B;max-width:480px"><p>${LETTER[l][0]}</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px;margin:20px 0">${code}</p><p>${LETTER[l][1]}</p><p style="color:#5A6872;font-size:14px">${LETTER[l][2]}</p></div>`;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + mailKey(), 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'BodyPassport <onboarding@resend.dev>', to: [e], subject: `${LETTER[l][3]}: ${code}`, html, text: `${LETTER[l][0]} ${code}\n${LETTER[l][1]} ${LETTER[l][2]}` }) }).catch(() => null);
  if (!r || !r.ok) return [502, 'Письмо не отправилось. Попробуйте позже'];
  await write(codePath(id), { h: mac(`me-code:${id}:${code}`), exp: now + 600e3, tries: 0, sent: [...sent, now] }); return [200];
}
async function checkCode(email, code) { const e = norm(email); if (!EMAIL.test(e) || !/^\d{6}$/.test(String(code || ''))) return null; const id = meId(e), rec = await read(codePath(id));
  if (!rec || !rec.h || rec.exp < Date.now() || rec.tries >= 5) return null; if (!same(rec.h, mac(`me-code:${id}:${code}`))) { await write(codePath(id), { ...rec, tries: rec.tries + 1 }); return null; }
  await write(codePath(id), { sent: rec.sent || [] }); return id; }
/** Уборка: кабинеты без записи дольше года и отработавшие коды. */
export async function sweepCabinets(now = Date.now()) { let n = 0; for (const [prefix, days] of [['me/', KEEP_DAYS], ['mecode/', 2]]) { let cursor; do { const r = await list({ prefix, limit: 1000, cursor }); cursor = r.hasMore ? r.cursor : undefined; const old = r.blobs.filter(b => +new Date(b.uploadedAt) < now - days * 864e5).map(b => b.url); if (old.length) { await del(old); n += old.length; } } while (cursor); } return n; }

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store'); const a = String(req.query.a || ''), fail = (c, e) => res.status(c).json({ error: e });
  try {
    if (req.method === 'GET' && a === 'open') return res.status(200).json({ open: !closed(req) && !!mailKey() && !!S() });
    if (req.method === 'GET' && a === 'ics') { const q = req.query, T = /^\d{8}T\d{6}$/; if (![q.s, q.e, q.rs, q.re, q.u].every(x => T.test(x || '')) || !/^(SU|MO|TU|WE|TH|FR|SA)(,(SU|MO|TU|WE|TH|FR|SA)){0,6}$/.test(q.d || '')) return fail(400, 'bad');
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8'); res.setHeader('Content-Disposition', 'inline; filename="bodypassport.ics"');
      return res.status(200).end(reminderIcs({ startS: q.s, endS: q.e, retestS: q.rs, retestE: q.re, rule: `FREQ=WEEKLY;BYDAY=${q.d};UNTIL=${q.u}` }, 'https://' + (/^[\w.:-]{3,80}$/.test(req.headers.host || '') ? req.headers.host : 'bodypassport.app') + (lang(q.l) === 'ru' ? '/' : '/' + lang(q.l)), lang(q.l))); }
    // одно напоминание о тесте на вечер (iPhone): время приходит с телефона, остальное собирает сервер
    if (req.method === 'GET' && a === 'later') { const q = req.query, T = /^\d{8}T\d{6}$/; if (![q.s, q.e].every(x => T.test(x || ''))) return fail(400, 'bad');
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8'); res.setHeader('Content-Disposition', 'inline; filename="bodypassport-test.ics"');
      return res.status(200).end(laterIcs(q.s, q.e, lang(q.l))); }
    const origin = req.headers.origin; let oh = null; try { oh = origin ? new URL(origin).host : null; } catch (e) { oh = '?'; } if (origin && oh !== req.headers.host) return fail(403, 'origin');
    let b = req.body; if (typeof b === 'string') { if (b.length > MAX) return fail(413, 'too large'); try { b = JSON.parse(b); } catch (e) { b = null; } }
    if (req.method === 'POST' && (a === 'code' || a === 'login')) { if (closed(req)) return fail(451, 'В вашей стране вход по почте пока не работает'); if (!b) return fail(400, 'bad');
      if (a === 'code') { if (b.consent !== ME_CONSENT) return fail(400, 'Нужно ваше согласие'); const [c, e] = await sendCode(b.email, lang(b.l)); return c === 200 ? res.status(200).json({ ok: true }) : fail(c, e); }
      const id = await checkCode(b.email, b.code); if (!id) return fail(401, 'Код не подошёл. Проверьте цифры или запросите новый'); const cur = await load(id); return res.status(200).json({ token: token(id), rev: cur ? cur.rev : 0, cabinet: cur ? cur.cabinet : null }); }
    const id = tokenId(req.headers['x-me-token']); if (!id) return fail(401, 'login');
    if (req.method === 'GET') { const cur = await load(id); return res.status(200).json({ rev: cur ? cur.rev : 0, cabinet: cur ? cur.cabinet : null }); }
    if (req.method === 'DELETE') { await del(cabPath(id)); await del(codePath(id)); return res.status(200).json({ ok: true }); }
    if (req.method === 'POST' && a === 'save') { if (!b || JSON.stringify(b).length > MAX) return fail(400, 'bad'); let c; try { c = cleanCabinet(b.cabinet); } catch (e) { return fail(400, 'bad'); }
      // на другом телефоне записали раньше: отдаем ту версию, телефон объединит и пришлет снова
      const cur = await load(id); if ((cur ? cur.rev : 0) !== b.rev) return res.status(409).json({ rev: cur ? cur.rev : 0, cabinet: cur ? cur.cabinet : null });
      const rev = Date.now(); await write(cabPath(id), seal({ rev, cabinet: c })); return res.status(200).json({ rev }); }
    return fail(405, 'method');
  } catch (e) { console.error('cabinet', e && e.message); return fail(500, 'Ошибка сервера. Попробуйте позже'); }
}
