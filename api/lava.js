// Оплата PRO через lava.top: уведомления (вебхуки) включают и продлевают PRO сами.
// Кабинет lava.top → API → вебхуки: адрес https://<сайт>/api/lava, аутентификация Basic.
// Логин и пароль те же, что в переменной LAVA_WEBHOOK_BASIC (вида login:password) в настройках Vercel.
// Кого продлевать: по договору (повторные списания приходят с parentContractId первого платежа),
// иначе по почте покупателя: почта входа Google или «почта для оплаты», которую специалист указал в приложении.
// Не нашли человека: платеж лежит в lava/unmatched, администратору приходит сообщение в Telegram.
import crypto from 'node:crypto';
import { put, get } from './_store.js';
import { mark, cleanSrc } from './ev.js';
import { loadUser, saveUser, allUsers, REF_SHARE, REF_MONTHS, PRO_PRICE, grantRefBonus, REF_MAX } from './_session.js';

const PRO_DAYS = 31, YEAR_DAYS = 365, YEAR_MIN = 5000; // годовой: свой продукт (LAVA_YEAR_PRODUCT_ID) или сумма от 5000 ₽
// цена в lava.top в долларах ($9 / $90), рублями платят по курсу: сумму приводим к рублям (курс USD_RUB, по умолчанию 80)
const RATE = { RUB: 1, USD: +process.env.USD_RUB || 80, EUR: +process.env.EUR_RUB || 90 };
const rub = b => +b.amount > 0 ? +b.amount * (RATE[String(b.currency || 'RUB').toUpperCase()] || 1) : 0;
const isYear = b => (process.env.LAVA_YEAR_PRODUCT_ID && b.product && b.product.id === process.env.LAVA_YEAR_PRODUCT_ID) || rub(b) >= YEAR_MIN;
const VISIT = new Set(['ed5a6dc1-b672-4568-945f-043a38a3d152', '494a58ac-f6f4-4809-ae29-e215d697327e']); // товар и предложение «Первый прием» в lava.top
const SUCCESS = /(^|\.)payment\.success$/; // payment.success и subscription.recurring.payment.success
const REVOKE = /refund|chargeback/i;
async function readAll(stream) { const ch = []; for await (const c of stream) ch.push(Buffer.from(c)); return Buffer.concat(ch).toString('utf8'); }
const J = { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true };
async function getJ(p) { try { const r = await get(p, { access: 'private', useCache: false }); return r && r.stream ? JSON.parse(await readAll(r.stream)) : null; } catch (e) { return null; } }
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const safe = s => String(s || '').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 80);

/** Проверка, что уведомление прислал lava.top: Basic login:password или ключ в заголовке X-Api-Key. */
export function authorized(req) {
  const basic = process.env.LAVA_WEBHOOK_BASIC || '', key = process.env.LAVA_WEBHOOK_KEY || '';
  const h = String(req.headers.authorization || '');
  if (basic && /^Basic /i.test(h)) { let dec = ''; try { dec = Buffer.from(h.slice(6).trim(), 'base64').toString('utf8'); } catch (e) {} if (eq(dec, basic)) return true; }
  // ключ вебхука из кабинета lava.top: принимаем из X-Api-Key, Api-Key или Authorization (с Bearer или без)
  if (key) for (const v of [req.headers['x-api-key'], req.headers['api-key'], req.headers['apikey'], h.replace(/^Bearer\s+/i, '')]) if (v && eq(String(v).trim(), key)) return true;
  return false;
}
async function tg(chat, text) {
  const tok = process.env.TELEGRAM_BOT_TOKEN; if (!tok || !chat) return;
  await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(4000),
    body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }) }).catch(() => {});
}
const admins = () => String(process.env.ADMIN_IDS || '').split(',').map(x => x.trim()).filter(x => /^t_\d+$/.test(x)).map(x => x.slice(2));
async function byEmail(email) {
  if (!email) return null;
  const all = await allUsers();
  return all.find(u => u.role === 'specialist' && (String(u.payEmail || '').toLowerCase() === email)) || all.find(u => String(u.email || '').toLowerCase() === email) || null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.LAVA_WEBHOOK_BASIC && !process.env.LAVA_WEBHOOK_KEY) return res.status(503).json({ error: 'not configured' });
  if (!authorized(req)) return res.status(401).json({ error: 'auth' });
  try {
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { return res.status(400).json({ error: 'bad body' }); } }
    if (!b || typeof b !== 'object') return res.status(400).json({ error: 'bad body' });
    const ev = String(b.eventType || ''), cid = safe(b.contractId), parent = safe(b.parentContractId) || cid;
    const email = String((b.buyer && b.buyer.email) || b.email || '').trim().toLowerCase().slice(0, 120);
    // первый прием за $9 (товар автора, не PRO): считаем факт оплаты без почты покупателя, тариф никому не включаем
    const pid = String((b.product && b.product.id) || (b.product && b.product.product_id) || '');
    if (VISIT.has(pid)) { const utm = b.clientUtm || {};
      if (SUCCESS.test(ev) && cid && !(await getJ(`lava/visits/${cid}.json`))) {
        await put(`lava/visits/${cid}.json`, JSON.stringify({ t: Date.now(), ev, amount: b.amount, currency: String(b.currency || '').slice(0, 8) }), J);
        await mark('visit_paid', utm.utm_source ? cleanSrc([utm.utm_source, utm.utm_campaign].filter(Boolean).join('/')) : 'lava', cid.replace(/~/g, '')); }
      return res.status(200).json({ ok: true, visit: true }); }
    const pids = [process.env.LAVA_PRODUCT_ID, process.env.LAVA_YEAR_PRODUCT_ID].filter(Boolean); if (pids.length && b.product && b.product.id && !pids.includes(b.product.id)) return res.status(200).json({ ok: true, skip: 'product' });
    // журнал без платежных данных: что пришло и чем кончилось
    const note = { t: Date.now(), ev, cid, parent, status: String(b.status || '').slice(0, 40), amount: b.amount, currency: String(b.currency || '').slice(0, 8) };
    if (SUCCESS.test(ev)) {
      if (!cid) return res.status(400).json({ error: 'no contract' });
      if (await getJ(`lava/done/${cid}.json`)) return res.status(200).json({ ok: true, dup: true }); // повтор того же уведомления
      const link = parent && await getJ(`lava/contracts/${parent}.json`);
      let u = link && link.uid ? await loadUser(link.uid) : null; if (!u) u = await byEmail(email);
      if (!u) { await put(`lava/unmatched/${cid}.json`, JSON.stringify({ ...note, email }), J);
        for (const a of admins()) await tg(a, `BodyPassport: оплата PRO (${ev}) не привязалась к аккаунту. Почта покупателя: ${email || 'нет'}, договор ${cid}. Включите вручную в «Участники беты».`);
        return res.status(200).json({ ok: true, matched: false }); }
      const days = isYear(b) ? YEAR_DAYS : PRO_DAYS;
      u.plan = 'pro'; u.planUntil = Math.max(Date.now(), u.planUntil || 0) + days * 864e5; u.lavaContract = parent; u.paidVia = 'lava'; u.paidEver = true; u.firstPaidAt = u.firstPaidAt || Date.now();
      await saveUser(u);
      // 20% оплаты приглашенного коллеги на баланс пригласившего, 24 месяца с его первой оплаты; баланс тратится только на свой PRO
      if (u.referredBy && Date.now() - u.firstPaidAt < REF_MONTHS * 30.4 * 864e5) { const ref = await loadUser(u.referredBy).catch(() => null);
        const amt = Math.round((rub(b) || (days === YEAR_DAYS ? 7200 : PRO_PRICE)) * REF_SHARE);
        // 20% идут от первых REF_MAX платящих коллег: 5 × 20% = 100% своего PRO
        const payers = (ref && ref.refPayers) || [], inCap = payers.includes(u.id) || payers.length < REF_MAX;
        if (ref && amt > 0 && inCap) { if (!payers.includes(u.id)) ref.refPayers = [...payers, u.id]; ref.balance = (ref.balance || 0) + amt; ref.balanceLog = [...(ref.balanceLog || []), { t: Date.now(), a: amt, k: 'ref', n: String(u.name || '').split(' ')[0].slice(0, 30) }].slice(-100); await saveUser(ref);
          if (/^t_\d+$/.test(ref.id)) await tg(ref.id.slice(2), `BodyPassport: коллега оплатил PRO, вам на баланс +${amt} ₽. Баланс можно потратить на свой PRO в меню кабинета.`); } }
      // оплатил коллега по приглашению: пригласившему месяц PRO (один раз)
      if (u.referredBy && !u.refRewarded) { await grantRefBonus(u, 'paid').catch(e => console.error('refbonus', e)); await saveUser(u); }
      await put(`lava/contracts/${parent}.json`, JSON.stringify({ uid: u.id, t: Date.now() }), J);
      await put(`lava/done/${cid}.json`, JSON.stringify({ ...note, uid: u.id }), J);
      if (/^t_\d+$/.test(u.id)) await tg(u.id.slice(2), `BodyPassport: PRO ${days === YEAR_DAYS ? 'на год ' : ''}включен до ${new Date(u.planUntil).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric' })}. Спасибо!`);
      return res.status(200).json({ ok: true, uid: u.id, until: u.planUntil });
    }
    if (REVOKE.test(ev)) {
      const link = parent && await getJ(`lava/contracts/${parent}.json`); const u = link && link.uid ? await loadUser(link.uid) : await byEmail(email);
      if (u) { u.planUntil = Math.min(u.planUntil || 0, Date.now()); await saveUser(u); }
      for (const a of admins()) await tg(a, `BodyPassport: возврат или чарджбэк по PRO (${ev}), договор ${cid || parent}. ${u ? 'PRO выключен: ' + u.id : 'Аккаунт не найден.'}`);
      return res.status(200).json({ ok: true, revoked: !!u });
    }
    // отмена подписки и неуспешные списания: PRO сам истечет в конце оплаченного месяца
    await put(`lava/events/${Date.now()}-${cid || 'x'}.json`, JSON.stringify(note), J);
    return res.status(200).json({ ok: true, ignored: ev });
  } catch (e) { console.error('lava', e); return res.status(500).json({ error: 'server' }); }
}
