import { backupSoon, pickRestore } from './backup.js';
import { drawGhost } from './biomechanics-engine.js';
import { cleanCns, cnsScore, cnsScoreCard, cnsDetail } from './cns-report.js';
import { clinicalSection, vectorSection } from './white-label-pdf.js';
import { setSession, MODES, aiRecsOn } from './session-controller.js';
import { releaseFor, massageAllowed } from './biomechanics-engine.js';
// Кабинет специалиста: клиенты, оценки по протоколам, три слоя результата, резервная копия.
// Все данные в IndexedDB на телефоне специалиста; на сервер ничего не уходит.
import { analyze, fmt, recompute } from './analysis.js';
import { track, vasStats } from './track.js';
import { painWord, PAIN_SCALE } from './vas.js';
import { npsCard, bindNps, installCard, bindInstall, installNow, canInstall, feedbackSheet, referralSheet, myRef, bugSheet, DEV, proSurvey, proSurveyDue, installSheet } from './grow.js';
import { meSync, logout, getMe, calibOn, noteTest } from './auth.js';
import { scoreSpot, LABELS, BAND_NAMES, RULE_NAMES, RESEARCH } from './evidence.js';
import { gate, goPro, planLine, plan as tariff, SPECIALTIES, TEMPLATE_ORDER, slots, checkClientSlotAvailable, copyRefText, isPro, isBeta, REF_SLOTS, BAL_PRO, PRO_PRICE, locked, needPro } from './plans.js';
import { C, voice, cam, startMotion, initPose, prefetchPose, drawHeat, RAMP_CSS, device, seal, body3D, ic, toast, preload3D, saveBlob , setBodySex, cameraBlocked, openInBrowserSheet } from './core.js';
import { baBlock, bindBa } from './app.js';
import { exThumbBtn, wireEx3d } from './exmove.js';
import { asClient, cleanResult, verdict, verdictCard, ntitle, SHORT, passportImage, LIMIT_NAMES, stepList, bindStepList, go, spots, title, tech, TONE, TONE_HEX, TONE_TEXT_HEX, toneText, plan, mainOf, TONE_HELP, applyMain, fromMain, muscleInfo, ex, totalMin, workout, onboarding, progressChart, adminScreen, UNITS, sortUnits, rowsOf, secs, mins, SETUP_SEC, runProtocol, funnelScreen, TIP_ACT } from './app.js';

// активные клиенты занимают слоты; пример и закрытые (пришли сверх лимита) не считаются
// ведение = ретест, ссылка на ретест, домашка по ссылке или занятия дома за 30 дней. Первые тесты новых клиентов лимит не трогают
async function trackedIds() { const since = Date.now() - 30 * DAY, [cs, as] = await Promise.all([all('clients'), all('assessments')]), ids = new Set();
  for (const a of as) if (a.prevId && a.date > since) ids.add(a.clientId);
  for (const c of cs) if (!c.demo && ((c.retestSent || 0) > since || (c.progress && c.progress.at > since) || (c.hw && Math.max(c.hw.at || 0, c.hw.upd || 0) > since) || (c.prog && c.prog.at > since))) ids.add(c.id);
  for (const c of cs) if (c.demo) ids.delete(c.id); return ids; }
/** Можно ли вести этого клиента: он уже в ведении или есть свободное место. Нет: шторка «ведение без лимита». */
export async function canTrack(c) { if (isPro()) return true; if (!needPro()) return false; const ids = await trackedIds(); if (ids.has(c.id)) return true; return checkClientSlotAvailable(ids.size); }
const $ = s => document.querySelector(s);
/** Полная версия (тест по видео, тест из дома, сеанс) включается в «Администрировании»; без нее основа кабинета: быстрый тест по 4 фото. */
export const fullMode = () => localStorage.getItem('bp_full') === '1';
const quickJs = () => import('./quick.js');
// имя специалиста для отчетов по умолчанию: из аккаунта (в бете кабинетом пользуются разные специалисты)
const defaultAuthor = () => { const u = meSync(); return u && u.name ? u.name : 'Специалист'; };
const esc = s => String(s ?? '').replace(/[&<>"'`]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' })[c]);
const DAY = 864e5;
const fmtDate = t => new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric' });

// ---------- IndexedDB ----------
// у каждого аккаунта своя база клиентов: имя базы содержит id пользователя
let dbp = null, dbName = '';
const LEGACY = 'bodypassport-pro';
const nameFor = () => { const u = meSync(); return u && u.id ? LEGACY + '-' + u.id : LEGACY; };
function openDb(name) { return new Promise((res, rej) => { const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('clients', { keyPath: 'id' }); const a = d.createObjectStore('assessments', { keyPath: 'id' }); a.createIndex('clientId', 'clientId'); d.createObjectStore('poses', { keyPath: 'assessmentId' }); d.createObjectStore('meta', { keyPath: 'k' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function db() {
  const name = nameFor(); if (dbp && dbName === name) return dbp;
  if (dbp) dbp.then(d => d.close()).catch(() => {});
  dbName = name; return (dbp = openDb(name));
}
// база, созданная до появления аккаунтов: предлагаем перенести ее первому вошедшему специалисту
async function legacyCount() {
  if (nameFor() === LEGACY || localStorage.getItem('bp_legacy_pro')) return 0;
  if (indexedDB.databases) { const l = await indexedDB.databases().catch(() => null); if (l && !l.some(x => x.name === LEGACY)) return 0; }
  const d = await openDb(LEGACY); const n = await new Promise(r => { const q = d.transaction('clients').objectStore('clients').count(); q.onsuccess = () => r(q.result); q.onerror = () => r(0); });
  d.close(); return n;
}
async function claimLegacy(take) {
  localStorage.setItem('bp_legacy_pro', meSync().id);
  if (!take) return;
  const src = await openDb(LEGACY), dst = await db();
  for (const st of ['clients', 'assessments', 'poses', 'meta']) {
    const rows = await new Promise(r => { const q = src.transaction(st).objectStore(st).getAll(); q.onsuccess = () => r(q.result); q.onerror = () => r([]); });
    await new Promise((ok, no) => { const t = dst.transaction(st, 'readwrite'); const o = t.objectStore(st); rows.forEach(x => o.put(x)); t.oncomplete = ok; t.onerror = () => no(t.error); });
  }
  src.close(); indexedDB.deleteDatabase(LEGACY);
}
const plural = n => n % 10 === 1 && n % 100 !== 11 ? 'клиент' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'клиента' : 'клиентов';
const countClients = d => new Promise(r => { try { const q = d.transaction('clients').objectStore('clients').getAll(); q.onsuccess = () => r((q.result || []).filter(c => !c.demo).length); q.onerror = () => r(0); } catch (e) { r(0); } });
// вход через Google и через Telegram — разные аккаунты и разные базы; если текущая пуста, а на телефоне есть другая с клиентами, предлагаем скопировать
async function otherDb() {
  const me = nameFor(); if (me === LEGACY || localStorage.getItem('bp_other_' + me) || !indexedDB.databases) return null;
  const list = (await indexedDB.databases()).map(x => x.name).filter(n => n && n !== me && n.startsWith(LEGACY + '-') && !n.endsWith('-snap'));
  if (!list.length || (await countClients(await db()))) return null;
  for (const name of list) { const d = await openDb(name); const n = await countClients(d); d.close();
    if (n) { const id = name.slice(LEGACY.length + 1); return { name, n, via: id.startsWith('t_') ? 'Telegram' : id.startsWith('g_') ? 'Google' : id.startsWith('e_') ? 'почту' : 'другой аккаунт' }; } }
  return null;
}
async function copyDb(name) {
  const src = await openDb(name), dst = await db();
  for (const st of ['clients', 'assessments', 'poses', 'meta']) {
    const rows = await new Promise(r => { const q = src.transaction(st).objectStore(st).getAll(); q.onsuccess = () => r(q.result); q.onerror = () => r([]); });
    await new Promise((ok, no) => { const t = dst.transaction(st, 'readwrite'); const o = t.objectStore(st); rows.forEach(x => o.put(x)); t.oncomplete = ok; t.onerror = () => no(t.error); });
  }
  src.close();
}
// закреплено ли хранилище (браузер не сотрет при нехватке места) и риск iOS: Safari чистит данные сайта без установки через 7 дней
async function storageCheck() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let persisted = false, quota = null;
  try { if (navigator.storage) { persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false; if (!persisted && navigator.storage.persist) persisted = await navigator.storage.persist();
    if (navigator.storage.estimate) quota = Math.round((await navigator.storage.estimate()).quota / 1048576); } } catch (e) {}
  if (!sessionStorage.getItem('bp_st')) { sessionStorage.setItem('bp_st', '1'); track('storage', { c: (persisted ? 'закреплено' : 'не закреплено') + (ios ? (standalone ? ' iOS-PWA' : ' iOS-Safari') : ''), n: quota || 0 }, false); }
  return { persisted, ios, standalone };
}
const tx = async (store, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const st = t.objectStore(store); const out = fn(st); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); };
const all = store => tx(store, 'readonly', st => st.getAll());
const get = (store, k) => tx(store, 'readonly', st => st.get(k));
const put = (store, v) => tx(store, 'readwrite', st => st.put(v));
const del = (store, k) => tx(store, 'readwrite', st => st.delete(k));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const byClient = async id => (await all('assessments')).filter(a => a.clientId === id).sort((x, y) => x.date - y.date);
const meta = async k => (await get('meta', k))?.v; const setMeta = (k, v) => put('meta', { k, v });

// ---------- шаблоны протоколов ----------
// зона боли в пояснице по шаблону (ТЗ v2.1): LOW, MID, UPPER
const LUMBAR = { low_back: 'LOW' };
// подстройка под специалиста: что он чаще делает, какие тесты и мышцы выбирает. Только на этом телефоне
const USE = 'bp_use';
const useGet = () => { try { return JSON.parse(localStorage.getItem(USE) || '{}'); } catch (e) { return {}; } };
function useHit(kind, id) { const u = useGet(); u[kind] = u[kind] || {}; u[kind][id] = (u[kind][id] || 0) + 1; try { localStorage.setItem(USE, JSON.stringify(u)); } catch (e) {} }
/** Упорядочить по частоте: пока меньше 3 выборов всего, порядок по умолчанию не трогаем, чтобы список не прыгал. */
function byUse(kind, list, idOf = x => x) { const u = useGet()[kind] || {}, total = Object.values(u).reduce((x, y) => x + y, 0); if (total < 3) return list;
  return list.map((x, i) => [x, i]).sort((a, b) => (u[idOf(b[0])] || 0) - (u[idOf(a[0])] || 0) || a[1] - b[1]).map(x => x[0]); }
/** Тест по умолчанию: тот, что специалист выбирает чаще всего. */
const favTpl = () => byUse('tpl', TEMPLATES, t => t[0])[0];
export const TEMPLATES = [
  // основные: те же тесты, что видит клиент (батарея v2: стойка с дыханием, присед, наклон, баланс, повороты, руки вверх, присед боком)
  ['screen', 'Быстрый', ['stand', 'ohs_front', 'fwd', 'slb', 'trot', 'reach', 'side']],
  // полный: добавлены одна нога и присед спиной
  ['full', 'Полный', ['stand', 'ohs_front', 'fwd', 'slb', 'sls', 'trot', 'reach', 'side', 'back']],
  ['posture', 'Осанка до и после сеанса', ['stand', 'profile']],
  // по жалобе: 3–4 теста под зону (z = в раскрывающемся списке)
  ['knee', 'Колено', ['stand', 'ohs_front', 'sls', 'slb'], 'z'],
  ['low_back', 'Поясница', ['stand', 'ohs_front', 'fwd', 'side'], 'z'],
  ['neck', 'Шея и плечи', ['stand', 'reach', 'trot', 'profile'], 'z'],
];
/** Выбор теста: основные кнопками, по жалобе в раскрывающемся списке. pill(t) рисует одну кнопку. */
export const tplPicker = (tpl, pill) => `<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:8px">${TEMPLATES.filter(t => !t[3]).map(pill).join('')}</div>
  <details class="acc" style="margin-top:8px"${TEMPLATES.some(t => t[3] && t[0] === tpl[0]) ? ' open' : ''}><summary style="font-weight:600;font-size:15px">По жалобе</summary><div class="row" style="flex-wrap:wrap;gap:8px;margin-top:6px">${TEMPLATES.filter(t => t[3]).map(pill).join('')}</div></details>`;
// шаблоны в порядке, удобном для специализации: первый открывается по умолчанию
function orderTemplates(sp) { const o = TEMPLATE_ORDER[sp]; if (o) TEMPLATES.sort((a, b) => o.indexOf(a[0]) - o.indexOf(b[0])); }
// профиль специалиста: имя для шапки и отчетов, контакт для записи в отчете клиенту
async function profileForm() {
  const name = (await meta('profile')) || defaultAuthor(), contact = (await meta('contact')) || '', logo = (await meta('logo')) || '', photo = (await meta('photo')) || '', title = (await meta('title')) || '';
  go(`<div class="scr fade"><div class="pad row" style="padding-top:8px"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><b style="font-size:18px">Мой личный бренд</b></div>
   <div class="pad" style="display:flex;flex-direction:column;gap:14px;margin-top:8px">
    <label><b>ФИО или название клиники</b><input id="pn" value="${esc(name)}" placeholder="Анна Смирнова" class="field" style="margin-top:8px"></label>
    <label><b>Специализация</b><input id="pt" value="${esc(title)}" placeholder="Кинезиотерапевт, реабилитолог" class="field" style="margin-top:8px"></label>
    <label><b>Контакты</b><input id="pc" value="${esc(contact)}" placeholder="@telegram, Instagram или телефон" class="field" style="margin-top:8px"></label>
    <div><b>Ваше фото для отчета</b><div class="row" style="gap:12px;margin-top:8px"><div style="width:64px;height:64px;border-radius:50%;background:var(--surface);display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none">${photo ? `<img src="${photo}" alt="" style="width:100%;height:100%;object-fit:cover">` : ic('user-plus', 's')}</div>
      <label class="btn line" style="height:48px;flex:1;cursor:pointer">${photo ? 'Заменить' : 'Загрузить'}<input type="file" id="phf" accept="image/*" style="display:none"></label>${photo ? '<button class="btn ghost" id="phe" style="height:48px;width:auto;padding:0 14px">Настроить</button>' : ''}</div></div>
    <div><b>Логотип для отчета</b>${isPro() ? '' : ' <span class="pill" style="font-size:12px;padding:2px 8px">PRO</span>'}<div class="row" style="gap:12px;margin-top:8px"><div id="lgv" style="width:64px;height:64px;border-radius:14px;background:var(--surface);display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none">${logo ? `<img src="${logo}" alt="" style="max-width:100%;max-height:100%">` : ic('image', 's')}</div>
      ${isPro() ? `<label class="btn line" style="height:48px;flex:1;cursor:pointer">${logo ? 'Заменить' : 'Загрузить'}<input type="file" id="lgf" accept="image/png,image/jpeg,image/webp,image/svg+xml" style="display:none"></label>${logo ? '<button class="btn ghost" id="lgx" style="height:48px;width:auto;padding:0 14px">Убрать</button>' : ''}` : '<a class="btn line gopro" href="/pricing" style="height:48px;flex:1;text-decoration:none">Доступно на PRO</a>'}</div></div>
    <p class="sub" style="font-size:13px">Имя, специализация, контакты и фото появятся в отчете клиенту: в PDF, картинке и веб-ссылке. ${isPro() ? '' : `Логотип в отчете и отчет без плашки BodyPassport доступны на <a href="/pricing" class="gopro">PRO</a>.`}</p>
   </div><div class="pad" style="padding:20px"><button class="btn" id="ps">Сохранить</button></div></div>`);
  $('#back').onclick = () => proHome();
  $('#ps').onclick = async () => { await setMeta('profile', $('#pn').value.trim().slice(0, 80) || defaultAuthor()); await setMeta('contact', $('#pc').value.trim().slice(0, 60)); await setMeta('title', $('#pt').value.trim().slice(0, 60)); proHome(); };
  // логотип ужимается до 256 px и хранится в кабинете как PNG: попадает в копию и в отчеты, на сервер не уходит
  if ($('#lgf')) $('#lgf').onchange = async e => { const f = e.target.files[0]; if (!f) return; if (f.size > 5e6) return toast('Файл больше 5 МБ');
    try { const url = URL.createObjectURL(f), im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const k = Math.min(1, 256 / Math.max(im.width || 256, im.height || 256)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round((im.width || 256) * k)); c.height = Math.max(1, Math.round((im.height || 256) * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      await keep();
      await setMeta('logo', c.toDataURL('image/png')); toast('Логотип сохранен'); profileForm(); } catch (err) { toast('Не удалось прочитать картинку'); } };
  if ($('#lgx')) $('#lgx').onclick = async () => { await setMeta('logo', ''); profileForm(); };
  const keep = async () => { await setMeta('profile', $('#pn').value.trim().slice(0, 80) || defaultAuthor()); await setMeta('contact', $('#pc').value.trim().slice(0, 60)); await setMeta('title', $('#pt').value.trim().slice(0, 60)); };
  $('#phf').onchange = async e => { const f = e.target.files[0]; if (!f) return; if (f.size > 15e6) return toast('Файл больше 15 МБ'); await keep();
    const src = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
    const out = await photoEditor(src); if (out) { await setMeta('photo', out.photo); await setMeta('photoSrc', out.src); await setMeta('photoSet', out.set); toast('Фото сохранено'); } profileForm(); };
  if ($('#phe')) $('#phe').onclick = async () => { await keep(); const src = (await meta('photoSrc')) || photo; const out = await photoEditor(src, await meta('photoSet'));
    if (out) { await setMeta('photo', out.photo); await setMeta('photoSet', out.set); toast('Фото сохранено'); } profileForm(); };
}
/** Настройка фото в кружке: масштаб, сдвиг пальцем или мышью, яркость. Возвращает { photo: JPEG 360×360, src, set } или null. */
async function photoEditor(src, set0) {
  // исходник ужимаем до 1200 px: в кабинете хранится он (для повторной настройки) и готовый кружок
  const im0 = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }).catch(() => null); if (!im0) { toast('Не удалось открыть фото'); return null; }
  const k0 = Math.min(1, 1200 / Math.max(im0.width, im0.height)), sc = document.createElement('canvas'); sc.width = Math.round(im0.width * k0); sc.height = Math.round(im0.height * k0);
  sc.getContext('2d').drawImage(im0, 0, 0, sc.width, sc.height); const small = sc.toDataURL('image/jpeg', .9);
  const st = { zoom: 1, dx: 0, dy: 0, bright: 1, ...(set0 || {}) };
  return new Promise(res => { const d = document.createElement('div'); d.className = 'sheet';
    d.innerHTML = `<div><h2 style="font-size:20px">Фото для отчета</h2><p class="sub" style="font-size:13px;margin-top:4px">Двигайте фото пальцем, лицо по центру круга.</p>
      <div style="display:flex;justify-content:center;margin-top:12px"><canvas id="pe" width="560" height="560" style="width:260px;height:260px;border-radius:24px;background:var(--surface);touch-action:none;cursor:grab"></canvas></div>
      <label class="row" style="gap:10px;margin-top:14px;font-size:14px"><span style="width:80px">Масштаб</span><input type="range" id="pz" min="1" max="4" step=".01" value="${st.zoom}" style="flex:1;accent-color:var(--ink)"></label>
      <label class="row" style="gap:10px;margin-top:8px;font-size:14px"><span style="width:80px">Яркость</span><input type="range" id="pb" min=".7" max="1.4" step=".01" value="${st.bright}" style="flex:1;accent-color:var(--ink)"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px"><button class="btn line" id="prs">Сбросить</button><button class="btn" id="pok">Готово</button></div>
      <button class="btn ghost" id="pcx" style="margin-top:8px">Отмена</button></div>`;
    document.body.appendChild(d); const cv = d.querySelector('#pe'), g = cv.getContext('2d'); const img = new Image();
    // фото вписано в круг по короткой стороне, zoom от этого; dx, dy в долях диаметра и не дают открыть пустой край
    const fit = S => { const base = S / Math.min(img.width, img.height), w = img.width * base * st.zoom, h = img.height * base * st.zoom, lim = (v, a) => Math.max(-a, Math.min(a, v));
      st.dx = lim(st.dx, (w - S) / 2 / S); st.dy = lim(st.dy, (h - S) / 2 / S); return { w, h, x: (S - w) / 2 + st.dx * S, y: (S - h) / 2 + st.dy * S }; };
    // в редакторе круг диаметром 500 с полями 30 px: снаружи видно, что обрежется
    const draw = () => { const f = fit(500); g.clearRect(0, 0, 560, 560); g.save(); g.filter = `brightness(${st.bright})`; g.drawImage(img, 30 + f.x, 30 + f.y, f.w, f.h); g.restore();
      g.save(); g.fillStyle = 'rgba(244,243,239,.8)'; g.beginPath(); g.rect(0, 0, 560, 560); g.arc(280, 280, 250, 0, Math.PI * 2, true); g.fill('evenodd');
      g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(280, 280, 250, 0, Math.PI * 2); g.stroke(); g.restore(); };
    img.onload = draw; img.src = small;
    let drag = null; cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; };
    cv.onpointermove = e => { if (!drag) return; const k = 1 / (cv.clientWidth * 500 / 560); st.dx += (e.clientX - drag.x) * k; st.dy += (e.clientY - drag.y) * k; drag = { x: e.clientX, y: e.clientY }; draw(); };
    cv.onpointerup = cv.onpointercancel = () => { drag = null; cv.style.cursor = 'grab'; };
    cv.onwheel = e => { e.preventDefault(); st.zoom = Math.max(1, Math.min(4, st.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06))); d.querySelector('#pz').value = st.zoom; draw(); };
    d.querySelector('#pz').oninput = e => { st.zoom = +e.target.value; draw(); }; d.querySelector('#pb').oninput = e => { st.bright = +e.target.value; draw(); };
    d.querySelector('#prs').onclick = () => { Object.assign(st, { zoom: 1, dx: 0, dy: 0, bright: 1 }); d.querySelector('#pz').value = 1; d.querySelector('#pb').value = 1; draw(); };
    const done = v => { d.remove(); res(v); }; d.addEventListener('bp-close', () => res(null)); d.querySelector('#pcx').onclick = () => done(null);
    d.querySelector('#pok').onclick = () => { const c = document.createElement('canvas'); c.width = 360; c.height = 360; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 360, 360);
      const f = fit(360); x.filter = `brightness(${st.bright})`; x.drawImage(img, f.x, f.y, f.w, f.h);
      done({ photo: c.toDataURL('image/jpeg', .88), src: small, set: { zoom: st.zoom, dx: st.dx, dy: st.dy, bright: st.bright } }); }; });
}
// пример клиента: специалист видит результат до первой своей съемки
async function openDemo() {
  // основа кабинета с 23.10 — быстрый тест: пример тоже быстрый тест (2 замера одного клиента, фото и точки заранее), тест по видео только в «Полной версии»
  if (!fullMode()) { try { const r = await fetch('data/demo-quick.json').then(x => x.json()), now = Date.now();
    for (const id of ['demo-1', 'demo-2', 'demo-q1', 'demo-q2']) { await del('assessments', id).catch(() => {}); await del('poses', id).catch(() => {}); }
    await put('clients', { ...r.client, id: 'demo', demo: true, created: now - r.tests[0].daysAgo * DAY });
    for (const [i, t] of r.tests.entries()) { const id = 'demo-q' + (i + 1), date = now - t.daysAgo * DAY;
      await put('assessments', { ...t.a, id, clientId: 'demo', date, prevId: i ? 'demo-q' + i : null });
      await put('poses', { assessmentId: id, poses: [], photos: t.photos }); }
    return clientCard('demo'); } catch (e) { toast('Пример не открылся: ' + e.message); return; } }
  const now = Date.now(), d0 = now - 34 * DAY, d1 = now - 2 * DAY;
  const base = { protocol: ['stand', 'ohs_front', 'sls', 'side'], full: true, quality: {}, limits: {}, setup: {}, template: 'knee', templateName: 'Колено', pain: { knee: 4 }, plan: null, note: '', draft: false };
  const m0 = { snapshot: { shoulderTilt: 5.2, pelvicTilt: -4.6, headTilt: 1, trunkLateral: 1.5 }, side: { headForwardDeg: 21, kneeHyperDeg: 2, shoulderShift: .01, hipShift: 0 },
    moves: { ohs_front: { quality: 'GOOD', f: { ohs_valgus_r: 14, ohs_valgus_l: 5 } }, sls_r: { quality: 'GOOD', f: { sls_drop_r: 6, sls_valgus_r: 13, sls_trunk_r: 3 } }, sls_l: { quality: 'GOOD', f: { sls_drop_l: 1, sls_valgus_l: 4, sls_trunk_l: 1 } } } };
  const m1 = { snapshot: { shoulderTilt: 3.1, pelvicTilt: -2.2, headTilt: .8, trunkLateral: 1 }, side: { headForwardDeg: 11, kneeHyperDeg: 2, shoulderShift: .01, hipShift: 0 },
    moves: { ohs_front: { quality: 'GOOD', f: { ohs_valgus_r: 11, ohs_valgus_l: 5 } }, sls_r: { quality: 'GOOD', f: { sls_drop_r: 3, sls_valgus_r: 4, sls_trunk_r: 2 } }, sls_l: { quality: 'GOOD', f: { sls_drop_l: 1, sls_valgus_l: 4, sls_trunk_l: 1 } } } };
  await put('clients', { id: 'demo', demo: true, created: d0, name: 'Пример: Олег, боль в колене', first: 'Олег', last: '', dob: '1985-03-12', sex: 'M', height: '180', leg: 'R', hand: 'R', activity: 'офис, бег 2 раза в неделю', complaints: 'Ноет правое колено после бега', notes: 'Демо-клиент: удалите, когда будет не нужен' });
  await put('assessments', { id: 'demo-1', clientId: 'demo', date: d0, ...base, ...m0, hyp: {}, check: {}, expect: 'Справа слабая средняя ягодичная, колено уходит внутрь', expectMatch: 'yes', nextDate: d0 + 30 * DAY, prevId: null });
  await put('assessments', { id: 'demo-2', clientId: 'demo', date: d1, ...base, ...m1, pain: { knee: 1 }, hyp: {}, check: {}, nextDate: d1 + 30 * DAY, prevId: 'demo-1' });
  await put('poses', { assessmentId: 'demo-1', poses: [] }); await put('poses', { assessmentId: 'demo-2', poses: [] });
  clientCard('demo');
}
async function specialtyScreen(after) {
  go(`<div class="scr fade"><div class="pad" style="padding-top:8px"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button></div><div class="pad" style="padding-top:8px"><div class="eyebrow">Кабинет специалиста</div><h1 style="margin-top:8px">Кто вы?</h1>
    <p class="sub" style="margin-top:6px">Под специализацию подстроим протоколы теста. Поменять можно в меню кабинета.</p></div>
   <div class="pad" style="display:flex;flex-direction:column;gap:10px;margin-top:16px;padding-bottom:30px">${SPECIALTIES.map(([k, t, d]) => `<button class="list-item" data-sp="${k}" style="background:var(--surface);text-align:left;font:inherit;color:inherit"><div style="flex:1"><b style="font-size:15px">${t}</b><div class="sub" style="font-size:13px;margin-top:2px">${d}</div></div><span class="chev">›</span></button>`).join('')}</div></div>`);
  document.querySelectorAll('[data-sp]').forEach(b => b.onclick = async () => { const sp = b.dataset.sp; await setMeta('specialty', sp); localStorage.setItem('bp_sp', sp); orderTemplates(sp);
    fetch('/api/auth?a=profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ specialty: sp }) }).catch(() => {});
    (after || proHome)(); });
  // назад: из меню кабинета возвращаемся в кабинет, при первом входе на знакомство
  $('#back').onclick = () => { if (after) return after(); localStorage.removeItem('bp_mode'); onboarding(); };
}
const QNAMES = { stand: 'Стойка', ohs_front: 'Присед лицом', sls_r: 'Правая нога', sls_l: 'Левая нога', thold: 'Руки в стороны', t_hold: 'Руки в стороны', bends: 'Наклоны', calf_r: 'Носок, правая', calf_l: 'Носок, левая', side_stand: 'Стойка боком', ohs_side: 'Присед боком', ohs_back: 'Присед спиной' };
const UNIT_NAMES = { profile: 'Стойка боком', stand: 'Стойка', ohs_front: 'Присед лицом', sls: 'На одной ноге', thold: 'Руки в стороны', bends: 'Наклоны', calf: 'На носок', side: 'Боком', back: 'Спиной' };
const PAIN = [['neck', 'Шея'], ['shoulder', 'Плечо'], ['upper_back', 'Грудной отдел'], ['low_back', 'Поясница'], ['hip', 'Таз, бедро'], ['knee', 'Колено'], ['foot', 'Стопа']];
let HYP3D = false, HYPOPEN = false, RES_A = null; const REVEALED = new Set(); // «Итог» оценки анимируется при первом открытии
const seen2 = (an, s) => [...new Set(an.findings.filter(f => f.muscles.some(m => m.id === s.id && (m.side === s.side || m.side === 'BOTH'))).map(f => f.observed))]; // специалист смотрит гипотезу в 3D: режим сохраняется при правках
const STATES = [['OK', 'Норма', 0], ['HYPER', 'Перерастяжение', .8], ['SHORT', 'Зажата', .7], ['WEAK', 'Слабость', -.8]];

// ---------- голосовая заметка (распознавание речи браузера) ----------
function dictate(textarea, btn) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) { btn.textContent = 'Голосовой ввод не поддерживается'; return; }
  const r = new R(); r.lang = 'ru-RU'; r.interimResults = false; r.continuous = false;
  btn.textContent = 'Говори…'; r.onresult = e => { textarea.value = (textarea.value ? textarea.value + ' ' : '') + e.results[0][0].transcript; };
  r.onend = () => btn.textContent = 'Надиктовать'; r.onerror = () => btn.textContent = 'Надиктовать'; r.start();
}

// ---------- рабочий стол ----------
// счетчик слотов в шапке кабинета: занято из доступных и кнопка «+3 слота» (готовый текст с реферальной ссылкой)
function slotWidget(s, left = Infinity) {
  if (isBeta()) return '';
  const u = meSync(), buy = t => `<button class="btn gopro" id="slget" style="height:48px;margin-top:10px">${ic('star', 's')}${t}</button>`;
  const bar = (n, max, red) => `<div style="height:6px;border-radius:3px;background:var(--surface);margin-top:8px;overflow:hidden"><div style="height:100%;width:${Math.min(100, Math.round(n / Math.max(1, max) * 100))}%;background:${red ? 'var(--over)' : 'var(--ink)'}"></div></div>`;
  const until = t => new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'long' });
  if (locked()) return `<div class="pad" style="margin-top:var(--s3)"><div class="card" id="slots" style="padding:12px 14px;border:1px solid var(--over)">
    <div style="font-size:15px"><b>Пробный период закончился</b></div><div class="sub" style="font-size:13px;margin-top:4px">Новые клиенты и тесты только в PRO. Сохраненное открывается как раньше.</div>${buy(`Купить PRO · ${PRO_PRICE}`)}<button class="btn line goref" id="slref" style="height:44px;margin-top:8px">Пригласить коллегу: месяц PRO</button></div></div>`;
  if (u && u.trial && !u.trialClients) { const dl = Math.max(1, Math.ceil((u.trialUntil - Date.now()) / DAY));
    return `<div class="pad" style="margin-top:var(--s3)"><div class="card" id="slots" style="padding:12px 14px;background:var(--ok-s)">
    <div class="row" style="font-size:14px;gap:8px"><span style="flex:1"><b>Пробный PRO</b> · осталось <b>${dl} ${dl === 1 ? 'день' : dl < 5 ? 'дня' : 'дней'}</b></span><span class="sub" style="font-size:12px">до ${until(u.trialUntil)}</span></div>
    ${bar(7 - Math.min(7, dl), 7, dl <= 2)}<div class="sub" style="font-size:12px;margin-top:8px">Потом новые клиенты и тесты только в PRO</div>${buy(`Оставить PRO · ${PRO_PRICE}`)}</div></div>`; }
  if (u && u.trial) { const n = u.trialClients ? Math.max(0, u.trialClients - left) : 0;
    return `<div class="pad" style="margin-top:var(--s3)"><div class="card" id="slots" style="padding:12px 14px;background:var(--ok-s)">
    <div class="row" style="font-size:14px;gap:8px"><span style="flex:1"><b>Пробный PRO</b> · ${u.trialClients ? `клиентов <b>${n} из ${u.trialClients}</b>` : `до ${until(u.trialUntil)}`}</span><span class="sub" style="font-size:12px">до ${until(u.trialUntil)}</span></div>
    ${u.trialClients ? bar(n, u.trialClients, n >= u.trialClients) : ''}${buy(`Оставить PRO · ${PRO_PRICE}`)}</div></div>`; }
  if (s.pro) return `<div class="pad" style="margin-top:var(--s3)"><div class="card row" id="slots" style="padding:10px 14px;font-size:14px"><span style="flex:1"><b>PRO</b> · ведение без лимита</span></div></div>`;
  const full = s.used >= s.max;
  return `<div class="pad" style="margin-top:var(--s3)"><div class="card" id="slots" style="padding:12px 14px">
    <div class="row" style="font-size:14px;gap:8px"><span style="flex:1"><b>Free</b> · ведете <b>${s.used} из ${s.max}</b></span><span class="sub" style="font-size:12px">ретест и домашка</span></div>
    ${bar(s.used, s.max, full)}${full ? '<div style="font-size:13px;margin-top:8px">Лимит ведения. Первые тесты новых клиентов без лимита.</div>' : ''}
    ${buy(`PRO без лимита · ${PRO_PRICE}`)}</div></div>`;
}
export async function proHome(query = '', pulled = null) { setSession(MODES.SPEC); syncAutoCalib().catch(() => {}); managerPush().catch(() => {}); managerInbox().catch(() => {}); if (device.webgl2) preload3D(); // схемы в карточках и отчетах рисуются по 3D-модели
  track('pro_open');
  localStorage.setItem('bp_mode', 'pro');
  const lc = await legacyCount().catch(() => 0);
  if (lc) { go(`<div class="scr pad fade" style="justify-content:center;gap:14px"><div class="eyebrow">Кабинет ${esc(meSync().name)}</div>
      <h1>На этом телефоне есть база без аккаунта</h1><p class="sub">${lc} ${lc % 10 === 1 && lc % 100 !== 11 ? 'клиент' : [2, 3, 4].includes(lc % 10) && ![12, 13, 14].includes(lc % 100) ? 'клиента' : 'клиентов'}, созданных до входа. Перенести их в ваш кабинет? Другие аккаунты их больше не увидят.</p>
      <button class="btn" id="lgy">Перенести ко мне</button><button class="btn ghost" id="lgn">Это не мои, начать с чистого</button></div>`);
    $('#lgy').onclick = async () => { $('#lgy').textContent = 'Переношу…'; await claimLegacy(true); proHome(); };
    $('#lgn').onclick = async () => { await claimLegacy(false); proHome(); }; return; }
  const other = await otherDb().catch(() => null);
  if (other) { track('db_other', { n: other.n }, false);
    go(`<div class="scr pad fade" style="justify-content:center;gap:14px"><div class="eyebrow">Кабинет ${esc(meSync().name)}</div>
      <h1>На этом телефоне есть кабинет другого входа</h1><p class="sub">${other.n} ${plural(other.n)}. Похоже, раньше вы входили через ${other.via}. Скопировать их в этот кабинет? Исходный кабинет останется как есть.</p>
      <button class="btn" id="oy">Скопировать ко мне</button><button class="btn ghost" id="on">Это не мой кабинет</button></div>`);
    $('#oy').onclick = async () => { $('#oy').textContent = 'Копирую…'; await copyDb(other.name); localStorage.setItem('bp_other_' + dbName, 'done'); toast('Скопировано клиентов: ' + other.n); proHome(); };
    $('#on').onclick = () => { localStorage.setItem('bp_other_' + dbName, 'no'); proHome(); }; return; }
  const sp = await meta('specialty'); if (!sp) return specialtyScreen(); localStorage.setItem('bp_sp', sp); orderTemplates(sp); getMe();
  { const u = meSync(); if (u && !isBeta() && u.trialUntil > 1 && !u.trial && !u.trialEndSeen && !u.paidEver && tariff().plan === 'start') return trialEndScreen(); }
  // новые результаты пришли, пока специалист уже ушел в карточку: не выдергиваем его на главный экран
  // после обновления формул быстрые тесты пересчитываются по сохраненным точкам (фигура, зоны, отчет)
  if (pulled === null) quickJs().then(m => m.refreshAll()).catch(() => {});
  if (pulled === null) pullResults().then(n => { if (n.length && document.getElementById('join') && document.getElementById('menu')) proHome(query, n); });
  prefetchPose(); const pst = await storageCheck(); syncReminders().catch(() => {});
  const [clients, asses] = await Promise.all([all('clients'), all('assessments')]);
  // кабинет внезапно пуст, хотя на этом телефоне в нем были клиенты: главный сигнал потери базы (iOS чистит данные сайтов)
  const realN = clients.filter(c => !c.demo).length, ck = 'bp_cnt_' + dbName, was = +(localStorage.getItem(ck) || 0);
  const lost = !realN && was > 0; if (lost && !sessionStorage.getItem(ck)) { sessionStorage.setItem(ck, '1'); track('db_empty', { n: was }, false); }
  if (realN) localStorage.setItem(ck, String(realN));
  const byId = Object.fromEntries(clients.map(c => [c.id, c]));
  const last = id => asses.filter(a => a.clientId === id).sort((x, y) => y.date - x.date)[0];
  // главный экран «Сегодня»: что посмотреть, кому ретест, последние клиенты
  const review = asses.filter(a => a.draft && byId[a.clientId] && !byId[a.clientId].demo).sort((x, y) => y.date - x.date).slice(0, 5);
  const soon = clients.map(c => ({ c, a: last(c.id) })).filter(x => x.a && x.a.nextDate && x.a.nextDate - Date.now() <= 7 * DAY).sort((x, y) => x.a.nextDate - y.a.nextDate);
  const consults = clients.filter(c => !c.demo).flatMap(c => (c.visits || []).filter(v => !v.done && v.t > Date.now() - 3600e3 && v.t - Date.now() <= 7 * DAY).map(v => ({ c, v }))).sort((x, y) => x.v.t - y.v.t);
  const q = query.trim().toLowerCase(); const sorted = clients.filter(c => !q || c.name.toLowerCase().includes(q)).sort((x, y) => (last(y.id)?.date || y.created) - (last(x.id)?.date || x.created));
  const list = q ? sorted : sorted.slice(0, 6);
  const lastBackup = await meta('lastBackup'); const needBackup = realN && (!lastBackup || Date.now() - lastBackup > 7 * DAY);
  const iosRisk = realN && pst.ios && !pst.standalone && !pst.persisted;
  const name = (await meta('profile')) || defaultAuthor(), myPhoto = await meta('photo');
  const own = asses.filter(a => byId[a.clientId] && !byId[a.clientId].demo), real = clients.filter(c => !c.demo);
  const spName = (SPECIALTIES.find(x => x[0] === sp) || ['', ''])[1].split(',')[0];
  const row = (c, sub) => `<div class="list-item" data-id="${c.id}" style="border-radius:0;padding:var(--s3) 0;background:transparent"><span class="avatar">${esc(c.name.slice(0, 1).toUpperCase())}</span><div style="flex:1;min-width:0"><b>${esc(c.name)}</b><div style="font-size:13px;color:var(--sub)">${sub}</div></div><span class="chev">${ic('chevron-right', 's')}</span></div>`;
  const h3 = (t, n) => `<h3 class="pad" style="margin:var(--s5) 0 var(--s2)">${t}${n ? ` <span style="color:var(--sub);font-weight:500">${n}</span>` : ''}</h3>`;
  const today = new Date().toLocaleDateString('ru', { weekday: 'long', day: 'numeric', month: 'long' });
  go(`<div class="scr fade"><div style="padding-top:16px">
    <div class="pad row" style="align-items:flex-start">${myPhoto ? `<img src="${myPhoto}" alt="" width="44" height="44" style="border-radius:50%;object-fit:cover;flex:none;margin:2px 12px 0 0" id="mph">` : ''}<div style="flex:1;min-width:0"><div style="font-size:13px;color:var(--sub)">${esc(name)}${spName ? ' · ' + esc(spName.toLowerCase()) : ''}</div><h1>${String(name).trim() && name !== 'Специалист' ? 'Здравствуйте, ' + esc(String(name).split(' ')[0]) : 'Здравствуйте!'}</h1><div style="font-size:14px;color:var(--sub);margin-top:2px">${today[0].toUpperCase() + today.slice(1)}</div></div></div>
    ${real.length ? `<div class="pad kpi" style="margin-top:var(--s4)"><div><b>${real.filter(c => { const a = last(c.id); return a && Date.now() - a.date < 60 * DAY; }).length}</b><span>активных</span></div><div><b>${review.length + consults.filter(x => new Date(x.v.t).toDateString() === new Date().toDateString()).length}</b><span>на сегодня</span></div><div><b>${real.length}</b><span>всего</span></div></div>` : ''}
    ${slotWidget(slots((await trackedIds()).size), await trialClientsLeft())}
    <div class="pad" style="margin-top:var(--s4)"><button class="btn" id="qquick" style="height:72px;font-size:19px;gap:12px;justify-content:flex-start;padding:0 20px">${ic('camera')}<span style="text-align:left;line-height:1.2">Быстрый тест<br><small style="font-size:13px;font-weight:500;opacity:.75">4 фото клиента, точки и отчет</small></span></button>
      <button class="btn line" id="qself" style="height:64px;font-size:17px;gap:12px;justify-content:flex-start;padding:0 20px;margin-top:10px">${ic('mail')}<span style="text-align:left;line-height:1.2">Онлайн-тест клиенту<br><small style="font-size:13px;font-weight:500;opacity:.75">Ссылка: клиент сам снимет 4 фото</small></span></button></div>
    ${fullMode() ? `<div class="pad" style="margin-top:var(--s3)"><details class="acc" id="qmore"${localStorage.getItem('bp_more_open') === '1' ? ' open' : ''}><summary style="font-weight:600;font-size:15px">Полная версия: тест по видео, тест из дома</summary><div style="margin-top:10px;display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <button class="card" id="qa1" style="border:0;text-align:left;font:inherit;color:inherit;cursor:pointer;padding:14px;display:flex;flex-direction:column;gap:6px">${ic('play')}<b style="font-size:16px;line-height:1.2">Тест по видео</b><span style="font-size:12px;color:var(--sub)">клиент рядом, движения на камеру</span></button>
      <button class="card" id="qa2" style="border:0;text-align:left;font:inherit;color:inherit;cursor:pointer;padding:14px;display:flex;flex-direction:column;gap:6px">${ic('mail')}<b style="font-size:16px;line-height:1.2">Тест из дома</b><span style="font-size:12px;color:var(--sub)">ссылка клиенту, результат придет сюда</span></button>${(meSync() || {}).admin && localStorage.getItem('bp_session_mode') === '1' ? `<button class="card row" id="qses" style="grid-column:1/-1;border:0;text-align:left;font:inherit;color:inherit;cursor:pointer;padding:14px;gap:10px">${ic('rotate-ccw')}<div style="flex:1"><b style="font-size:16px">Сеанс</b><div style="font-size:12px;color:var(--sub)">тест, правка руками, повтор</div></div></button>` : ''}</div></details></div>` : ''}
    ${real.length && !review.length && !soon.length && !consults.length ? `<div class="pad" style="margin-top:var(--s3)"><div class="card row" style="gap:10px;font-size:14px;padding:12px 14px">${ic('check', 's')}<span style="flex:1">Новых результатов, ретестов и консультаций на неделе нет</span></div></div>` : ''}
    <div class="pad tools" id="toolsH" hidden><button class="tool" id="join">${ic('mail')}Тест по ссылке</button><button class="tool" id="rtq">${ic('rotate-ccw')}Ретест</button><button class="tool" id="repq">${ic('file-text')}Отчет</button><button class="tool" id="cmpq">${ic('arrow-right-left')}Было→стало</button></div>
    ${review.length ? h3('Новые результаты: разобрать', review.length) + `<div class="pad"><div class="group">${review.map(a => `<div class="list-item" data-a="${a.id}" style="border-radius:0;padding:var(--s3) 0;background:transparent"><span class="dot"></span><div style="flex:1;min-width:0"><b>${esc(byId[a.clientId].name)}</b><div style="font-size:13px;color:var(--sub)">${a.source === 'home' ? 'прошёл тест по ссылке' : 'гипотеза не подтверждена'} · ${esc(a.templateName || 'оценка')} · ${fmtDate(a.date)}</div></div><span class="chev">${ic('chevron-right', 's')}</span></div>`).join('')}</div></div>` : ''}
    ${soon.length ? h3('Повторный тест скоро', soon.length) + `<div class="pad"><div class="group">${soon.map(({ c, a }) => { const d = Math.ceil((a.nextDate - Date.now()) / DAY);
      return `<div class="row" style="min-height:64px"><span class="step-n" style="width:56px;color:${d < 0 ? 'var(--over-t)' : 'var(--sub)'}">${d < 0 ? '−' + (-d) + ' дн.' : d === 0 ? 'сегодня' : '+' + d + ' дн.'}</span><div style="flex:1;min-width:0;cursor:pointer" data-id="${c.id}"><b>${esc(c.name)}</b><div style="font-size:13px;color:var(--sub)">${fmtDate(a.nextDate)}</div></div><button class="pill" data-msg="${c.id}">${c.retestSent && c.retestSent > a.nextDate - 45 * DAY ? 'Еще раз' : 'Ссылка'}</button></div>`; }).join('')}</div></div>` : ''}
    ${consults.length ? h3('Консультации на неделе', consults.length) + `<div class="pad"><div class="group">${consults.map(({ c, v }) => `<div class="row" style="min-height:60px;cursor:pointer" data-id="${c.id}"><span class="step-n" style="width:72px;color:var(--sub)">${new Date(v.t).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}${new Date(v.t).getHours() ? '<br>' + new Date(v.t).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }) : ''}</span><b style="flex:1">${esc(c.name)}</b><span class="chev">${ic('chevron-right', 's')}</span></div>`).join('')}</div></div>` : ''}
    ${h3(q ? 'Поиск' : 'Последние клиенты', clients.length > list.length && !q ? 'из ' + clients.length : '')}
    ${clients.length > 6 || q ? `<div class="pad" style="margin-bottom:var(--s2)"><input id="q" class="field" style="height:48px" value="${esc(query)}" placeholder="Найти клиента"></div>` : ''}
    <div class="pad">${list.length ? `<div class="group">${list.map(c => { const a = last(c.id); return row(c, a ? fmtDate(a.date) + ' · ' + esc(a.templateName || 'оценка') : 'оценок пока нет'); }).join('')}</div>`
      : q ? '<p class="sub">Никого не нашлось.</p>' : !fullMode() ? `<div class="card empty">${ic('camera')}<b>Клиентов пока нет</b><span class="sub" style="font-size:14px">Сделайте быстрый тест: 4 фото, точки и отчет клиенту за 5 минут.</span></div>` : `<div class="card empty">${ic('file-text')}<b>Посмотрите, что получите</b><span class="sub" style="font-size:14px">Готовая оценка клиента с болью в колене: замер, гипотеза, решение и отчет.</span><button class="btn line" id="demo" style="margin-top:4px">Открыть пример</button></div>`}</div>
    ${clients.filter(c => !c.demo).length && !q ? `<div class="pad" style="margin-top:var(--s2)"><button class="btn line" id="allc" style="height:48px">${ic('search', 's')}Все клиенты · ${clients.filter(c => !c.demo).length}</button></div>` : ''}
    ${lost ? `<div class="pad" style="margin-top:var(--s3)"><div class="card" style="border:1px solid var(--over-t);font-size:14px;line-height:1.45"><b>Кабинет пуст, хотя здесь было ${was} ${plural(was)}</b><div style="margin-top:6px">Телефон мог очистить данные сайта. Восстановите кабинет из копии через меню «Восстановить из копии». Если копии нет, напишите нам через «Отзыв».</div></div></div>` : ''}
    ${iosRisk ? `<div class="pad" style="margin-top:var(--s3)"><div class="card" style="font-size:14px;line-height:1.45"><b>Защитите базу клиентов</b><div style="margin-top:6px">Safari на iPhone может стереть кабинет, если не открывать его неделю. Установите приложение на экран «Домой»: «Поделиться» → «На экран Домой», и раз в неделю сохраняйте копию.</div><button class="btn line" id="bk2" style="height:44px;margin-top:10px">Сохранить копию сейчас</button></div></div>` : ''}
    ${needBackup ? `<div class="pad" style="margin-top:var(--s3)"><button class="link" id="bk" style="width:100%;color:var(--sub);font-weight:500;font-size:13px">Клиенты хранятся только на этом телефоне · <u>сохранить копию с паролем</u></button></div>` : ''}
    ${localStorage.getItem('bp_first_report') ? installCard() : ''}
  </div><div class="dock">${proNav('home')}</div></div>`);
  if (pulled && pulled.length) toast('Пришли результаты по ссылке: ' + pulled.join(', '));
  if ($('#demo')) $('#demo').onclick = openDemo;
  if ($('#qmore')) { $('#qmore').ontoggle = e => localStorage.setItem('bp_more_open', e.target.open ? '1' : '0'); $('#qa1').onclick = () => { useHit('act', 'qs'); quickStart(); }; $('#qa2').onclick = () => { useHit('act', 'join'); sendJoin(); }; }
  $('#qself').onclick = () => { useHit('act', 'self'); selfPick(); };
  $('#qquick').onclick = () => { useHit('act', 'quick'); import('./quick.js').then(m => m.quickTest()).catch(e => toast('Не открылось: ' + e.message)); };
  if ($('#qses')) $('#qses').onclick = () => import('./session.js').then(m => m.sessionStart(() => proHome())).catch(e => toast('Не открылось: ' + e.message));
  bindInstall(); if ($('#mph')) $('#mph').onclick = profileForm; 
  // одна кнопка «+»: все действия в одном списке, главный экран без лишних кнопок
  $('#new').onclick = () => { const d = document.createElement('div'); d.className = 'sheet';
    const it = (id, icon, t, sub) => `<button class="row-link" data-act="${id}">${ic(icon, 's')}<span style="flex:1;text-align:left"><b style="font-weight:600">${t}</b><br><small class="sub" style="font-size:13px">${sub}</small></span>${ic('chevron-right', 's chev')}</button>`;
    const acts = !fullMode() ? [['quick', 'camera', 'Быстрый тест', '4 фото клиента, точки и отчет'], ['self', 'mail', 'Онлайн-тест клиенту', 'Ссылка: клиент сам снимет 4 фото'], ['rtq', 'rotate-ccw', 'Повторный тест', 'Быстрый тест того же клиента'], ['repq', 'file-text', 'Отчет клиенту', 'PDF, картинка или ссылка с домашкой'], ['cmpq', 'arrow-right-left', 'Было → стало', 'Сравнить два теста']] : [['quick', 'camera', 'Быстрый тест', '4 фото клиента, точки и отчет'], ['self', 'mail', 'Онлайн-тест клиенту', 'Ссылка: клиент сам снимет 4 фото'], ['qs', 'play', ({ trainer: 'Скрининг клиента', manual: 'До сеанса', sport: 'Спортивный тест' })[sp] || 'Новая оценка', 'Клиент рядом, тест на этом телефоне'],
      ['join', 'mail', 'Тест по ссылке', 'Клиент пройдет тест дома'], ['rtq', 'rotate-ccw', 'Ретест', 'Повторный тест того же клиента'], ['repq', 'file-text', 'Отчет клиенту', 'PDF, картинка или ссылка'],
      ['cmpq', 'arrow-right-left', 'Было → стало', 'Сравнить два теста'], ...(isBeta() && calibOn() && (meSync() || {}).admin ? [['calq', 'star', 'Калибровка (бета)', 'Вы знаете проблему человека, он проходит тест, данные уходят на настройку']] : [])];
    // чаще используемое наверху: список подстраивается под специалиста
    d.innerHTML = `<div><h2>Что сделать?</h2><div class="group" style="margin-top:var(--s3)">${byUse('act', acts, x => x[0]).map(x => it(...x)).join('')}</div></div>`;
    document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); };
    d.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { d.remove(); const k = b.dataset.act; useHit('act', k); if (k === 'quick') $('#qquick').click(); else if (k === 'self') selfPick(); else if (k === 'qs') quickStart(); else if (k === 'calq') calibSheet(); else $('#' + k).click(); }); }; $('#join').onclick = sendJoin; bindProNav(); if ($('#bk')) $('#bk').onclick = backup; if ($('#bk2')) $('#bk2').onclick = backup;
  // инструменты в одно касание: клиент один — сразу действие, иначе выбор из последних
  const lastTwo = id => asses.filter(a => a.clientId === id).sort((x, y) => x.date - y.date).slice(-2);
  const tool = (title, ok, act) => () => { const cs = sorted.filter(c => ok(lastTwo(c.id))); if (!cs.length) return toast('Пока нет подходящих клиентов'); if (cs.length === 1) return act(cs[0], lastTwo(cs[0].id)); pickClient(title, cs, c => act(c, lastTwo(c.id))); };
  $('#rtq').onclick = tool('Ретест', l => l.length >= 1, async (c, l) => { if (!fullMode() || l.at(-1).template === 'quick') { if (await canTrack(c)) quickJs().then(m => m.quickTest(c.id)); return; } if (await canTrack(c)) newAssessment(c.id, l.at(-1).id); });
  $('#repq').onclick = tool('Отчет клиенту', l => l.length >= 1, (c, l) => report(l.at(-1).id));
  // «Было → стало»: всегда сначала выбор клиента; у кого один тест, тот виден с подсказкой. Пара: два последних быстрых теста, иначе два последних любых
  const pair = id => { const all = asses.filter(a => a.clientId === id).sort((x, y) => x.date - y.date), q = all.filter(a => a.template === 'quick'); return (q.length >= 2 ? q : all).slice(-2); };
  $('#cmpq').onclick = () => { const cs = sorted.filter(c => !c.demo); if (!cs.length) return toast('Пока нет клиентов');
    const n = c => asses.filter(a => a.clientId === c.id).length;
    pickClient('Было → стало: чей прогресс?', [...cs.filter(c => n(c) >= 2), ...cs.filter(c => n(c) < 2)], c => { const l = pair(c.id); compare(l[0].id, l[1].id); },
      { max: 8, ok: c => n(c) >= 2, sub: c => n(c) >= 2 ? `тестов: ${n(c)} · последний ${fmtDate(last(c.id).date)}` : 'нужен повторный тест' }); };
  if ($('#allc')) $('#allc').onclick = () => allClients();
  if ($('#q')) $('#q').oninput = e => { clearTimeout(window._qt); window._qt = setTimeout(() => proHome(e.target.value).then(() => { const i = $('#q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }), 250); };
  document.querySelectorAll('[data-id]').forEach(el => el.onclick = () => clientCard(el.dataset.id));
  document.querySelectorAll('[data-msg]').forEach(el => el.onclick = async () => { const x = soon.find(y => y.c.id === el.dataset.msg); if (x && await retestInvite(x.c, x.a)) proHome(); });
  document.querySelectorAll('.list-item[data-a]').forEach(el => el.onclick = () => result(el.dataset.a));
}
/** Нижнее меню кабинета: главная, клиенты, действия (+), календарь, меню. id совпадают со старыми кнопками шапки. */
export function proNav(on) {
  const items = [['phome', 'home', 'Главная'], ['nclients', 'users', 'Клиенты'], ['new', 'plus', 'Ещё'], ['hcal', 'calendar', 'Календарь'], ['menu', 'menu', 'Меню']];
  return `<nav class="bnav pro-nav" aria-label="Разделы кабинета">${items.map(([id, i, n]) => `<button id="${id}"${id === on || (on === 'home' && id === 'phome') ? ' aria-current="page"' : ''}${id === 'new' ? ' class="nav-plus"' : ''}>${ic(i, 's')}<span>${n}</span></button>`).join('')}</nav>`;
}
function bindProNav() {
  const b = id => document.getElementById(id); if (b('phome') && !b('phome').getAttribute('aria-current')) b('phome').onclick = () => proHome();
  if (b('nclients')) b('nclients').onclick = () => allClients(); if (b('hcal')) b('hcal').onclick = calendarScreen; if (b('menu')) b('menu').onclick = proMenu;
}
// шторка выбора клиента для инструментов «Сегодня»: 5 последних и поиск
function pickClient(title, cs, then, o = {}) {
  const d = document.createElement('div'); d.className = 'sheet';
  // o.sub(c): подпись под именем; o.ok(c) === false: клиент виден, но выбрать нельзя (подпись объясняет почему)
  const draw = q => { const l = cs.filter(c => !q || c.name.toLowerCase().includes(q.toLowerCase())).slice(0, o.max || 5);
    d.querySelector('#pcl').innerHTML = l.map(c => { const ok = !o.ok || o.ok(c); return `<button class="row-link" ${ok ? `data-pc="${c.id}"` : 'disabled style="opacity:.5;cursor:default"'}><span class="avatar" style="flex:none">${esc(c.name.slice(0, 1).toUpperCase())}</span><span style="flex:1;text-align:left">${esc(c.name)}${o.sub ? `<br><small class="sub" style="font-size:13px">${o.sub(c)}</small>` : ''}</span>${ok ? ic('chevron-right', 's chev') : ''}</button>`; }).join('') || '<p class="sub" style="padding:12px 0">Никого не нашлось.</p>';
    d.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => { d.remove(); then(cs.find(c => c.id === b.dataset.pc)); }); };
  d.innerHTML = `<div><h2>${title}</h2><input class="field" id="pcq" placeholder="Найти клиента" style="margin-top:var(--s4);height:48px"><div class="group" id="pcl" style="margin-top:var(--s3)"></div><button class="btn ghost" id="pcx" style="margin-top:var(--s2)">Отмена</button></div>`;
  document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); }; d.querySelector('#pcx').onclick = () => d.remove();
  d.querySelector('#pcq').oninput = e => draw(e.target.value); draw('');
}

/** Смена режима клиент ↔ специалист: администратору всегда; в бете всем, кроме клиентов, пришедших по ссылке специалиста; в полном режиме только администратору. */
// клиент и специалист — разные ветки: переход между ними только у администратора (для проверки обеих)
export function canSwitchMode() { const u = meSync(); return !!(u && u.admin); }
/** Одна точка обратной связи вместо четырех похожих пунктов. */
function feedbackHub() { const d = document.createElement('div'); d.className = 'sheet';
  const it = (id, icon, t, sub) => `<button class="row-link" data-f="${id}">${ic(icon, 's')}<span style="flex:1;text-align:left"><b style="font-weight:600">${t}</b><br><small class="sub" style="font-size:13px">${sub}</small></span>${ic('chevron-right', 's chev')}</button>`;
  d.innerHTML = `<div><h2>Обратная связь</h2><div class="group" style="margin-top:var(--s3)">
    ${it('bug', 'message-square', 'Ошибка, неудобство или идея', 'Экран и устройство приложатся сами')}
    ${it('rate', 'star', 'Оставить оценку', '2 минуты, 5 вопросов: польза, чего не хватает, цена')}
    <a class="row-link" href="https://t.me/${DEV.tg}" target="_blank" rel="noopener"><img src="${DEV.photo}" alt="" width="22" height="22" style="border-radius:50%;object-fit:cover"><span style="flex:1"><b style="font-weight:600">Написать разработчику</b><br><small class="sub" style="font-size:13px">Telegram, отвечаю сам</small></span>${ic('chevron-right', 's chev')}</a></div>
    <button class="btn ghost" id="fx" style="margin-top:8px;border:0">Закрыть</button></div>`;
  document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); }; d.querySelector('#fx').onclick = () => d.remove();
  d.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { d.remove(); if (b.dataset.f === 'bug') bugSheet(); else proSurvey('menu'); }); }
/** Удаление кабинета: все клиенты, оценки и записи на этом телефоне, ссылки клиентов закрываются; по желанию и аккаунт на сервере. С защитой от случайного нажатия. */
async function wipeCabinet() {
  const n = (await all('clients')).filter(c => !c.demo).length;
  go(`<div class="scr fade"><div class="top-bar"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div class="t"><b>Удалить кабинет</b></div></div>
   <div class="pad" style="display:flex;flex-direction:column;gap:12px;padding-bottom:var(--s5)">
    <div class="card" style="border:1px solid var(--over-t);font-size:15px;line-height:1.45">Будут удалены ${n} ${plural(n)}, все оценки, записи движения, отчеты и настройки кабинета на этом телефоне. Ссылки ваших клиентов перестанут работать. Вернуть можно только из сохраненной копии.</div>
    <button class="btn line" id="wbk" style="height:48px">${ic('download', 's')}Сначала сохранить копию</button>
    ${meSync() ? `<label class="row" style="gap:10px;font-size:14px;align-items:flex-start"><input type="checkbox" id="wacc" style="width:20px;height:20px;flex:none;accent-color:var(--ink)"><span>Удалить и аккаунт на сервере (вход, тариф, приглашения)</span></label>` : ''}
    <input id="wword" class="field" style="height:48px" placeholder="Напишите УДАЛИТЬ" autocomplete="off">
    <button class="btn" id="wgo" style="height:48px;background:var(--over-t)" disabled>Удалить навсегда</button></div></div>`);
  $('#back').onclick = () => proHome(); $('#wbk').onclick = () => backup();
  $('#wword').oninput = e => { $('#wgo').disabled = e.target.value.trim().toUpperCase() !== 'УДАЛИТЬ'; };
  $('#wgo').onclick = async () => { if (!(await confirm2('Точно удалить кабинет? Это нельзя отменить.', 'Удалить'))) return; $('#wgo').disabled = true; $('#wgo').textContent = 'Удаляю…';
    const cs = await all('clients').catch(() => []);
    await Promise.all(cs.filter(c => c.invite && c.invite.id).map(c => fetch('/api/relay?a=revoke&id=' + encodeURIComponent(c.invite.id), { method: 'POST' }).catch(() => {})));
    const name = nameFor(); try { if (dbp) (await dbp).close(); } catch (e) {} dbp = null; try { indexedDB.deleteDatabase(name); } catch (e) {}
    for (const k of Object.keys(localStorage)) if (/^bp_(use|sp|ntf|nps|exit_at|sess|cnt_|share_|other_|pending|prog_at|inst)/.test(k)) localStorage.removeItem(k);
    if ($('#wacc') && $('#wacc').checked) { await fetch('/api/auth?a=delete', { method: 'POST' }).catch(() => {}); await logout().catch(() => {}); }
    localStorage.removeItem('bp_mode'); localStorage.removeItem('bp_acc'); toast('Кабинет удален'); location.replace('/'); };
}
async function proMenu() {
  const hasSnap = await snapLoad().then(Boolean).catch(() => false);
  const d = document.createElement('div'); d.className = 'sheet'; const p = tariff(), u = meSync();
  const r = (id, icon, t) => `<button class="row-link" id="${id}">${ic(icon, 's')}<span>${t}</span>${ic('chevron-right', 's chev')}</button>`;
  const h = (t, open) => `<details class="acc" style="margin-top:var(--s3)"${open ? ' open' : ''}><summary style="font-weight:600;font-size:16px">${t}</summary><div style="margin-top:4px">`, he = '</div></details>', ntf = localStorage.getItem('bp_ntf') !== '0';
  d.innerHTML = `<div><h2>Меню</h2>
    ${(p.plan === 'start' || (u && u.trial)) && !isBeta() ? `<a class="row-link gopro" href="/pricing" style="margin-top:var(--s2)">${ic('star', 's')}<span style="flex:1"><b>Купить PRO · ${PRO_PRICE}</b><br><small class="sub" style="font-size:13px">${u && u.trial ? 'Сейчас пробный PRO' : planLine()}</small></span>${ic('chevron-right', 's chev')}</a>` : ''}
    <div class="group" style="margin-top:var(--s2)">${r('mrate', 'star', 'Оставить оценку')}</div>
    ${h('Работа', true)}<div class="group">
      ${r('mcal', 'calendar', 'Календарь: ретесты и консультации')}
      <div class="row-link" style="cursor:default">${ic('bell', 's')}<span>Напоминания</span><button class="pill" id="mntf">${ntf ? 'Вкл' : 'Выкл'}</button></div>
      ${r('mp', 'user-plus', 'Мой профиль и бренд')}
      ${r('msp', 'settings', 'Специализация: ' + esc(((SPECIALTIES.find(x => x[0] === localStorage.getItem('bp_sp')) || ['', 'не выбрана'])[1]).split(',')[0]))}
      ${r('mref', 'user-plus', isBeta() ? 'Пригласить коллегу' : 'Пригласить коллегу: 20% его оплат вам')}${isBeta() ? '' : r('mbal', 'download', 'Баланс: ' + ((u && u.balance) || 0).toLocaleString('ru') + ' ₽')}</div>
    ${he}${h('Данные')}<div class="group">
      ${calibOn() ? '' : '<!--'}<div class="row-link" style="cursor:default">${ic('cpu', 's')}<span>Улучшать точность анонимно<br><small class="sub" style="font-size:12px">ваши проверки руками без имен клиентов</small></span><button class="pill" id="macal">${localStorage.getItem('bp_autocal') === '1' ? 'Вкл' : 'Выкл'}</button></div>${calibOn() ? '' : '-->'}
      ${r('mb', 'download', 'Сохранить копию с паролем')}
      <label class="row-link">${ic('upload', 's')}<span>Восстановить из копии</span>${ic('chevron-right', 's chev')}<input type="file" id="mr" accept=".json,.bpbackup,application/json" style="display:none"></label>
      ${hasSnap ? r('mund', 'rotate-ccw', 'Отменить последнее восстановление') : ''}</div>
    ${he}${h('Помощь')}<div class="group">
      ${canInstall() ? r('minst', 'download', 'Установить приложение на телефон') : ''}${r('mrsf', 'upload', 'Восстановить клиентов из файла')}
      ${r('demo2', 'file-text', 'Пример оценки')}
      ${r('mfb', 'message-square', 'Обратная связь: ошибка, идея')}
      ${r('mexp', 'info', 'Мои проверки: что подтверждается')}
      <a class="row-link" href="/privacy" target="_blank">${ic('shield-check', 's')}<span>Конфиденциальность</span>${ic('chevron-right', 's chev')}</a></div>
    ${he}${h('Аккаунт')}<div class="group">
      ${u && u.admin ? r('mst', 'settings', 'Администрирование') : ''}
      ${u && u.admin && calibOn() ? r('mcal2', 'download', 'Калибровка: сохранить файл себе') : ''}
      ${canSwitchMode() ? r('mc', 'rotate-ccw', 'Перейти в режим клиента') : ''}
      ${u ? `<button class="row-link" id="mo">${ic('log-out', 's')}<span>Выйти: ${esc(u.name)}</span></button>` : ''}</div>${he}
    <details style="margin-top:var(--s4)"><summary class="sub" style="font-size:13px;cursor:pointer">Опасная зона</summary><div class="group" style="margin-top:var(--s2)"><button class="row-link" id="mwipe" style="color:var(--over-t)">${ic('x', 's')}<span>Удалить кабинет и всех клиентов</span></button></div></details>
    <button class="btn" id="mx" style="margin-top:var(--s4)">Закрыть</button></div>`;
  document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); };
  d.querySelector('#mb').onclick = () => { d.remove(); backup(); };
  if (d.querySelector('#mst')) d.querySelector('#mst').onclick = () => { d.remove(); adminScreen(); };
  if (d.querySelector('#mcal2')) d.querySelector('#mcal2').onclick = () => { d.remove(); calibExport(); };
  d.querySelector('#mwipe').onclick = () => { d.remove(); wipeCabinet(); };
  if (d.querySelector('#mund')) d.querySelector('#mund').onclick = () => { d.remove(); undoRestore(); };
  d.querySelector('#mexp').onclick = () => { d.remove(); experienceScreen(); };
  d.querySelector('#demo2').onclick = () => { d.remove(); openDemo(); };
  if (d.querySelector('#minst')) d.querySelector('#minst').onclick = () => { d.remove(); installNow(); };
  d.querySelector('#mrsf').onclick = () => pickRestore(n => { d.remove(); if (n) proHome(); });
  d.querySelector('#mfb').onclick = () => { d.remove(); feedbackHub(); };
  d.querySelector('#mrate').onclick = () => { d.remove(); proSurvey('menu'); };
  d.querySelector('#msp').onclick = () => { d.remove(); specialtyScreen(proHome); };
  d.querySelector('#mr').onchange = e => { const f = e.target.files[0]; d.remove(); if (f) restore(f); };
  d.querySelector('#mp').onclick = async () => { d.remove(); profileForm(); };
  d.querySelector('#mref').onclick = () => { d.remove(); referralSheet(); };
  if (d.querySelector('#mbal')) d.querySelector('#mbal').onclick = () => { d.remove(); balanceScreen(); };
  if (d.querySelector('#mc')) d.querySelector('#mc').onclick = () => { localStorage.setItem('bp_mode', 'client'); d.remove(); onboarding(); };
  if (d.querySelector('#mo')) d.querySelector('#mo').onclick = async () => { d.remove(); const out = async () => { await logout(); localStorage.removeItem('bp_mode'); localStorage.removeItem('bp_acc'); onboarding(); }; if (isBeta() && proSurveyDue()) proSurvey('logout', out); else out(); };
  d.querySelector('#mx').onclick = () => d.remove();
  d.querySelector('#mcal').onclick = () => { d.remove(); calendarScreen(); };
  if (d.querySelector('#macal')) d.querySelector('#macal').onclick = e => { const on = localStorage.getItem('bp_autocal') !== '1'; localStorage.setItem('bp_autocal', on ? '1' : '0'); e.target.textContent = on ? 'Вкл' : 'Выкл'; if (on) { autoCalAt = 0; syncAutoCalib().catch(() => {}); } };
  d.querySelector('#mntf').onclick = e => { const on = localStorage.getItem('bp_ntf') === '0'; localStorage.setItem('bp_ntf', on ? '1' : '0'); e.target.textContent = on ? 'Вкл' : 'Выкл'; syncReminders().catch(() => {}); };
}

// ---------- карточка клиента: создание и правка ----------
async function clientForm(id, thenAssess) {
  const c = id ? await get('clients', id) : { id: uid(), created: Date.now(), name: '', dob: '', sex: '', height: '', leg: 'R', hand: 'R', activity: '', complaints: '', notes: '' };
  const sel = (n, opts, v) => `<select id="${n}" class="field" style="padding:0 10px">${opts.map(([k, t]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const inp = (n, ph, v, type = 'text') => `<input id="${n}" type="${type}" value="${esc(v)}" placeholder="${ph}" class="field">`;
  go(`<div class="scr fade"><div class="pad row" style="padding-top:8px"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><b style="font-size:18px">${id ? 'Изменить клиента' : 'Новый клиент'}</b></div>
   <div class="pad" style="display:flex;flex-direction:column;gap:12px;padding-bottom:24px">
    <div class="row" style="gap:10px"><div style="flex:1">${inp('first', 'Имя *', c.first ?? (c.name || '').split(' ')[0])}</div><div style="flex:1">${inp('last', 'Фамилия', c.last ?? (c.name || '').split(' ').slice(1).join(' '))}</div></div>
    <div class="row" style="gap:10px"><div style="flex:1"><div class="sub" style="font-size:12px;margin-bottom:4px">Дата рождения</div>${inp('dob', '', c.dob, 'date')}</div><div style="width:110px"><div class="sub" style="font-size:12px;margin-bottom:4px">Пол</div>${sel('sex', [['', '—'], ['M', 'Муж'], ['F', 'Жен']], c.sex)}</div></div>
    <div class="row" style="gap:10px"><div style="flex:1;min-width:0"><div class="sub" style="font-size:12px;margin-bottom:4px">Рост, см</div>${inp('height', '', c.height, 'number')}</div><div style="flex:1;min-width:0"><div class="sub" style="font-size:12px;margin-bottom:4px">Вес, кг</div>${inp('weight', '', c.weight || '', 'number')}</div></div>
    <div><div class="sub" style="font-size:12px;margin-bottom:4px">Ведущая сторона</div>${sel('hand', [['R', 'Правша'], ['L', 'Левша']], c.hand)}</div>
    ${inp('activity', 'Спорт или работа', c.activity)}${TIP_ACT}
    <textarea id="complaints" placeholder="Жалобы, травмы" rows="3" class="field" style="height:auto;padding:12px 16px">${esc(c.complaints)}</textarea>
    <textarea id="notes" placeholder="Заметки" rows="3" class="field" style="height:auto;padding:12px 16px">${esc(c.notes)}</textarea>
    <button class="btn line" id="dict" style="height:48px">${ic('mic', 's')}Надиктовать</button>
   </div><div class="pad" style="padding-bottom:24px"><button class="btn" id="save">${thenAssess ? 'Сохранить и начать оценку' : 'Сохранить'}</button></div></div>`);
  $('#back').onclick = () => id ? clientCard(id) : proHome(); $('#dict').onclick = () => dictate($('#notes'), $('#dict'));
  $('#save').onclick = async () => { if (!id && !needPro()) return; const v = n => $('#' + n).value.trim(); if (!v('first')) { $('#first').style.borderColor = 'var(--over)'; $('#first').focus(); return; }
    Object.assign(c, { first: v('first'), last: v('last'), name: [v('first'), v('last')].filter(Boolean).join(' '), dob: v('dob'), sex: v('sex'), height: v('height'), weight: v('weight'), leg: v('hand'), hand: v('hand'), activity: v('activity'), complaints: v('complaints'), notes: v('notes') });
    await put('clients', c); thenAssess ? newAssessment(c.id) : clientCard(c.id); };
}

// карточка клиента: занятия дома по ссылке (комплаенс и боль до/после), приходят зашифрованными от клиента
function homeBlock(c) {
  const v = c.progress && c.progress.vas; if (!v || !v.length) return '';
  // Free: видно, что данные есть, но цифр нет даже в разметке; открываются в PRO
  if (!isPro()) { const days = new Set(v.map(r => new Date(r.t).toDateString())).size;
    return `<div class="pad" style="margin-top:12px"><div class="card"><div class="eyebrow">Занятия дома</div>
      <div style="position:relative;margin-top:8px"><div aria-hidden="true" style="filter:blur(6px);pointer-events:none;user-select:none"><div class="kpi"><div><b>••%</b><span>выполнение</span></div><div><b>••%</b><span>за 30 дн.</span></div><div><b>−•,•</b><span>боль</span></div></div><div style="height:70px;margin-top:8px;background:linear-gradient(90deg,var(--surface),var(--ok-s),var(--surface));border-radius:10px"></div></div>
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center"><b style="font-size:15px">${esc(c.name.split(' ')[0])} занимался дома ${days} ${days % 10 === 1 && days % 100 !== 11 ? 'день' : [2, 3, 4].includes(days % 10) && ![12, 13, 14].includes(days % 100) ? 'дня' : 'дней'}</b><button class="pill gopro-home" style="background:var(--brand);color:#fff">Открыть в PRO</button></div></div></div></div>`; }
  const w = vasStats(v, 7), m = vasStats(v, 30), f = x => x == null ? '—' : String(x).replace('.', ','), d = x => x == null ? '—' : (x > 0 ? '−' : x < 0 ? '+' : '') + f(Math.abs(x));
  return `<div class="pad" style="margin-top:12px"><div class="card"><div class="eyebrow">Занятия дома</div>
    <div class="kpi" style="margin-top:8px"><div><b>${w.compliance}%</b><span>выполнение, 7 дн.</span></div><div><b>${m.compliance}%</b><span>выполнение, 30 дн.</span></div><div><b style="color:${w.avgDelta > 0 ? 'var(--ok-t)' : 'var(--ink)'}">${d(w.avgDelta)}</b><span>боль за занятие, неделя</span></div></div>
    <div style="font-size:13px;color:var(--sub);margin-top:8px">Боль за месяц: в среднем ${f(m.avgPre)} до → ${f(m.avgPost)} после, изменение ${d(m.avgDelta)}. Обновлено ${new Date(c.progress.at).toLocaleDateString('ru', { day: 'numeric', month: 'long' })}.</div></div></div>
    ${progressChart(v).replace('<div class="pad" style="margin-top:12px">', '<div class="pad" style="margin-top:8px">')}`;
}
/** Все клиенты: поиск и сортировка (недавние, по имени, ближайший ретест). */
async function allClients(query = '', sort = 'recent') {
  const clients = (await all('clients')).filter(c => !c.demo), asses = await all('assessments');
  const last = id => asses.filter(a => a.clientId === id).sort((x, y) => y.date - x.date)[0];
  const q = query.trim().toLowerCase();
  const list = clients.filter(c => !q || c.name.toLowerCase().includes(q)).map(c => ({ c, a: last(c.id) }))
    .sort(sort === 'name' ? (x, y) => x.c.name.localeCompare(y.c.name, 'ru') : sort === 'retest' ? (x, y) => ((x.a && x.a.nextDate) || 9e15) - ((y.a && y.a.nextDate) || 9e15) : (x, y) => ((y.a && y.a.date) || y.c.created) - ((x.a && x.a.date) || x.c.created));
  const sub = x => x.a ? fmtDate(x.a.date) + ' · ' + esc(x.a.templateName || 'оценка') + (sort === 'retest' && x.a.nextDate ? ' · ретест ' + fmtDate(x.a.nextDate) : '') : 'оценок пока нет';
  go(`<div class="scr fade"><div class="top-bar"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div class="t"><b>Все клиенты · ${clients.length}</b></div></div>
   <div class="pad" style="padding-bottom:var(--s5)"><input id="aq" class="field" style="height:48px" value="${esc(query)}" placeholder="Найти клиента">
    <div class="seg" style="margin-top:10px">${[['recent', 'Недавние'], ['name', 'По имени'], ['retest', 'Ретест']].map(([k, t]) => `<button data-s="${k}" class="${sort === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${list.length ? `<div class="group" style="margin-top:12px">${list.map(x => `<div class="list-item" data-id="${x.c.id}" style="border-radius:0;padding:var(--s3) 0;background:transparent"><span class="avatar">${esc(x.c.name.slice(0, 1).toUpperCase())}</span><div style="flex:1;min-width:0"><b>${esc(x.c.name)}</b><div style="font-size:13px;color:var(--sub)">${sub(x)}</div></div>${ic('chevron-right', 's chev')}</div>`).join('')}</div>` : '<p class="sub" style="margin-top:12px">Никого не нашлось.</p>'}</div><div class="dock">${proNav('nclients')}</div></div>`);
  bindProNav(); if ($('#new')) $('#new').onclick = () => proHome().then(() => $('#new') && $('#new').click());
  $('#back').onclick = () => proHome();
  app.querySelectorAll('[data-s]').forEach(b => b.onclick = () => allClients($('#aq').value, b.dataset.s));
  app.querySelectorAll('[data-id]').forEach(el => el.onclick = () => clientCard(el.dataset.id));
  $('#aq').oninput = e => { clearTimeout(window._aq); window._aq = setTimeout(() => allClients(e.target.value, sort).then(() => { const i = $('#aq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }), 250); };
}
// пол фигуры: из карточки, иначе из анкеты клиента; не указан — мужская
const sexOf = c => (c && (c.sex || (c.selfReport && c.selfReport.sex))) || 'M';
export async function clientCard(id) {
  const c = await get('clients', id); if (!c) return proHome(); setBodySex(sexOf(c));
  if (c.locked) { delete c.locked; await put('clients', c); } // старые версии закрывали клиентов сверх лимита: теперь первые тесты без лимита
  const as = await byClient(id); const last = as.at(-1), qs = as.filter(a => a.template === 'quick'), lastQ = last && last.template === 'quick';
  const age = c.dob ? Math.floor((Date.now() - new Date(c.dob)) / (365.25 * DAY)) : null;
  const visits = (c.visits || []).slice().sort((x, y) => x.t - y.t), now = Date.now();
  const done = visits.filter(v => v.done), next = visits.find(v => !v.done && v.t > now - DAY), pending = visits.filter(v => !v.done && v.t <= now - 3600e3);
  const rd = last && last.nextDate, rdays = rd ? Math.ceil((rd - now) / DAY) : null;
  // три главные находки рядом со схемой: те же, что в «Итоге» и в отчете
  const cAn = last ? analyze(last, C) : null, cFacts = cAn ? cAn.findings.slice(0, 3).map(f => String(f.observed).replace(' (на границе нормы)', '').replace(/:\s*$/, '')) : [];
  const cSp = last ? proSpots(last) : [], cNum = cAn ? cAn.findings.slice(0, 3).map((f, i) => { const sp0 = cSp.find(s => f.muscles.some(m => m.id === s.id && (m.side === s.side || m.side === 'BOTH')) && !s.derived); return sp0 ? { key: sp0.key, n: i + 1, title: '', sub: '', color: '#0B1B3B' } : null; }).filter(Boolean) : [];
  const when = t => new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'long' }) + (new Date(t).getHours() || new Date(t).getMinutes() ? ', ' + new Date(t).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }) : '');
  go(`<div class="fade" style="padding-bottom:40px"><div class="pad row" style="padding-top:8px"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><span style="flex:1"></span><button class="pill" id="edit">Изменить</button></div>
   <div class="pad"><h1>${esc(c.name)}</h1><p class="sub" style="font-size:14px;margin-top:4px">${[age != null ? age + ' ' + (age % 10 === 1 && age % 100 !== 11 ? 'год' : [2, 3, 4].includes(age % 10) && ![12, 13, 14].includes(age % 100) ? 'года' : 'лет') : '', c.sex === 'M' ? 'муж' : c.sex === 'F' ? 'жен' : '', c.height ? c.height + ' см' : '', c.activity].filter(Boolean).map(esc).join(' · ')}</p>
    ${c.complaints ? `<p style="font-size:15px;line-height:1.4;margin-top:8px"><span class="sub">Жалобы:</span> ${esc(c.complaints)}</p>` : ''}
    ${last && last.clientNote ? `<p style="font-size:15px;line-height:1.4;margin-top:8px;background:var(--surface-2);border-radius:12px;padding:10px 12px"><span class="sub">Комментарий клиента:</span> ${esc(last.clientNote)}</p>` : ''}
    ${last && last.pain && Object.values(last.pain).some(v => v > 0) ? `<p style="font-size:15px;line-height:1.4;margin-top:8px"><span class="sub">Боль:</span> ${Object.entries(last.pain).filter(([, v]) => v > 0).map(([k, v]) => `${({ neck: 'шея', shoulder: 'плечо', upper_back: 'грудной отдел', low_back: 'поясница', hip: 'таз, бедро', knee: 'колено', foot: 'стопа' })[k] || k} ${v}/10`).join(', ')}</p>` : ''}</div>
   ${c.calib && calibOn() ? `<div class="pad" style="margin-top:12px"><div class="card" style="border:1.5px dashed var(--accent)"><div class="eyebrow" style="color:var(--short-t)">Калибровка · ваша оценка</div>
     ${c.calib.labels.length ? `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:8px">${c.calib.labels.map(l => `<span class="pill" style="font-size:13px">${esc((C.muscles[l.id] || { name: l.id }).name)} · ${l.side === 'LEFT' ? 'Л' : l.side === 'RIGHT' ? 'П' : 'обе'} · ${({ HYPER: 'перегружена', SHORT: 'укорочена', WEAK: 'слабая' })[l.k]}</span>`).join('')}</div>` : ''}
     ${c.calib.note ? `<p style="font-size:14px;line-height:1.4;margin-top:8px">${esc(c.calib.note)}</p>` : ''}
     <button class="pill" id="caledit" style="margin-top:8px">Изменить оценку</button>
     ${c.selfReport ? `<p style="font-size:14px;line-height:1.4;margin-top:8px"><span class="sub">Сам человек:</span> ${esc(c.selfReport.complaints || 'жалобы не написал')}${c.selfReport.activity ? ' · ' + esc(c.selfReport.activity) : ''}</p>` : ''}
     <div style="margin-top:12px;display:flex;flex-direction:column;gap:6px;font-size:14px">${[['Ваша оценка', true], ['Человек прошел тест по ссылке', as.length > 0], ['Данные отправлены на калибровку', !!c.calib.sentAt]].map(([t, ok], i) => `<div class="row" style="gap:8px"><span class="step-n" style="width:20px;color:${ok ? 'var(--ok-t,#15803D)' : 'var(--sub)'}">${ok ? '✓' : i + 1}</span><span style="flex:1;${ok ? '' : 'color:var(--sub)'}">${t}${i === 2 && c.calib.sentAt ? ', ' + new Date(c.calib.sentAt).toLocaleDateString('ru') : ''}</span></div>`).join('')}</div>
     ${as.length ? `<button class="btn" id="calsend" style="margin-top:12px;height:48px">${c.calib.sentAt ? 'Отправить еще раз' : 'Отправить на калибровку'}</button><p class="sub" style="font-size:12px;margin-top:6px">Уйдут ваша оценка, анкета, замеры и запись движения. Имени человека в данных нет.</p>` : `<p class="sub" style="font-size:13px;margin-top:10px">Ждем, пока человек пройдет тест по ссылке. Результат придет сюда сам, когда вы откроете приложение.</p>`}</div></div>` : ''}
   ${lastQ ? '<div id="qcard"></div>' : ''}
   ${last && !lastQ ? `<div class="pad" style="margin-top:12px"><div class="card">
     <div class="row" style="flex-wrap:wrap;gap:8px"><b style="flex:1 1 160px">Карта тела · ${fmtDate(last.date)}</b><div class="seg" style="width:auto"><button id="vf" class="on" style="min-height:32px;padding:0 10px;font-size:13px">Спереди</button><button id="vb" style="min-height:32px;padding:0 10px;font-size:13px">Сзади</button><button id="v3" style="min-height:32px;padding:0 10px;font-size:13px">3D</button></div></div>
     <div class="row" style="align-items:flex-start;gap:12px;margin-top:8px"><div id="cvis" style="flex:none;width:130px;display:flex;justify-content:center"><canvas id="cheat" style="width:130px;display:block"></canvas></div>
       <ol id="cfind" style="list-style:none;margin:0;padding:0;flex:1;min-width:0;display:flex;flex-direction:column;gap:10px">${cFacts.length ? cFacts.map((f, i) => `<li class="row" style="gap:8px;align-items:flex-start;font-size:14px;line-height:1.35"><span class="num" style="flex:none;width:20px;height:20px;border-radius:50%;background:var(--brand);color:#fff;font-size:12px;display:flex;align-items:center;justify-content:center">${i + 1}</span><span>${esc(f)}</span></li>`).join('') : '<li class="sub" style="font-size:14px">Значимых отклонений нет</li>'}</ol></div>
     ${LEGEND}${TONE_HELP()}
     <button class="btn" id="rep" style="margin-top:12px;height:48px">${ic('share', 's')}Отправить отчет клиенту</button>
     <div class="row" style="justify-content:center;gap:18px;flex-wrap:wrap;margin-top:10px;font-size:14px"><button class="link" id="open">Подробный разбор</button><button class="link" id="mvr">Запись движения</button>${as.length >= 2 ? '<button class="link" id="cmp">Было → стало</button>' : ''}</div></div></div>` : ''}
   ${homeBlock(c)}
   <div class="pad" style="margin-top:12px"><div class="card"><div class="eyebrow">Следующие шаги</div>
     <div class="row" style="margin-top:10px;align-items:flex-start"><span style="color:var(--sub);padding-top:2px">${ic('rotate-ccw', 's')}</span><div style="flex:1;min-width:0"><b>Повторный тест</b><div style="font-size:14px;color:${rdays != null && rdays <= 0 ? 'var(--over-t)' : 'var(--sub)'}">${rd ? fmtDate(rd) + (rdays < 0 ? ', просрочен' : rdays === 0 ? ', сегодня' : `, через ${rdays} дн.`) : 'дата не назначена'}</div>
       ${c.retestSent ? `<div style="font-size:13px;color:var(--ok-t)">Ссылка отправлена ${new Date(c.retestSent).toLocaleDateString('ru', { day: 'numeric', month: 'long' })}</div>` : ''}</div><button class="pill" id="rdate">${rd ? 'Изменить' : 'Назначить'}</button></div>
     ${!fullMode() ? '' : rd ? `<button class="btn${c.retestSent && c.retestSent > rd - 45 * DAY ? ' line' : ''}" id="rinv" style="margin-top:10px;height:48px">${c.retestSent && c.retestSent > rd - 45 * DAY ? 'Отправить ссылку еще раз' : 'Отправить клиенту ссылку'}</button>` : `<button class="btn" id="rset" style="margin-top:10px;height:48px">Назначить и отправить ссылку</button>`}
     <div class="row" style="margin-top:14px;align-items:flex-start;border-top:1px solid var(--line-2);padding-top:12px"><span style="color:var(--sub);padding-top:2px">${ic('calendar', 's')}</span><div style="flex:1;min-width:0"><b>Консультация</b><div style="font-size:14px;color:var(--sub)">${next ? when(next.t) : 'не запланирована'}${done.length ? ` · прошло: ${done.length}` : ''}</div></div><button class="pill" id="vadd">${next ? 'Изменить' : 'Назначить'}</button></div>
     ${pending.map(v => `<div class="row" style="margin-top:8px;font-size:14px;background:var(--surface);border-radius:12px;padding:8px 10px"><span style="flex:1">${when(v.t)}: консультация состоялась?</span><button class="pill" data-vy="${v.id}">Да</button><button class="pill" data-vn="${v.id}" style="margin-left:6px">Нет</button></div>`).join('')}
     ${next ? `<button class="btn line" id="vinv" style="margin-top:10px;height:44px">Отправить клиенту приглашение</button>` : ''}
</div></div>
   <div class="pad" style="margin-top:12px;display:flex;flex-direction:column;gap:10px"><button class="btn" id="nq">${ic('camera', 's')}${qs.length ? 'Повторный быстрый тест' : 'Быстрый тест'}</button><button class="btn line" id="nqs">${ic('mail', 's')}Онлайн: клиент снимет себя сам</button>${fullMode() ? `<button class="btn line" id="na">${last ? 'Повторный тест по видео' : 'Тест по видео'}</button><button class="btn ghost" id="inv" style="background:var(--surface)">Ссылка на тест из дома</button>${last ? '<button class="btn ghost" id="nb">Оценка с другим протоколом</button>' : ''}${as.length >= 3 ? '<button class="btn ghost" id="rel">Повторяемость: 3 последних теста</button>' : ''}` : ''}</div>
   ${c.notes ? `<div class="pad" style="margin-top:12px"><div class="card" style="font-size:15px;line-height:1.4"><div class="eyebrow">Заметки</div>${esc(c.notes)}</div></div>` : ''}
   <h3 class="pad" style="margin:22px 0 8px;font-size:17px">История</h3>
   <div class="pad" style="display:flex;flex-direction:column;gap:8px">${as.length || done.length ? [...as.map(a => ({ t: a.date, a })), ...done.map(v => ({ t: v.t, v }))].sort((x, y) => y.t - x.t).map(({ a, v }) => {
      if (v) return `<div class="list-item" style="background:var(--surface)"><div style="flex:1"><b>${fmtDate(v.t)}</b><div style="font-size:13px;color:var(--sub)">Консультация${v.note ? ' · ' + esc(v.note) : ''}</div></div></div>`;
      const q = Object.values(a.quality || {}); const qa = q.length ? Math.round(q.reduce((x, y) => x + y, 0) / q.length) : null;
      const pain = Object.values(a.pain || {}).filter(x => x > 0); return `<div class="list-item" data-a="${a.id}" style="background:var(--surface)"><div style="flex:1"><b>${fmtDate(a.date)}</b><div style="font-size:13px;color:var(--sub)">Тест: ${esc(a.templateName || 'оценка')}${qa != null ? ' · качество ' + qa : ''}${pain.length ? ' · боль до ' + Math.max(...pain) : ''}${a.draft ? ' · не разобран' : ''}</div></div><span class="chev">›</span></div>`; }).join('')
      : '<p class="sub">Пока пусто.</p>'}</div>
   <div class="pad" style="margin-top:28px"><button class="btn ghost" id="del" style="color:#EF4444;border-color:#F3C9C9">Удалить клиента</button></div></div>`);
  if ($('#calsend')) $('#calsend').onclick = () => calibSend(c, $('#calsend'));
  if ($('#caledit')) $('#caledit').onclick = () => calibSheet(c);
  $('#back').onclick = () => proHome(); $('#edit').onclick = () => clientForm(id);
  document.querySelectorAll('.gopro-home').forEach(b => b.onclick = () => gate('home', c.name.split(' ')[0]));
  if (lastQ) quickJs().then(m => m.quickCard($('#qcard'), last.id, qs.length >= 2 ? qs.at(-2).id : null)).catch(e => toast('Не открылось: ' + e.message));
  $('#nq').onclick = async () => { if (last && !(await canTrack(c))) return; quickJs().then(m => m.quickTest(id)); };
  $('#nqs').onclick = () => sendSelfQuick(c);
  if (last && !lastQ) { const sp = proSpots(last); let v3 = null;
    const show = back => { if (v3) { v3.dispose(); v3 = null; } $('#cvis').style.height = ''; $('#cvis').innerHTML = '<canvas id="cheat" style="width:150px;display:block"></canvas>'; $('#cvis').style.width = '130px'; $('#cfind').style.display = ''; drawHeat($('#cheat'), onlyKeys(sp, mainKeys(last, sp)), back, null, cNum); ['vf', 'vb', 'v3'].forEach(k => $('#' + k).classList.toggle('on', k === (back ? 'vb' : 'vf'))); };
    show(cNum.filter(l => (sp.find(x => x.key === l.key) || {}).back).length > cNum.length / 2); $('#vf').onclick = () => show(false); $('#vb').onclick = () => show(true);
    $('#v3').onclick = async () => { ['vf', 'vb', 'v3'].forEach(k => $('#' + k).classList.toggle('on', k === 'v3')); $('#cvis').style.height = '340px'; $('#cvis').style.width = '100%'; $('#cfind').style.display = 'none'; $('#cvis').innerHTML = '';
      try { v3 = await body3D($('#cvis'), onlyKeys(sp, mainKeys(last, sp)), key => muscleInfo(key, sp, analyze(last, C), { pro: true }), { arrows: true }); } catch (e) { toast('3D не загрузилось'); show(false); } };
    $('#open').onclick = () => result(last.id); $('#rep').onclick = () => report(last.id);
    $('#mvr').onclick = async () => { const pp = await get('poses', last.id); motionViewer(pp && pp.poses, last.setup, () => clientCard(id), `${c.name} · ${fmtDate(last.date)}`); }; }
  if ($('#na')) $('#na').onclick = async () => { if (last && !(await canTrack(c))) return; newAssessment(id, last ? last.id : null); }; if ($('#nb')) $('#nb').onclick = async () => { if (!(await canTrack(c))) return; newAssessment(id); };
  if ($('#cmp')) $('#cmp').onclick = () => compare(as.at(-2).id, last.id);
  if ($('#rel')) $('#rel').onclick = () => repeatability(as.slice(-3), id);
  if ($('#inv')) $('#inv').onclick = () => sendInvite(c);
  if ($('#rinv')) $('#rinv').onclick = async () => { if (await retestInvite(c, last)) clientCard(id); };
  $('#rdate').onclick = async () => { if (await retestSheet(c, last)) clientCard(id); }; if ($('#rset')) $('#rset').onclick = $('#rdate').onclick;
  $('#vadd').onclick = async () => { const t = await datePick('Консультация', next ? next.t : now + 7 * DAY, true); if (!t) return;
    c.visits = (c.visits || []).filter(v => v !== next && !(next && v.id === next.id)); c.visits.push({ id: uid(), t, done: false }); await put('clients', c); syncReminders().catch(() => {}); clientCard(id); };
  if ($('#vinv')) $('#vinv').onclick = () => { const text = `${c.name.split(' ')[0]}, здравствуйте! Напоминаю о консультации ${when(next.t)}. Если время не подходит, напишите мне.`;
    if (navigator.share) navigator.share({ text }).catch(() => {}); else { navigator.clipboard && navigator.clipboard.writeText(text); toast('Текст скопирован'); } };
  document.querySelectorAll('[data-vy],[data-vn]').forEach(b => b.onclick = async () => { const vid = b.dataset.vy || b.dataset.vn, v = (c.visits || []).find(x => x.id === vid); if (!v) return;
    if (b.dataset.vy) v.done = true; else c.visits = c.visits.filter(x => x.id !== vid); await put('clients', c); clientCard(id); });
  document.querySelectorAll('[data-a]').forEach(el => el.onclick = () => result(el.dataset.a));
  $('#del').onclick = async () => { if (!(await confirm2(`Удалить ${c.name} и все оценки? Ссылка клиента перестанет работать, у него пропадет доступ к вашим рекомендациям. Это нельзя отменить.`, 'Удалить'))) return;
    // закрываем ссылку клиента на сервере: новые результаты не придут, а его приложение покажет, что доступ закрыт
    if (c.invite && c.invite.id) await fetch('/api/relay?a=revoke&id=' + encodeURIComponent(c.invite.id), { method: 'POST' }).catch(() => {});
    for (const a of as) { await del('assessments', a.id); await del('poses', a.id); } await del('clients', id); syncReminders().catch(() => {}); toast('Клиент удален'); proHome(); };
}
// все предстоящие события кабинета: ретесты (дата из последней оценки) и консультации
async function upcoming(days = 60) {
  const [clients, asses] = await Promise.all([all('clients'), all('assessments')]), out = [], now = Date.now(), until = now + days * DAY;
  for (const c of clients) { if (c.demo) continue;
    const l = asses.filter(a => a.clientId === c.id).sort((x, y) => y.date - x.date)[0], rt = (l && l.nextDate) || c.plannedRetest;
    if (rt && rt < until) out.push({ t: rt, k: 'retest', c });
    for (const v of c.visits || []) if (!v.done && v.t < until && v.t > now - 14 * DAY) out.push({ t: v.t, k: 'consult', c, v }); }
  return out.sort((x, y) => x.t - y.t);
}
/** Календарь кабинета: просроченное, сегодня, дальше по дням. */
async function calendarScreen() {
  const ev = await upcoming(60), now = Date.now(), today = new Date(); today.setHours(0, 0, 0, 0);
  const dayKey = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const groups = {}; for (const e of ev) { const k = e.t < today.getTime() ? 'over' : String(dayKey(e.t)); (groups[k] ||= []).push(e); }
  const title = k => k === 'over' ? 'Просрочено' : +k === today.getTime() ? 'Сегодня' : +k === today.getTime() + DAY ? 'Завтра' : new Date(+k).toLocaleDateString('ru', { weekday: 'long', day: 'numeric', month: 'long' });
  const row = e => `<div class="list-item" data-cc="${e.c.id}" style="background:var(--surface)"><span style="color:${e.k === 'retest' ? 'var(--short-t)' : 'var(--sub)'}">${ic(e.k === 'retest' ? 'rotate-ccw' : 'calendar', 's')}</span><div style="flex:1;min-width:0"><b>${esc(e.c.name)}</b><div style="font-size:13px;color:var(--sub)">${e.k === 'retest' ? 'Повторный тест' : 'Консультация'}${e.k === 'consult' && (new Date(e.t).getHours() || new Date(e.t).getMinutes()) ? ' · ' + new Date(e.t).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }) : ''}${e.k === 'retest' && e.c.retestSent ? ' · ссылка отправлена' : ''}</div></div><button class="pill" data-ca="${e.k}|${e.c.id}|${e.t}" style="flex:none">${e.k === 'retest' ? (e.c.retestSent && e.c.retestSent > e.t - 45 * DAY ? 'Еще раз' : 'Ссылка') : 'Напомнить'}</button></div>`;
  const keys = Object.keys(groups).sort((a, b) => (a === 'over' ? -1 : b === 'over' ? 1 : +a - +b));
  go(`<div class="scr fade"><div class="pad row" style="padding-top:8px"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><b style="font-size:18px;flex:1">Календарь</b><button class="pill" id="cics">В календарь телефона</button></div>
    <div class="pad" style="display:flex;flex-direction:column;gap:8px;padding-bottom:32px">${keys.length ? keys.map(k => `<h3 style="margin:14px 0 4px;font-size:16px;${k === 'over' ? 'color:var(--over-t)' : ''}">${title(k)[0].toUpperCase() + title(k).slice(1)}</h3>${groups[k].map(row).join('')}`).join('')
      : '<div class="card empty">' + ic('calendar') + '<b>На ближайшие 2 месяца ничего не запланировано</b><span class="sub" style="font-size:14px">Дату повторного теста и консультации назначают в карточке клиента.</span></div>'}
    <p class="sub" style="font-size:12px;margin-top:12px">${remindLine()}</p></div><div class="dock">${proNav('hcal')}</div></div>`);
  bindProNav(); if ($('#new')) $('#new').onclick = () => proHome().then(() => $('#new') && $('#new').click());
  $('#back').onclick = () => proHome();
  document.querySelectorAll('[data-cc]').forEach(el => el.onclick = e => { if (!e.target.closest('[data-ca]')) clientCard(el.dataset.cc); });
  // действие прямо из календаря, без захода в карточку
  document.querySelectorAll('[data-ca]').forEach(b => b.onclick = async () => { const [k, cid, t] = b.dataset.ca.split('|'), x = ev.find(y => y.c.id === cid && y.k === k && y.t === +t); if (!x) return;
    if (k === 'retest') { const l = (await byClient(cid)).at(-1); if (await retestInvite(x.c, l, x.t)) calendarScreen(); }
    else { const tm = new Date(x.t), w = tm.toLocaleDateString('ru', { day: 'numeric', month: 'long' }) + (tm.getHours() || tm.getMinutes() ? ', ' + tm.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }) : '');
      const text = `${x.c.name.split(' ')[0]}, здравствуйте! Напоминаю о консультации ${w}. Если время не подходит, напишите мне.`;
      if (navigator.share) navigator.share({ text }).catch(() => {}); else { navigator.clipboard && navigator.clipboard.writeText(text); toast('Текст скопирован'); } } });
  $('#cics').onclick = () => { if (!ev.length) return toast('Нечего добавлять'); icsDownload(ev.filter(e => e.t > now).map(e => ({ t: e.t, title: `${e.k === 'retest' ? 'Повторный тест' : 'Консультация'}: ${e.c.name}`, id: e.c.id + '-' + e.k + '-' + e.t, timed: e.k === 'consult' }))); };
}
// события в календарь телефона одним файлом .ics, с напоминанием за день
function icsDownload(items) {
  const z = n => String(n).padStart(2, '0'), dt = t => { const d = new Date(t); return `${d.getUTCFullYear()}${z(d.getUTCMonth() + 1)}${z(d.getUTCDate())}T${z(d.getUTCHours())}${z(d.getUTCMinutes())}00Z`; }, dd = t => { const d = new Date(t); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}`; };
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BodyPassport//RU'];
  for (const e of items) L.push('BEGIN:VEVENT', 'UID:' + e.id.replace(/[^\w-]/g, '') + '@bodypassport', 'DTSTAMP:' + dt(Date.now()), ...(e.timed ? ['DTSTART:' + dt(e.t), 'DURATION:PT1H'] : ['DTSTART;VALUE=DATE:' + dd(e.t)]), 'SUMMARY:' + e.title.replace(/[\r\n,;]/g, ' '), 'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + e.title.replace(/[\r\n,;]/g, ' '), 'END:VALARM', 'END:VEVENT');
  L.push('END:VCALENDAR'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([L.join('\r\n')], { type: 'text/calendar' })); a.download = 'bodypassport.ics'; a.click();
}
/** Расписание напоминаний на сервер: только дата, тип и имя клиента (без данных о здоровье). Бот пишет специалисту за день. */
let syncAt = 0;
async function syncReminders(force) {
  if (!meSync() || (!force && Date.now() - syncAt < 60e3)) return; syncAt = Date.now();
  const on = localStorage.getItem('bp_ntf') !== '0', ev = on ? await upcoming(60) : [];
  const items = ev.filter(e => e.t > Date.now() - DAY).slice(0, 200).map(e => ({ t: e.t, k: e.k, n: e.c.name.slice(0, 40), timed: e.k === 'consult' }));
  await fetch('/api/remind', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on, items, tz: new Date().getTimezoneOffset() }) });
}

// первый ретест завершает пробный PRO: специалист увидел «до/после», дальше решение о покупке
async function endTrialOnRetest() { const u = meSync(); if (!u || !u.trial) return;
  try { await fetch('/api/auth?a=trialend', { method: 'POST' }); await getMe(true); track('trial_end', { c: 'retest' }, false); } catch (e) {} }
// новые условия: пробный PRO на первых TRIAL_CLIENTS клиентов; первый тест следующего клиента его завершает
async function trialClientsLeft() { const u = meSync(); if (!u || !u.trial || !u.trialClients) return Infinity;
  const [cs, as] = await Promise.all([all('clients'), all('assessments')]), real = new Set(cs.filter(c => !c.demo).map(c => c.id));
  return u.trialClients - new Set(as.filter(a => real.has(a.clientId)).map(a => a.clientId)).size; }
/** Перед первым тестом клиента: если пробные клиенты кончились, закрывает пробный и показывает итог; next продолжает тест. */
export async function trialGate(clientId, next) {
  if (!needPro()) return;
  if ((await all('assessments')).some(a => a.clientId === clientId) || (await trialClientsLeft()) > 0) return next();
  try { await fetch('/api/auth?a=trialend', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ by: 'clients' }) }); await getMe(true); track('trial_end', { c: 'clients' }, false); } catch (e) { return next(); }
  return trialEndScreen(next);
}
/** Экран конца пробного: что специалист успел за пробный, один раз. Ничего не удаляется. next: продолжить начатый тест. */
async function trialEndScreen(next) {
  const u = meSync(); track('trial_end_view', { c: u.trialEndedBy || 'date' }, false);
  const [cs, as] = await Promise.all([all('clients'), all('assessments')]), since = u.trialUntil - 30 * DAY;
  const real = cs.filter(c => !c.demo), mine = as.filter(a => a.date > since && real.some(c => c.id === a.clientId)), retests = mine.filter(a => a.prevId);
  let better = 0, sum = 0; for (const a of retests) { const p = as.find(x => x.id === a.prevId); if (!p) continue; const mx = o => Math.max(0, ...Object.values(o || {}));
    const d = mx(p.pain) - mx(a.pain); if (d > 0) { better++; sum += d; } }
  const fixed = n => String(Math.round(n * 10) / 10).replace('.', ',');
  go(`<div class="scr pad fade" style="justify-content:center;gap:14px"><div class="eyebrow">Пробный PRO закончился${u.trialEndedBy === 'clients' ? `: ${u.trialClients || 3} клиента` : ''}</div>
    <h1>Вот что вы успели</h1>
    <div class="kpi"><div><b>${new Set(mine.map(a => a.clientId)).size}</b><span>клиентов</span></div><div><b>${retests.length}</b><span>повторных тестов</span></div><div><b style="color:var(--ok-t)">${better}</b><span>с меньшей болью</span></div></div>
    ${better ? `<p class="sub">У ${better} ${better === 1 ? 'клиента' : 'клиентов'} боль снизилась в среднем на ${fixed(sum / better)} балла. История и данные остаются у вас на любом тарифе.</p>` : '<p class="sub">История и данные остаются у вас на любом тарифе.</p>'}
    <button class="btn" id="tem">Оставить PRO · $9 в месяц</button>
    <button class="btn ghost" id="tef">Только посмотреть сохраненное</button>
    <p class="sub" style="font-size:12px;text-align:center">Без PRO открываются сохраненные клиенты и отчеты. Новые клиенты, тесты, ретесты и домашка только в PRO.</p></div>`);
  const seen = () => fetch('/api/auth?a=trialseen', { method: 'POST' }).then(() => getMe(true)).catch(() => {});
  $('#tem').onclick = async () => { await seen(); goPro('month'); };
  $('#tef').onclick = async () => { await seen(); proHome(); };
}
/** Баланс за коллег: начисления и оплата своего PRO. Вывода в деньги нет. */
async function balanceScreen() {
  const u = await getMe(true) || {}, bal = u.balance || 0, log = (u.balanceLog || []).slice().reverse();
  go(`<div class="scr fade"><div class="pad row" style="padding-top:8px"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><b style="font-size:18px">Баланс</b></div>
    <div class="pad" style="display:flex;flex-direction:column;gap:12px;padding-bottom:32px">
     <div class="card"><div class="eyebrow">На балансе</div><b style="font-size:40px;display:block;margin-top:4px">${bal.toLocaleString('ru')} ₽</b>
      <p class="sub" style="font-size:13px;margin-top:6px">Когда приглашенный вами коллега оплачивает PRO, 20% его оплаты приходят сюда в течение 24 месяцев. Баланс тратится на ваш PRO, вывести его деньгами нельзя.</p>
      <button class="btn" id="bpay" style="margin-top:12px" ${bal < BAL_PRO ? 'disabled' : ''}>${bal < BAL_PRO ? `До месяца PRO не хватает ${(BAL_PRO - bal).toLocaleString('ru')} ₽` : 'Оплатить месяц PRO балансом'}</button>
      <button class="btn line" id="binv" style="margin-top:8px">Пригласить коллегу</button></div>
     <h3 style="margin:8px 0 0;font-size:16px">История</h3>
     ${log.length ? `<div class="group">${log.map(x => `<div class="row" style="min-height:52px;font-size:14px"><span style="flex:1">${x.k === 'ref' ? 'Оплата коллеги' + (x.n ? ': ' + esc(x.n) : '') : 'Оплата PRO'}<br><span class="sub" style="font-size:12px">${new Date(x.t).toLocaleDateString('ru', { day: 'numeric', month: 'long' })}</span></span><b style="color:${x.a > 0 ? 'var(--ok-t)' : 'var(--ink)'}">${x.a > 0 ? '+' : '−'}${Math.abs(x.a).toLocaleString('ru')} ₽</b></div>`).join('')}</div>` : '<p class="sub">Пока начислений нет.</p>'}
    </div></div>`);
  $('#back').onclick = () => proHome(); $('#binv').onclick = () => copyRefText();
  $('#bpay').onclick = async () => { if (!(await confirm2(`Списать ${BAL_PRO} ₽ с баланса и продлить PRO на 31 день?`, 'Оплатить', false))) return;
    const r = await fetch('/api/auth?a=paybalance', { method: 'POST' }); const j = await r.json().catch(() => ({}));
    if (r.ok) { track('balance_pay', {}, false); toast('PRO продлен'); await getMe(true); balanceScreen(); } else toast(j.error || 'Не получилось'); };
}

// выбор даты (и времени для консультации) в шторке; возвращает метку времени или null
function datePick(title, t0, withTime) {
  return new Promise(res => { const d0 = new Date(t0), pad = n => String(n).padStart(2, '0');
    const dv = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}`, tv = withTime ? `${pad(d0.getHours() || 10)}:${pad(d0.getMinutes())}` : '';
    const d = document.createElement('div'); d.className = 'sheet';
    // быстрые варианты: одно касание вместо прокрутки календаря
    const t0d = new Date(); t0d.setHours(0, 0, 0, 0); const iso = t => { const x = new Date(t); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
    const quick = withTime ? [[1, 'Завтра'], [3, 'Через 3 дня'], [7, 'Через неделю'], [14, 'Через 2 недели']] : [[14, '2 недели'], [28, '4 недели'], [42, '6 недель'], [56, '8 недель']];
    d.innerHTML = `<div><h2>${title}</h2><div class="row" style="flex-wrap:wrap;gap:8px;margin-top:var(--s3)">${quick.map(([n, l]) => `<button class="pill" data-qd="${n}">${l}</button>`).join('')}</div>
      ${withTime ? `<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:8px">${['09:00', '12:00', '15:00', '18:00'].map(x => `<button class="pill" data-qt="${x}">${x}</button>`).join('')}</div>` : ''}
      <input type="date" id="dpd" class="field" value="${dv}" style="margin-top:var(--s3)">${withTime ? `<input type="time" id="dpt" class="field" value="${tv}" style="margin-top:8px">` : ''}
      <button class="btn" id="dpok" style="margin-top:var(--s4)">Сохранить</button><button class="btn ghost" id="dpx" style="margin-top:8px">Отмена</button></div>`;
    document.body.appendChild(d); const close = v => { d.remove(); res(v); };
    d.onclick = e => { if (e.target === d) close(null); }; d.querySelector('#dpx').onclick = () => close(null);
    const mark = (sel, b) => d.querySelectorAll(sel).forEach(x => x.style.border = x === b ? '1.5px solid var(--ink)' : '');
    d.querySelectorAll('[data-qd]').forEach(b => b.onclick = () => { d.querySelector('#dpd').value = iso(t0d.getTime() + +b.dataset.qd * DAY); mark('[data-qd]', b); if (!withTime) d.querySelector('#dpok').click(); });
    d.querySelectorAll('[data-qt]').forEach(b => b.onclick = () => { d.querySelector('#dpt').value = b.dataset.qt; mark('[data-qt]', b); });
    d.querySelector('#dpok').onclick = () => { const v = d.querySelector('#dpd').value; if (!v) return; const [y, m, dd] = v.split('-').map(Number); let h = 10, mi = 0;
      if (withTime) { const tt = d.querySelector('#dpt').value || '10:00'; [h, mi] = tt.split(':').map(Number); } close(new Date(y, m - 1, dd, withTime ? h : 0, withTime ? mi : 0).getTime()); }; });
}
// приглашение на ретест в одно касание: ссылка с тем же протоколом, что в прошлый раз, и датой ретеста
async function retestInvite(c, last, date) {
  if (!(await canTrack(c))) return; date = date || (last && last.nextDate) || c.plannedRetest;
  const tpl = TEMPLATES.find(t => t[0] === (last && last.template)) || TEMPLATES[0]; let url;
  try { url = await inviteLink(c, tpl[2], date); } catch (e) { return toast('Не удалось создать ссылку: ' + e.message); }
  track('invite_sent', { c: 'retest' }, false);
  const soon = date && date - Date.now() > 2 * DAY;
  const text = `${c.name.split(' ')[0]}, здравствуйте! ${soon ? `${fmtDate(date)} повторим тест движения, чтобы увидеть изменения. Ссылка ниже, можно открыть в этот день` : 'Пора повторить тест движения, чтобы увидеть изменения'}. Это займет 2–4 минуты, результат сразу придет мне.`;
  let ok = false; if (navigator.share) { try { await navigator.share({ text, url }); ok = true; } catch (e) {} } else { await navigator.clipboard.writeText(text + ' ' + url).catch(() => {}); toast('Ссылка скопирована'); ok = true; }
  if (ok) { c.retestSent = Date.now(); await put('clients', c); }
  return ok;
}
/** Ретест в одной шторке: срок одним касанием и сразу ссылка клиенту. Возвращает true, если что-то изменилось. */
function retestSheet(c, last) {
  return new Promise(res => { const d = document.createElement('div'); d.className = 'sheet'; const rd0 = (last && last.nextDate) || c.plannedRetest || null;
    const t0 = new Date(); t0.setHours(0, 0, 0, 0); let t = rd0 || t0.getTime() + 28 * DAY, send = !c.retestSent || (rd0 && c.retestSent < rd0 - 45 * DAY);
    const pad = n => String(n).padStart(2, '0'), iso = x => { const y = new Date(x); return `${y.getFullYear()}-${pad(y.getMonth() + 1)}-${pad(y.getDate())}`; };
    const draw = () => { const n = Math.round((t - t0.getTime()) / DAY);
      d.innerHTML = `<div><h2>Повторный тест</h2><p class="sub" style="font-size:14px;margin-top:4px">${esc(c.name)}${c.retestSent ? ' · ссылка отправлена ' + fmtDate(c.retestSent) : ''}</p>
      <div class="row" style="flex-wrap:wrap;gap:8px;margin-top:12px">${[[14, '2 недели'], [28, '4 недели'], [42, '6 недель'], [56, '8 недель']].map(([k, l]) => `<button class="pill" data-n="${k}" style="border:1.5px solid ${n === k ? 'var(--ink)' : 'transparent'}">${l}</button>`).join('')}</div>
      <input type="date" id="rsd" class="field" value="${iso(t)}" style="margin-top:10px">
      <label class="row" style="gap:10px;margin-top:14px;font-size:15px;align-items:flex-start"><input type="checkbox" id="rss" style="width:20px;height:20px;flex:none" ${send ? 'checked' : ''}><span>Сразу отправить клиенту ссылку на тест<br><span class="sub" style="font-size:13px">В сообщении будет дата. Тест можно пройти в любой день, результат придет в карточку.</span></span></label>
      <button class="btn" id="rsok" style="margin-top:14px">${send ? 'Сохранить и отправить' : 'Сохранить'}</button>${rd0 ? '<button class="btn ghost" id="rsdel" style="margin-top:8px">Убрать дату</button>' : ''}<button class="btn ghost" id="rsx" style="margin-top:8px;border:0">Отмена</button></div>`;
      d.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { t = t0.getTime() + +b.dataset.n * DAY; draw(); });
      d.querySelector('#rsd').onchange = e => { const [y, m, dd] = e.target.value.split('-').map(Number); if (y) { t = new Date(y, m - 1, dd).getTime(); draw(); } };
      d.querySelector('#rss').onchange = e => { send = e.target.checked; draw(); };
      d.querySelector('#rsx').onclick = () => { d.remove(); res(false); }; d.addEventListener('bp-close', () => res(false));
      if (d.querySelector('#rsdel')) d.querySelector('#rsdel').onclick = async () => { if (last) { delete last.nextDate; last.retestSet = false; await put('assessments', last); } delete c.plannedRetest; await put('clients', c); syncReminders().catch(() => {}); d.remove(); res(true); };
      d.querySelector('#rsok').onclick = async () => { if (last) { last.nextDate = t; last.retestSet = true; last.draft = false; await put('assessments', last); } else { c.plannedRetest = t; await put('clients', c); }
        track('retest_set', { n: Math.round((t - Date.now()) / DAY), s: send ? 1 : 0 }, false); syncReminders().catch(() => {}); d.remove();
        if (send) await retestInvite(c, last, t); else toast('Ретест ' + fmtDate(t)); res(true); }; };
    d.onclick = e => { if (e.target === d) { d.remove(); res(false); } }; draw(); document.body.appendChild(d); });
}
// строка о напоминаниях под «Следующими шагами»
function remindLine() {
  const u = meSync(), on = localStorage.getItem('bp_ntf') !== '0';
  if (!on) return 'Напоминания выключены.';
  if (!isPro()) return 'Напоминания в Telegram входят в PRO.';
  return u && /^t_/.test(u.id) ? 'Бот напомнит в Telegram за день.' : 'Чтобы получать напоминания в Telegram, войдите через Telegram.';
}

// напоминание в календаре телефона: событие за 3 дня до ретеста и в день ретеста
function remind(c, date) {
  const p = n => String(n).padStart(2, '0'), d = t => { const x = new Date(t); return `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}T100000`; };
  const ev = (t, sum, uid2) => ['BEGIN:VEVENT', 'UID:' + uid2 + '@bodypassport', 'DTSTART:' + d(t), 'DURATION:PT15M', 'SUMMARY:' + sum, 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:' + sum, 'END:VALARM', 'END:VEVENT'];
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BodyPassport//RU', ...ev(date - 3 * DAY, `Через 3 дня повторный тест: ${c.name.replace(/[\r\n,;]/g, ' ')}`, c.id + '-3'), ...ev(date, `Повторный тест: ${c.name.replace(/[\r\n,;]/g, ' ')}`, c.id + '-0'), 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'retest.ics'; a.click();
}

// ---------- новая оценка: протокол, боль, камера ----------

// ---------- быстрый старт оценки: только имя, остальное потом ----------
async function quickStart() {
  const clients = (await all('clients')).filter(c => !c.demo), asses = await all('assessments');
  const last = id => Math.max(0, ...asses.filter(a => a.clientId === id).map(a => a.date));
  const recent = clients.sort((x, y) => (last(y.id) || y.created) - (last(x.id) || x.created)).slice(0, 3);
  let tpl = favTpl(), picked = null, pz = null, pzv = 5, pzs = null;
  const stepsW = n => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'шаг' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'шага' : 'шагов');
  go(`<div class="scr fade"><div class="top-bar"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div class="t"><b>Новая оценка</b></div></div>
   <div class="pad" style="display:flex;flex-direction:column;gap:var(--s3);margin-top:var(--s2)">
    <input id="nm" class="field" placeholder="Имя клиента" autocomplete="off" aria-label="Имя клиента">
    ${recent.length ? `<div class="row" style="flex-wrap:wrap;gap:8px">${recent.map(c => `<button class="pill" data-c="${c.id}">${esc(c.name)}</button>`).join('')}${clients.length > 3 ? '<button class="pill" id="morec">Ещё…</button>' : ''}</div>` : ''}
    <div class="eyebrow" style="margin-top:var(--s3)">Цель</div>
    <div id="goals">${(() => { const lab = t => { const r = rowsOf(t[2]); return `<label class="row" style="min-height:60px;cursor:pointer" data-t="${t[0]}"><input type="radio" name="tpl" class="check" style="width:20px;height:20px" ${t === tpl ? 'checked' : ''}><b style="flex:1;font-size:15px">${t[1]}</b><span class="step-n">${stepsW(r.length)} · ${mins(SETUP_SEC + secs(r))} мин</span></label>`; };
      return `<div class="group">${TEMPLATES.filter(t => !t[3]).map(lab).join('')}</div><details class="acc" style="margin-top:8px"${tpl[3] ? ' open' : ''}><summary style="font-weight:600;font-size:15px">По жалобе</summary><div class="group" style="margin-top:6px">${TEMPLATES.filter(t => t[3]).map(lab).join('')}</div></details>`; })()}</div>
    <div class="eyebrow" style="margin-top:var(--s3)">Боль сейчас</div>
    <div class="card" style="padding:12px 14px"><div class="row" style="flex-wrap:wrap;gap:6px" id="pz">${[['', 'Нет'], ...PAIN].map(([k, n]) => `<button class="pill" data-pz="${k}">${n}</button>`).join('')}</div>
      <div id="pzd" hidden><div class="row" style="margin-top:12px;gap:10px"><input type="range" min="0" max="10" value="5" id="pzv" style="flex:1;accent-color:var(--ink)" aria-label="Боль от 0 до 10"><b class="num" id="pzn" style="width:44px;text-align:right">5/10</b></div><div id="pzw" style="font-size:13px;color:var(--sub);margin-top:2px">${painWord(5)}</div><div style="font-size:12px;color:var(--sub);margin-top:4px;line-height:1.4">${PAIN_SCALE}</div>
      <div class="seg" style="margin-top:10px">${[['LEFT', 'Слева'], ['RIGHT', 'Справа'], ['BOTH', 'С двух']].map(([k, n]) => `<button data-pzs="${k}">${n}</button>`).join('')}</div></div></div>
    <button class="row-link" id="adv" style="color:var(--focus);font-weight:600"><span>Моя гипотеза, камера, шаги</span>${ic('chevron-right', 's')}</button>
   </div><div class="dock"><button class="btn" id="go" disabled>Начать · ${mins(SETUP_SEC + secs(rowsOf(tpl[2])))} мин</button></div></div>`);
  $('#back').onclick = () => proHome();
  const nm = $('#nm'), go2 = $('#go');
  const sync = () => { go2.disabled = !(picked || nm.value.trim()); go2.textContent = `Начать · ${mins(SETUP_SEC + secs(rowsOf(tpl[2])))} мин`; };
  nm.oninput = () => { picked = null; document.querySelectorAll('[data-c]').forEach(x => x.classList.remove('on')); sync(); };
  nm.onkeydown = e => { if (e.key === 'Enter' && !go2.disabled) go2.click(); };
  document.querySelectorAll('[data-c]').forEach(el => el.onclick = () => { picked = el.dataset.c; nm.value = ''; document.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === el)); sync(); });
  if ($('#morec')) $('#morec').onclick = () => pickClient('Клиент', clients, c => { picked = c.id; nm.value = c.name; sync(); });
  document.querySelectorAll('#goals [data-t]').forEach(el => el.onchange = () => { tpl = TEMPLATES.find(t => t[0] === el.dataset.t); sync(); });
  // боль одной строкой: зона, 0–10 и сторона; без нее «Было → стало» не покажет главного для клиента
  const pzSet = k => { pz = k || null; document.querySelectorAll('[data-pz]').forEach(x => x.classList.toggle('on', x.dataset.pz === (k || ''))); $('#pzd').hidden = !pz; };
  document.querySelectorAll('[data-pz]').forEach(b => b.onclick = () => pzSet(b.dataset.pz));
  $('#pzv').oninput = e => { pzv = +e.target.value; $('#pzn').textContent = pzv + '/10'; $('#pzw').textContent = painWord(pzv); };
  document.querySelectorAll('[data-pzs]').forEach(b => b.onclick = () => { pzs = pzs === b.dataset.pzs ? null : b.dataset.pzs; document.querySelectorAll('[data-pzs]').forEach(x => x.classList.toggle('on', x.dataset.pzs === pzs)); });
  const painOpts = () => pz ? { pain: { [pz]: pzv }, painSide: pzs } : {};
  // клиент из поля создается один раз (gate — единственное место про тариф), потом сразу камера
  const client = async () => { if (picked) return picked; const n = nm.value.trim().slice(0, 80);
    const c = { id: uid(), created: Date.now(), name: n, first: n.split(' ')[0], last: n.split(' ').slice(1).join(' '), dob: '', sex: '', height: '', leg: 'R', hand: 'R', activity: '', complaints: '', notes: '' };
    await put('clients', c); picked = c.id; return c.id; };
  go2.onclick = async () => { const id = await client(); if (id) newAssessment(id, null, { tpl, autostart: true, ...painOpts() }); };
  $('#adv').onclick = async () => { if (!picked && !nm.value.trim()) { nm.focus(); return toast('Сначала имя клиента'); } const id = await client(); if (id) newAssessment(id, null, { tpl, ...painOpts() }); };
  if (!recent.length) nm.focus();
}

async function newAssessment(clientId, retestOf, opts = {}) {
  if (!needPro()) return;
  const c = await get('clients', clientId); const prev = retestOf ? await get('assessments', retestOf) : null;
  let tpl = prev ? TEMPLATES.find(t => t[0] === prev.template) || ['custom', prev.templateName || 'Свой', prev.protocol] : opts.tpl || favTpl(); let units = prev ? prev.protocol : tpl[2]; const pain = { ...(opts.pain || {}) }; const pre = {}; let expect = '', painSide = opts.painSide || (prev && prev.painSide) || null;
  const draw = () => { const rows = rowsOf(units);
    const session = prev && prev.template === 'posture' && Date.now() - prev.date < 12 * 3600e3; // массаж: «после сеанса» в тот же день
    const goalBtn = t => { const r = rowsOf(t[2]); return `<button class="list-item" data-t="${t[0]}" style="background:var(--surface);text-align:left;font:inherit;color:inherit;border:1.5px solid ${tpl[0] === t[0] ? 'var(--ink)' : 'transparent'}"><div style="flex:1"><b style="font-size:16px">${t[1]}</b><div style="font-size:13px;color:var(--sub)">${r.length} ${r.length === 1 ? 'шаг' : r.length < 5 ? 'шага' : 'шагов'} · ${mins(SETUP_SEC + secs(r))} мин</div></div>${tpl[0] === t[0] ? ic('check', 's') : ''}</button>`; };
    go(`<div class="scr fade"><div class="pad row" style="padding-top:8px"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div style="flex:1;min-width:0"><b style="font-size:18px">${session ? 'После сеанса' : prev ? 'Повторный тест' : 'Новая оценка'}</b><div style="font-size:13px;color:var(--sub)">${esc(c.name)}</div></div></div>
     <div class="pad" style="display:flex;flex-direction:column;gap:14px;padding-bottom:20px">
      ${prev ? `<div class="card row" style="font-size:14px;line-height:1.4;align-items:flex-start">${ic('info', 's')}<span>${session ? 'Тот же ракурс, что до сеанса.' : 'Тот же протокол, что ' + fmtDate(prev.date) + '.'} Поставьте телефон так же: подсказка в кадре покажет, ближе или дальше.</span></div>` : ''}
      ${prev ? '' : `<div><b>Цель</b><div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">${TEMPLATES.filter(t => !t[3]).map(goalBtn).join('')}</div><details class="acc" style="margin-top:8px"><summary style="font-weight:600">По жалобе</summary><div style="display:flex;flex-direction:column;gap:8px;margin-top:6px">${TEMPLATES.filter(t => t[3]).map(goalBtn).join('')}</div></details></div>`}
      <div><b>Моя гипотеза</b> <span class="sub" style="font-size:13px">необязательно</span><textarea id="expect" rows="2" placeholder="Что вы ожидаете увидеть по осмотру руками" class="field" style="margin-top:8px;height:auto;padding:12px 16px;font-size:15px">${esc(expect)}</textarea></div>
      <details class="card" ${prev && Object.values(prev.pain || {}).some(v => v > 0) ? 'open' : ''}><summary style="font-weight:600">Шаги, боль, камера${prev && Object.values(prev.pain || {}).some(v => v > 0) ? ' · отметьте боль сейчас' : ''}</summary>
        <div style="margin-top:10px">${stepList(units, pre)}</div>
        <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:10px">${Object.keys(UNITS).map(u => `<label style="display:flex;align-items:center;gap:6px;font-size:14px;background:var(--bg);border-radius:99px;padding:6px 12px"><input type="checkbox" data-u="${u}" ${units.includes(u) ? 'checked' : ''} ${u === 'stand' ? 'disabled' : ''}>${UNIT_NAMES[u]}</label>`).join('')}</div>
        <div style="margin-top:14px"><b style="font-size:14px">Сторона боли</b><div class="seg" style="margin-top:6px">${[['LEFT', 'Слева'], ['RIGHT', 'Справа'], ['BOTH', 'С двух'], ['', 'Нет']].map(([k, n]) => `<button data-ps="${k}" class="${(painSide || '') === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>
        <div style="margin-top:14px"><b style="font-size:14px">Боль сейчас, 0–10</b><div style="font-size:12px;color:var(--sub);margin-top:2px;line-height:1.4">${PAIN_SCALE}</div><div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">${PAIN.map(([k, n]) => `<div class="row" style="background:var(--bg);border-radius:12px;padding:6px 12px"><span style="width:110px;font-size:14px">${n}</span><input type="range" min="0" max="10" value="${pain[k] || 0}" data-p="${k}" style="flex:1;accent-color:var(--ink)"><b style="width:24px;text-align:right" id="pv_${k}">${pain[k] || 0}</b></div>`).join('')}</div></div>
        <div style="margin-top:14px"><b style="font-size:14px">Камера</b><div class="seg" style="margin-top:6px"><button id="c0" class="${cam.back ? '' : 'on'}">Фронтальная</button><button id="c1" class="${cam.back ? 'on' : ''}">Основная</button></div></div>
      </details>
     </div><div class="pad" style="padding-bottom:24px"><button class="btn" id="go">Начать · ${rows.length} ${rows.length === 1 ? 'шаг' : rows.length < 5 ? 'шага' : 'шагов'}, ${mins(SETUP_SEC + secs(rows))} мин</button></div></div>`);
    $('#back').onclick = () => clientCard(clientId); bindStepList(pre, draw);
    document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tpl = TEMPLATES.find(t => t[0] === b.dataset.t); units = tpl[2]; draw(); });
    document.querySelectorAll('[data-u]').forEach(b => b.onchange = () => { units = sortUnits(b.checked ? [...units, b.dataset.u] : units.filter(x => x !== b.dataset.u)); tpl = ['custom', 'Свой', units]; draw(); });
    document.querySelectorAll('[data-p]').forEach(r => r.oninput = () => { pain[r.dataset.p] = +r.value; $('#pv_' + r.dataset.p).textContent = r.value; });
    $('#expect').oninput = e => { expect = e.target.value; };
    document.querySelectorAll('[data-ps]').forEach(b => b.onclick = () => { painSide = b.dataset.ps || null; document.querySelectorAll('[data-ps]').forEach(x => x.classList.toggle('on', x === b)); });
    $('#c0').onclick = () => { cam.back = false; localStorage.setItem('bp_back', '0'); draw(); }; $('#c1').onclick = () => { cam.back = true; localStorage.setItem('bp_back', '1'); draw(); };
    $('#go').onclick = async () => { if (cameraBlocked()) return openInBrowserSheet(); useHit('tpl', tpl[0]); voice.unlock(); startMotion(); $('#go').textContent = 'Загружаю модель…';
      try { await initPose(); } catch (e) { toast('Не удалось загрузить модель: ' + e.message); return draw(); }
      track('assess_start', { n: units.length }, false); if (!localStorage.getItem('bp_first_test')) { localStorage.setItem('bp_first_test', String(Date.now())); track('first_test', null, false); }
      const r = await runProtocol(units, { target: prev && prev.setup, onCancel: () => clientCard(clientId), pre, specialist: true, repeat: !!prev }); if (!r) return;
      const a = { id: uid(), clientId, date: r.date, template: tpl[0], templateName: session ? 'После сеанса' : tpl[0] === 'posture' && !prev ? 'До сеанса' : tpl[1], protocol: r.protocol, snapshot: r.snapshot, side: r.side, moves: r.moves, quality: r.quality, setup: r.setup, ...(r.main ? { main: r.main } : {}), tech: r.tech || null, limits: r.limits || {}, pain, painSide, lumbarZone: LUMBAR[tpl[0]] || (prev && prev.lumbarZone) || null, hyp: {}, plan: null, note: '', expect: expect.trim().slice(0, 500), nextDate: r.date + 30 * DAY, prevId: prev ? prev.id : null, draft: true };
      await put('assessments', a); await put('poses', { assessmentId: a.id, poses: r.poses }); backupSoon(); track('assess_done', { n: units.length }, false); noteTest(); if (prev) track('retest_done', { n: Math.round((r.date - prev.date) / DAY) }, false); if (prev && r.date - prev.date <= 14 * DAY) track('retest_14d', null, false); if (prev) endTrialOnRetest(); await result(a.id);
      // анкета специалиста (BP-17): когда результат уже посмотрели, пока не ответил
      if (isBeta() && proSurveyDue()) setTimeout(() => { if ($('#rep') && !document.querySelector('.sheet')) proSurvey('test'); }, 25000); }; };
  draw(); if (opts.autostart) $('#go').click();
}

// ---------- вкладка «Гипотеза»: карточка мышцы обновляется на месте, без перерисовки экрана ----------
const hypList = (a, sp, top) => (top.length ? top : sp.filter(s => s.k !== 'OK').slice(0, 8)).concat(sp.filter(s => s.edited && s.k === 'OK' && !top.includes(s))).slice(0, 14);
const STATE4 = [['WEAK', 'Слабость'], ['HYPER', 'Перерастяж.'], ['SHORT', 'Укороч.'], ['OK', 'Норма']];
function confLine(sc) {
  if (!sc || sc.S == null) return '';
  const lab = sc.labels.filter(l => l !== 'PRELIMINARY').map(l => LABELS[l]).join(' · ');
  // по фокус-группе: балл на каждой карточке шумит и читается как «точность»; показываем только низкую уверенность и особые метки
  if (sc.band !== 'LOW' && !lab) return '';
  return `<button class="link" data-conf="${esc(sc.rule)}" style="min-height:32px;font-size:13px;font-weight:500;color:var(--sub);text-align:left">${sc.band === 'LOW' ? '<b style="color:var(--short-t)">Низкая уверенность</b>, проверьте руками' : 'Уверенность: ' + BAND_NAMES[sc.band]}${lab ? ' · ' + esc(lab) : ''}</button>`;
}
function hypCard(a, an, s, open, evid) {
  const m = C.muscles[s.id], obs = seen2(an, s), chk = a.check || {}, why = (a.hypWhy || {})[s.key], sc = scoreSpot(s, an.findings, evid);
  return `<div class="card" data-card="${s.key}"><b style="font-size:16px">${ntitle(s)}</b>
    <div class="why" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px;font-size:13px;color:var(--sub)">${s.edited ? `<span class="src">ПРАВКА</span><span>${why ? 'причина: ' + esc(why) : 'изменено специалистом'}</span>` : obs.length && !s.derived ? `<span class="src">ЗАМЕР</span><span>${esc(obs.map(x => x.replace(' (на границе нормы)', '')).join(' · '))}</span>${obs.some(x => /на границе нормы/.test(x)) ? '<span class="edge">на границе нормы</span>' : ''}` : `<span class="src hyp">ЦЕПЬ</span><span>${esc(s.byChain ? 'по цепи «' + s.byChain + '»' : 'вывод по связи мышц')}</span>`}</div>
    ${confLine(sc)}
    <div class="seg" style="margin-top:8px;border-radius:var(--r-sm)">${STATE4.map(([k, n]) => `<button data-k="${s.key}" data-s="${k}" class="${s.k === k ? 'on' : ''}" style="min-height:44px;padding:4px 2px;border-radius:var(--r-xs);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:12px"><span class="mark sm ${k}"></span>${n}</button>`).join('')}</div>
    ${m && m.proTest ? `<details style="margin-top:var(--s3);border-top:1px solid var(--line-2);padding-top:4px" ${open ? 'open' : ''}><summary class="row" style="font-size:14px;font-weight:600;color:var(--focus)"><span style="flex:1">Проверьте руками${chk[s.key] === 'yes' ? ' · подтвердилось' : chk[s.key] === 'no' ? ' · не подтвердилось' : ''}</span>${ic('chevron-down', 's')}</summary>
      ${m.parts ? `<p class="sub" style="font-size:13px;margin-top:4px">Входят: ${m.parts}</p>` : ''}<p style="font-size:14px;line-height:1.45;margin-top:4px">${m.proTest}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--s2);margin-top:10px"><button class="btn${chk[s.key] === 'yes' ? '' : ' line'}" data-chk="${s.key}" data-v="yes" style="height:48px;border-radius:var(--r-sm);font-size:15px">Подтвердилось</button><button class="btn${chk[s.key] === 'no' ? '' : ' line'}" data-chk="${s.key}" data-v="no" style="height:48px;border-radius:var(--r-sm);font-size:15px">Не подтвердилось</button></div></details>` : ''}</div>`;
}
// причина правки обязательна (ТЗ v2.1, раздел 6): быстрый выбор или свой текст
const WHY = ['Пальпация', 'Мышечный тест', 'Жалобы и анамнез', 'Визуальная оценка'];
let lastWhy = '';
function whySheet(text) {
  return new Promise(res => { const d = document.createElement('div'); d.className = 'sheet';
    d.innerHTML = `<div><h2>Почему меняете?</h2><p class="sub" style="font-size:14px;margin-top:6px">${esc(text)}. Нажмите причину, она сохранится в журнале правок и в карточке.</p>
      <div class="row" style="flex-wrap:wrap;gap:8px;margin-top:var(--s4)">${WHY.map(w => `<button class="pill" data-w="${w}" style="min-height:44px">${w}</button>`).join('')}</div>
      <input class="field" id="wt" placeholder="Или своими словами" maxlength="140" style="margin-top:var(--s3);height:48px">
      <button class="btn" id="wok" style="margin-top:var(--s4)">Сохранить правку</button><button class="btn ghost" id="wx" style="margin-top:var(--s2)">Отмена</button></div>`;
    document.body.appendChild(d); let pick = '';
    const done = v => { d.remove(); res(v); }; d.addEventListener('bp-close', () => res(null));
    // готовая причина сохраняется одним касанием; последняя причина подсвечена и подставляется кнопкой «Сохранить»
    pick = lastWhy; d.querySelectorAll('[data-w]').forEach(b => { b.classList.toggle('on', b.dataset.w === lastWhy); b.onclick = () => { lastWhy = b.dataset.w; done(b.dataset.w); }; });
    d.querySelector('#wok').onclick = () => { const t = (d.querySelector('#wt').value.trim() || pick).slice(0, 140); if (!t) { d.querySelector('#wt').focus(); return toast('Выберите причину'); } lastWhy = t; done(t); };
    d.querySelector('#wx').onclick = () => done(null); d.onclick = e => { if (e.target === d) done(null); }; });
}
async function logOverride(a, key, from, to, why) {
  a.overrides = [...(a.overrides || []), { key, from, to, why, t: Date.now() }].slice(-100);
  const log = (await meta('overrideLog')) || []; log.push({ a: a.id, key, from, to, why, t: Date.now() }); await setMeta('overrideLog', log.slice(-1000));
}
// разбивка уверенности: из чего сложился балл
function confSheet(sc, back) {
  const d = document.createElement('div'); d.className = 'sheet'; const p = n => String(n).replace('.', ',');
  d.innerHTML = `<div><div class="eyebrow">Уверенность вывода</div><h2 style="margin-top:6px">${esc(RULE_NAMES[sc.rule] || sc.rule)}</h2>
    <div class="group" style="margin-top:var(--s4)">
      <div class="row" style="min-height:56px"><span style="flex:1">Опыт специалиста ×0,50</span><b class="num">${sc.eExp == null ? 'не задан' : p(sc.parts.exp)}</b></div>
      <div class="row" style="min-height:56px"><span style="flex:1">Исследования ×0,35<small style="display:block;font-size:12px;color:var(--sub)">${esc(sc.source)}</small></span><b class="num">${p(sc.parts.res)}</b></div>
      <div class="row" style="min-height:56px"><span style="flex:1">Замер ×0,15<small style="display:block;font-size:12px;color:var(--sub)">до проверки повторяемости не больше половины веса</small></span><b class="num">${p(sc.parts.data)}</b></div>
      <div class="row" style="min-height:56px"><b style="flex:1">Итого · ${BAND_NAMES[sc.band]}</b><b class="num">${p(sc.S)}</b></div></div>
    ${sc.labels.length ? `<p style="font-size:13px;color:var(--short-t);margin-top:var(--s3)">${sc.labels.map(l => esc(LABELS[l])).join('. ')}.</p>` : ''}
    <p class="sub" style="font-size:13px;margin-top:var(--s3)">Высокая уверенность невозможна без исследований: опыт и замер вместе дают не больше средней.</p>
    <button class="btn line" id="cfe" style="margin-top:var(--s4)">Мои проверки: что подтверждается</button><button class="btn" id="cfx" style="margin-top:var(--s2)">Понятно</button></div>`;
  document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); };
  d.querySelector('#cfx').onclick = () => d.remove(); d.querySelector('#cfe').onclick = () => { d.remove(); experienceScreen(back); };
}
// опыт специалиста по признакам считается сам: как часто он подтверждает выводы каждого правила руками («Подтверждаю», «Убрать», своя правка).
// Раньше проценты нужно было угадывать вручную, это было непонятно. От 3 проверок признак получает личную долю подтверждений (сглаженную).
async function myExperience() { const st = {}, dir = k => k === 'WEAK' ? -1 : k === 'OK' ? 0 : 1;
  for (const a of await all('assessments')) { const keys = new Set([...Object.keys(a.check || {}), ...Object.keys(a.hyp || {})]); if (!keys.size) continue;
    let an; try { an = analyze(a, C); } catch (e) { continue; } const raw = spots(an);
    for (const key of keys) { const [id, side] = key.split(':'), app = raw.find(x => x.key === key); const chk = (a.check || {})[key], ed = (a.hyp || {})[key];
      const v = chk === 'yes' ? 1 : chk === 'no' ? -1 : ed && app && app.k !== 'OK' ? (dir(ed) === dir(app.k) ? 1 : -1) : 0; if (!v) continue;
      for (const f of an.findings) if (f.muscles.some(m => m.id === id && (m.side === side || m.side === 'BOTH'))) { const o = st[f.rule.id] = st[f.rule.id] || { agree: 0, disagree: 0 }; if (v > 0) o.agree++; else o.disagree++; } } }
  const prob = {}; for (const [r, o] of Object.entries(st)) if (o.agree + o.disagree >= 3) prob[r] = (o.agree + 1) / (o.agree + o.disagree + 2);
  return { stats: st, prob }; }
async function experienceScreen(back) {
  const { stats } = await myExperience(), rows = Object.entries(stats).sort((x, y) => (y[1].agree + y[1].disagree) - (x[1].agree + x[1].disagree));
  go(`<div class="scr fade"><div class="top-bar"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div class="t"><b>Мои проверки</b><small>как часто подтверждаются выводы</small></div></div>
   <div class="pad" style="padding-bottom:var(--s5)"><p class="sub" style="font-size:14px;line-height:1.4;margin:var(--s2) 0 var(--s4)">Считается само по вашим отметкам «Подтверждаю», «Убрать» и правкам мышц. Признаки, которые вы часто подтверждаете, приложение показывает увереннее, часто убираемые осторожнее. Работает от 3 проверок признака.</p>
    ${rows.length ? `<div class="group">${rows.map(([id, o]) => { const n = o.agree + o.disagree, pct = Math.round(o.agree / n * 100);
      return `<div class="row" style="min-height:56px;gap:8px"><span style="flex:1;font-size:15px;line-height:1.3">${esc(RULE_NAMES[id] || id)}<small style="display:block;font-size:12px;color:var(--sub)">подтвердили ${o.agree} из ${n}${n < 3 ? ' · пока мало проверок' : ''}</small></span><b class="num" style="color:${pct >= 60 ? 'var(--ok-t,#15803D)' : pct < 40 ? 'var(--over-t)' : 'var(--text)'}">${pct}%</b></div>`; }).join('')}</div>`
      : '<div class="card">Пока нет ваших проверок. Отмечайте «Подтверждаю» или «Убрать» у гипотез в разборе, и здесь появится статистика.</div>'}</div></div>`);
  $('#back').onclick = () => (back || proHome)();
}

// ---------- результат: измерено, гипотеза, назначение ----------
function proSpots(a) {
  const base = applyMain(spots(analyze(a, C)), a.main);
  return base.map(s => { const o = a.hyp && a.hyp[s.key]; if (!o) return s; const st = STATES.find(x => x[0] === o); return { ...s, k: o, tone: st[2], derived: false, edited: true }; });
}
// на схеме только главное: мышцы, подтвержденные специалистом, иначе самые выраженные гипотезы. Остальное серым, без шума.
const byTone = (x, y) => Math.abs(y.tone) - Math.abs(x.tone);
const LEGEND = `<div class="row" style="justify-content:center;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:13px;color:var(--sub)">${[['SHORT', 'гипертонус →←'], ['HYPER', 'перерастяжение ←→'], ['WEAK', 'слабая']].map(([k, t]) => `<span class="row" style="gap:6px"><span class="mark sm ${k}"></span>${t}</span>`).join('')}</div>`;
// Единый источник «над чем работаем»: одно и то же в решении, на всех схемах (карточка, итог, 3D), в отчете и в упражнениях.
// По каждому состоянию (укрепить, растянуть, расслабить) до двух мышц, как в строках решения.
function focusOf(a, sp = proSpots(a)) { const conf = a.check || {};
  const decided = sp.filter(s => s.k !== 'OK' && (conf[s.key] === 'yes' || s.edited)).sort(byTone);
  const top = sp.filter(s => s.k !== 'OK' && conf[s.key] !== 'no' && (!s.derived || s.edited || s.byChain)).sort(byTone);
  // решения специалиста показываем все (до 12): это его вывод, а не черновик; без решений — тот же список, что видит клиент (mainOf)
  const base = decided.length ? decided : top, items = decided.length ? ['WEAK', 'SHORT', 'HYPER'].flatMap(k => decided.filter(s => s.k === k && !s.ambiguous).slice(0, 12)) : a.main ? fromMain(sp, a.main).filter(x => conf[x.key] !== 'no' && x.k !== 'OK') : mainOf(sp, conf);
  // упражнения: сначала по одному на каждую строку решения, потом остальные
  const lead = ['WEAK', 'SHORT', 'HYPER'].map(k => items.find(s => s.k === k)).filter(Boolean);
  return { base, decided, items, keys: new Set(items.map(s => s.key)), planSpots: [...lead, ...items.filter(s => !lead.includes(s))] }; }
const mainKeys = (a, sp) => focusOf(a, sp).keys;
const onlyKeys = (sp, keys) => sp.map(x => keys.has(x.key) ? x : { ...x, k: 'OK', tone: 0 });
export async function result(aid, view = 'measured') {
  // назначение теперь внизу «Итога»: старые ссылки на вкладку ведут туда же и прокручивают к нему
  const toPlan = view === 'plan'; if (toPlan) view = 'measured';
  if (RES_A && RES_A.id === aid && $('#pt')) await savePlan(RES_A); // перерисовка не теряет набранный комментарий
  const a = await get('assessments', aid); if (!a) return proHome();
  if (a.template === 'quick') return import('./quick.js').then(m => m.quickResult(aid)); RES_A = a; const c = await get('clients', a.clientId); setBodySex(sexOf(c));
  // ретест: что изменилось с прошлого теста, прямо в «Итоге» (3 самых заметных сдвига и боль)
  const pv = a.prevId ? await get('assessments', a.prevId) : null; let deltaCard = '';
  if (pv) { const cmp = comparable(pv, a), ds = deltas(pv, a).filter(x => x.state !== 'same').sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 3);
    const pz = PAIN.filter(([z]) => (pv.pain || {})[z] > 0 || (a.pain || {})[z] > 0), r1 = v => Math.round(v * 10) / 10;
    deltaCard = `<div class="card" style="padding:12px 14px"><div class="row"><div class="eyebrow" style="flex:1">С прошлого теста · ${fmtDate(pv.date)}</div><button class="link" id="dcmp" style="font-size:13px">Было → стало</button></div>
      ${ds.length ? ds.map(x => `<div class="row" style="margin-top:8px;font-size:14px;gap:8px"><span style="flex:1">${esc(x.n)}</span><span class="sub">${r1(x.was)} → ${r1(x.now)}${esc(x.u || '')}</span><b style="color:${x.state === 'better' ? 'var(--ok-t)' : 'var(--over-t)'};width:62px;text-align:right">${x.state === 'better' ? 'лучше' : 'хуже'}</b></div>`).join('') : '<div style="font-size:14px;margin-top:8px">Замеры в пределах погрешности, заметных изменений нет</div>'}
      ${pz.length ? `<div style="font-size:14px;margin-top:8px"><span class="sub">Боль:</span> ${pz.map(([z, n]) => `${n} ${(pv.pain || {})[z] || 0} → ${(a.pain || {})[z] || 0}`).join(' · ')}</div>` : ''}
      ${cmp.ok ? '' : `<div style="font-size:12px;color:var(--short-t);margin-top:8px">${cmp.setupOk ? 'Съемка в одном из тестов хуже 60 из 100' : 'Телефон стоял на другом расстоянии'}: сравнение приблизительное</div>`}</div>`; }
  const an = analyze(a, C); const sp = proSpots(a); const evid = (await myExperience()).prob; const top = sp.filter(s => s.k !== 'OK' && (!s.derived || s.edited || s.byChain)).sort((x, y) => Math.abs(y.tone) - Math.abs(x.tone));
  const q = Object.entries(a.quality || {}); const qa = q.length ? Math.round(q.reduce((x, [, v]) => x + v, 0) / q.length) : null;
  const facts = an.findings.slice(0, 3);
  const tab = (k, t) => `<button class="${view === k ? 'on' : ''}" data-v="${k}">${t}</button>`;
  let body = '';
  // номер факта = номер точки на фигуре; число крупно, «на границе нормы» показываем
  const spotOf = f => sp.find(s => f.muscles.some(m => m.id === s.id && (m.side === s.side || m.side === 'BOTH')) && !s.derived);
  const numOf = t => String(t).match(/(\d+(?:[.,]\d+)?)\s*(°|%)/);
  const plainObs = t => { const m = numOf(t); return String(t).replace(' (на границе нормы)', '').replace(m ? m[0] : '§§', '').replace(/\s+на\s*$/, '').replace(/\s+на\s+(в|при)\s/, ' $1 ').replace(/\s{2,}/g, ' ').trim(); };
  const numLabels = facts.map((f, i) => { const s = spotOf(f); return s ? { key: s.key, n: i + 1, title: '', sub: '', color: '#0B1B3B' } : null; }).filter(Boolean);
  const hasBack = numLabels.some(l => sp.find(s => s.key === l.key).back);
  let dock = '';
  if (view === 'measured') { const conf = a.check || {};
    // на «Итоге» одна главная гипотеза (меньше 60 слов), остальные во вкладке «Гипотеза»
    const hypAll = top.filter(s => !s.edited && conf[s.key] !== 'yes'), hypTop = hypAll.slice(0, 1), hypMore = hypAll.length - hypTop.length;
    const decided = sp.filter(s => s.k !== 'OK' && (conf[s.key] === 'yes' || s.edited)).sort((x, y) => Math.abs(y.tone) - Math.abs(x.tone));
    const isBefore = a.template === 'posture' && !a.prevId;
    body = `
    ${qa != null && qa < 60 ? `<div class="card" style="border:1px solid var(--over-t);padding:12px 14px;font-size:14px;line-height:1.4"><span class="edge">Съемка ${qa} из 100</span> Мало света, тело не целиком в кадре или телефон качался. Слабые находки скрыты, остальное приблизительно. Лучше переснять.</div>` : ''}
    ${deltaCard}
    <div class="card"><div class="row" style="align-items:flex-start;gap:var(--s4)">
      <div style="width:92px;flex:none"><div class="seg" style="margin-bottom:6px;${hasBack ? '' : 'display:none'}"><button id="mf" class="on" style="min-height:32px;padding:0;font-size:12px">Пер.</button><button id="mb2" style="min-height:32px;padding:0;font-size:12px">Зад</button></div><canvas id="heat" style="width:92px;display:block"></canvas></div>
      <div style="flex:1;min-width:0"><span class="src">ЗАМЕР</span>${facts.length ? facts.map((f, i) => { const m = numOf(f.observed); return `<div class="mrow" style="margin-top:12px"><i>${i + 1}</i><span>${esc(plainObs(f.observed))}${/на границе нормы/.test(f.observed) ? ' <span class="edge">граница</span>' : ''}</span>${m ? `<b>${m[1]}${m[2]}</b>` : ''}</div>`; }).join('') + '<p style="font-size:11px;color:var(--faint);margin-top:10px">Одна камера: точность угла около ±5°</p>' : '<p class="sub" style="margin-top:8px;font-size:14px">Существенных отклонений нет</p>'}</div></div></div>
    ${hypTop.map(s => { const by = facts.map((f, i) => f.muscles.some(m => m.id === s.id) ? i + 1 : 0).filter(Boolean);
      return `<div class="hyp-card"><div class="eyebrow" style="color:var(--src-hyp)">Гипотеза${by.length ? ' · по ' + by.join(' и ') : ''}</div>
      <div class="row" style="margin-top:10px;align-items:flex-start"><span class="mark ${s.k}" style="margin-top:4px"></span><div style="font-size:16px;line-height:1.35">Вероятно: <b>${C.muscles[s.id].name} ${s.side === 'RIGHT' ? 'справа' : 'слева'}</b> · ${toneText(s, 0).toLowerCase()}</div></div>
      ${sideClash(a, s) ? '<div style="font-size:13px;color:var(--short-t);margin-top:8px">Боль с другой стороны: проверьте обе стороны руками</div>' : ''}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--s2);margin-top:var(--s3)"><button class="btn${conf[s.key] === 'yes' ? '' : ' line'}" data-chk="${s.key}" data-v="yes" style="height:48px;border-radius:var(--r-sm);font-size:15px">${conf[s.key] === 'yes' ? ic('check', 's') + 'Подтверждено' : 'Подтверждаю'}</button><button class="btn line" data-chk="${s.key}" data-v="no" style="height:48px;border-radius:var(--r-sm);font-size:15px">${conf[s.key] === 'no' ? 'Убрано' : 'Убрать'}</button></div>
      <button class="link" id="tohyp">${hypMore > 0 && hypMore < 10 ? `Проверка руками и ещё ${hypMore} ${hypMore === 1 ? 'гипотеза' : hypMore < 5 ? 'гипотезы' : 'гипотез'}` : 'Проверка руками и все гипотезы'}</button></div>`; }).join('')}
    ${cnsScore(a) ? `<div class="card">${cnsScoreCard(a)}${isBeta() ? `<details class="acc" style="margin-top:12px"><summary style="font-weight:600;min-height:40px">Подробно (бета): почему, развесовка, что делать</summary><div style="margin-top:8px">${cnsDetail(a, an.findings, sp, proSpots({ ...a, vns: null, touch: null }))}</div></details>` : ''}</div>` : ''}
    <div><div class="eyebrow" style="color:${decided.length ? 'var(--ink)' : 'var(--short-t)'}">${decided.length ? 'Решение специалиста' : 'Решение · черновик'}</div><div style="margin-top:8px">${verdictCard(focusOf(a, sp).items, an.findings, undefined, facts.map(f => f.observed.replace(' (на границе нормы)', '')))}</div>${(a.plan && a.plan.ex && a.plan.ex.length) ? `<button class="link" id="toplan">Назначение: ${a.plan.ex.length} упр.</button>` : '<button class="link" id="mkplan">Собрать упражнения по решению</button>'}</div>
    <div class="card" style="padding:12px 14px"><div class="eyebrow">Заметка к визиту</div><textarea id="vnote" rows="2" maxlength="1000" placeholder="Что нашли руками, что сказал клиент. Видите только вы" style="width:100%;margin-top:8px;border:0;background:transparent;font:15px Manrope;resize:vertical;color:var(--text)">${esc(a.note || '')}</textarea></div>
    ${isBefore ? `<button class="btn line" id="after">${ic('camera', 's')}После сеанса: снять снова</button>` : ''}
    <details class="card"><summary style="font-weight:600">Подробнее: запись, качество, все показатели</summary><div style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
    <button class="btn line" id="mv" style="height:48px">${ic('play', 's')}Запись движения</button>
    ${''}
    ${a.expect ? `<div class="group" style="padding:var(--s4)"><div class="eyebrow">Ваше ожидание до теста</div><p style="font-size:15px;line-height:1.45;margin-top:6px">${esc(a.expect)}</p>
      <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">${[['yes', 'Совпало'], ['part', 'Частично'], ['no', 'Не совпало']].map(([k, n]) => `<button class="pill ${a.expectMatch === k ? 'on' : ''}" data-em="${k}">${n}</button>`).join('')}</div></div>` : ''}
    ${q.length ? `<div class="group" style="padding:var(--s4)"><div class="eyebrow">Качество съемки${qa != null ? ' · ' + qa + ' из 100' : ''}</div>${q.map(([k, v]) => `<div class="row" style="margin-top:8px;font-size:14px"><span style="flex:1">${esc(QNAMES[k] || k)}</span><b class="num" style="color:${v < 60 ? 'var(--over-t)' : 'var(--text)'}">${esc(v)}${v < 60 ? ' · не для строгого сравнения' : ''}</b></div>`).join('')}</div>` : ''}
    ${a.limits && Object.keys(a.limits).length ? `<div class="group" style="padding:var(--s4)"><div class="eyebrow" style="color:var(--short-t)">Не смог выполнить</div>${Object.entries(a.limits).map(([u, l]) => `<div style="margin-top:8px;font-size:14px"><b>${esc(UNIT_NAMES[u] || u)}</b>: ${esc([...(l.reasons || []), l.level, l.side && l.side !== 'BOTH' ? (l.side === 'LEFT' ? 'слева' : 'справа') : ''].filter(Boolean).join(', ').toLowerCase())}${l.alt ? ' · сделан вариант с опорой' : ''}</div>`).join('')}</div>` : ''}
    ${Object.values(a.pain || {}).some(v => v > 0) ? `<div class="group" style="padding:var(--s4)"><div class="eyebrow">Боль до теста${a.painSide ? ' · ' + ({ LEFT: 'слева', RIGHT: 'справа', BOTH: 'с двух сторон' })[a.painSide] : ''}${a.lumbarZone ? ' · поясница: ' + ({ LOW: 'низ', MID: 'середина', UPPER: 'верх' })[a.lumbarZone] : ''}</div>${PAIN.filter(([k]) => a.pain[k] > 0).map(([k, n]) => `<div class="row" style="margin-top:6px"><span style="flex:1">${n}</span><b class="num">${a.pain[k]} / 10</b></div>`).join('')}</div>` : ''}
    <details class="group" style="padding:var(--s2) var(--s4)"><summary style="font-weight:600">Все показатели</summary>${Object.entries(an.f).filter(([k, v]) => typeof v === 'number' && !k.startsWith('const')).map(([k, v]) => { const mt = METRICS.find(x => x[0] === k); return `<div class="row" style="font-size:13px;margin-top:4px"><span style="flex:1;${mt ? '' : 'font:500 12px var(--mono);'}color:var(--sub)">${mt ? mt[1] : k}</span><b class="num">${fmt(v)}${mt ? mt[2] : ''}</b></div>`; }).join('')}</details></div></details>`;
    dock = `<div class="dock bar"><button class="btn line" id="rt" style="width:56px;flex:none;padding:0" aria-label="${a.nextDate && a.retestSet ? 'Ретест ' + fmtDate(a.nextDate) + ' назначен' : 'Ретест через 30 дней'}">${ic(a.nextDate && a.retestSet ? 'check' : 'rotate-ccw')}</button><button class="btn" id="send">Отправить клиенту</button></div>`; }
  if (view === 'hyp') { const chk = a.check || {}, list = hypList(a, sp, top);
    const testable = list.filter(s => C.muscles[s.id] && C.muscles[s.id].proTest);
    body = `
    <div class="card" style="padding:12px 8px"><div class="seg" style="margin:0 4px"><button id="hf" class="on">Спереди</button><button id="hb">Сзади</button>${device.webgl2 ? '<button id="h3" style="display:none">3D</button>' : ''}</div>
      <div id="hvis" style="width:100%;max-width:360px;margin:8px auto 0"><canvas id="heat" style="width:100%;display:block"></canvas></div>
      <div id="hz" class="row" style="display:none;gap:6px;flex-wrap:wrap;justify-content:center;margin:8px 8px 0">${[['all', 'Всё тело'], ['head', 'Шея'], ['shoulders', 'Плечи'], ['back', 'Спина'], ['pelvis', 'Таз'], ['knees', 'Колени'], ['feet', 'Стопы']].map(([z, n]) => `<button class="pill" data-z="${z}">${n}</button>`).join('')}</div>${LEGEND}${TONE_HELP()}</div>
    <details class="card" id="hdet" style="padding:14px 16px"${HYPOPEN ? ' open' : ''}><summary style="font-weight:600;cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px"><span style="flex:1">Проверка руками · ${list.length} ${list.length % 10 === 1 && list.length % 100 !== 11 ? 'мышца' : [2, 3, 4].includes(list.length % 10) && ![12, 13, 14].includes(list.length % 100) ? 'мышцы' : 'мышц'}</span>${ic('chevron-down', 's')}</summary>
      <p class="sub" style="font-size:13px;margin-top:6px">Черновик по замеру. В отчет пойдёт ваша версия.</p>
      <div id="hlist" style="display:flex;flex-direction:column;gap:var(--s3);margin-top:var(--s3)">${list.map((s, i) => hypCard(a, an, s, i === list.findIndex(x => C.muscles[x.id] && C.muscles[x.id].proTest && !chk[x.key]), evid)).join('')}</div></details>`;
    dock = `<div class="dock bar"><div style="flex:1;font-size:14px;align-self:center">Проверено руками <b class="num" id="hcnt">${testable.filter(s => chk[s.key] || s.edited).length} из ${testable.length}</b></div><button class="btn line" id="addm" style="width:auto;padding:0 18px">${ic('plus', 's')}Мышца</button></div>`; }
  if (view === 'measured') { const pl = a.plan || { ex: plan(focusOf(a, sp).planSpots), text: '' }; const recs = aiRecsOn() || localStorage.getItem('bp_ai_hints') === '1' ? muscleRecs(a) : [];
    body += `<h2 id="planh" style="font-size:20px;margin-top:var(--s4)">Назначение</h2><div class="card"><div class="row"><div class="eyebrow" style="flex:1">Рекомендации по мышцам</div>${recs.length ? '<button class="pill" id="addall" style="font-size:12px">Добавить все</button>' : '<button class="pill" id="aihints" style="font-size:12px">Показать справочные подсказки</button>'}</div>${recs.length ? '' : '<p class="sub" style="font-size:13px;margin-top:8px">Сессия под руководством специалиста: автоматические назначения выключены, решение за вами.</p>'}
      ${recs.length ? recs.map((r, i) => `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line-2)"><div class="row"><i class="bar" style="background:${TONE_HEX[r.s.k]};height:22px"></i><b style="flex:1;font-size:15px">${r.head}</b>${r.all.length ? `<button class="pill" data-add="${i}" style="font-size:12px">Добавить</button>` : ''}</div>
        ${r.out.map(([h, t]) => `<div style="font-size:14px;margin-top:6px;line-height:1.4"><b>${h}:</b> ${t}</div>`).join('')}</div>`).join('') : '<p class="sub" style="margin-top:8px">Значимых отклонений нет.</p>'}</div>
    <div class="card"><div class="eyebrow">Упражнения</div><input id="exq" class="field" type="search" placeholder="Найти упражнение или мышцу" style="margin-top:8px;height:44px" aria-label="Поиск упражнения">${Object.values(C.exercises).filter(e => !e.id.endsWith('_right') || pl.ex.includes(e.id)).sort((x, y) => (pl.ex.includes(y.id) - pl.ex.includes(x.id)) || x.title.localeCompare(y.title)).map(e => `<label class="row" data-exq="${esc([e.title, e.goal, e.category].filter(Boolean).join(' ').toLowerCase())}"${pl.ex.includes(e.id) ? '' : ' hidden'} style="margin-top:8px;font-size:15px"><input type="checkbox" data-e="${e.id}" ${pl.ex.includes(e.id) ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--ink)">${exThumbBtn(e, 'width:56px;height:42px')}<span style="flex:1">${e.title.split(' (')[0]}${e.id.endsWith('_right') ? ' (правая)' : e.id.endsWith('_left') ? ' (левая)' : ''}</span><span style="font-size:12px;color:var(--sub)">${e.dose || ''}</span></label>`).join('')}<button class="link" id="exall" style="margin-top:10px;font-size:14px">Показать все упражнения</button></div>
      <div class="card"><div class="eyebrow">Комментарий для клиента</div><textarea id="pt" rows="4" class="field" style="margin-top:8px;height:auto;padding:12px 16px;font-size:15px">${esc(pl.text)}</textarea><button class="btn line" id="dict" style="height:48px;margin-top:8px">${ic('mic', 's')}Надиктовать</button></div>
      <div class="card row"><span style="flex:1">Повторный тест</span><input type="date" id="nd" value="${Number.isFinite(+a.nextDate) && +a.nextDate > 0 ? new Date(+a.nextDate).toISOString().slice(0, 10) : ''}" class="field" style="width:auto;height:48px;padding:0 10px;font-size:15px"></div>`; }
  go(`<div class="scr fade"><div class="top-bar"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div class="t"><b>${esc(c.name)}</b><small>${esc(a.templateName)} · ${fmtDate(a.date)}${qa != null ? ' · качество ' + qa : ''}</small></div>
      <button class="round" id="rep" aria-label="Отчет клиенту">${ic('file-text')}</button>${a.prevId ? `<button class="round" id="cmp" aria-label="Было → стало">${ic('arrow-right-left')}</button>` : ''}<button class="link" id="fin" style="padding:0 8px">${a.draft ? 'Сохранить' : 'Готово'}</button></div>
    <div class="pad" style="margin-top:var(--s2)"><div class="seg">${tab('measured', 'Итог')}${tab('hyp', 'Визуализация')}</div></div>
    <div class="pad" style="display:flex;flex-direction:column;gap:var(--s3);margin-top:var(--s3);padding-bottom:var(--s5)">${body}</div>${dock}</div>`);
  document.querySelectorAll('[data-v]').forEach(b => b.onclick = async () => { await savePlan(a); result(aid, b.dataset.v); });
  if ($('#rc')) $('#rc').onclick = async () => { $('#rc').textContent = 'Считаю…'; await recalc(a); const y = scrollY; await result(aid, view); scrollTo(0, y); };
  if (view === 'measured') { let bk = numLabels.filter(l => sp.find(x => x.key === l.key).back).length > numLabels.length / 2, first = !REVEALED.has(aid); REVEALED.add(aid); const lab = [false, true].flatMap(b => top.filter(s => s.back === b).slice(0, 3)).map(s => ({ key: s.key, title: (SHORT[s.id] || C.muscles[s.id].name) + (s.side === 'RIGHT' ? ' · П' : ' · Л'), sub: toneText(s, 0).toLowerCase(), color: TONE_HEX[s.k], text: TONE_TEXT_HEX[s.k] }));
    const focus = onlyKeys(sp, mainKeys(a, sp)); const dh = () => drawHeat($('#heat'), focus, bk, null, numLabels, { reveal: first }); dh(); first = false; if (bk) { $('#mb2').classList.add('on'); $('#mf').classList.remove('on'); }
    $('#mf').onclick = () => { bk = false; $('#mf').classList.add('on'); $('#mb2').classList.remove('on'); dh(); }; $('#mb2').onclick = () => { bk = true; $('#mb2').classList.add('on'); $('#mf').classList.remove('on'); dh(); };
    if ($('#tohyp')) $('#tohyp').onclick = () => { HYPOPEN = true; result(aid, 'hyp'); };
    if ($('#toplan')) $('#toplan').onclick = () => $('#planh').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if ($('#mkplan')) $('#mkplan').onclick = async () => { await savePlan(a); a.plan = a.plan || { ex: [], text: '' }; a.plan.ex = [...new Set([...a.plan.ex, ...muscleRecs(a).flatMap(r => r.all)])].slice(0, 8); await put('assessments', a); result(aid, 'plan'); };
    if ($('#after')) $('#after').onclick = async () => { a.draft = false; await put('assessments', a); newAssessment(a.clientId, a.id); };
    $('#send').onclick = async () => { track('report_sent'); await savePlan(a); a.draft = false; await put('assessments', a); report(aid); };
    $('#rt').onclick = async () => { const c0 = await get('clients', a.clientId); if (!c0 || !(await retestSheet(c0, a)) || !a.nextDate) return; $('#rt').innerHTML = ic('check'); $('#rt').setAttribute('aria-label', 'Ретест ' + fmtDate(a.nextDate) + ' назначен'); }; }
  if ($('#mv')) $('#mv').onclick = async () => { const pp = await get('poses', aid); motionViewer(pp && pp.poses, a.setup, () => result(aid), `${c.name} · ${fmtDate(a.date)}`); };
  $('#back').onclick = async () => { await savePlan(a); clientCard(a.clientId); };
  $('#rep').onclick = async () => { await savePlan(a); a.draft = false; await put('assessments', a); report(aid); };
  if ($('#dcmp')) $('#dcmp').onclick = () => $('#cmp') ? $('#cmp').click() : compare(a.prevId, aid);
  if ($('#cmp')) $('#cmp').onclick = async () => { await savePlan(a); a.draft = false; await put('assessments', a); compare(a.prevId, aid); };
  $('#fin').onclick = async () => { await savePlan(a); a.draft = false; await put('assessments', a); clientCard(a.clientId); };
  if ($('#vnote')) { let tm = 0; $('#vnote').oninput = e => { clearTimeout(tm); tm = setTimeout(async () => { a.note = e.target.value.slice(0, 1000); await put('assessments', a); }, 600); }; }
  document.querySelectorAll('[data-em]').forEach(btn => btn.onclick = async () => { a.expectMatch = a.expectMatch === btn.dataset.em ? null : btn.dataset.em; await put('assessments', a); const y = scrollY; await result(aid, view); scrollTo(0, y); });
  if (view === 'measured') document.querySelectorAll('[data-chk]').forEach(btn => btn.onclick = async () => { a.check = a.check || {}; const k = btn.dataset.chk;
    a.check[k] = a.check[k] === btn.dataset.v ? undefined : btn.dataset.v; if (!a.check[k]) delete a.check[k];
    if (btn.dataset.v === 'no' && a.check[k]) { const from = (sp.find(x => x.key === k) || {}).k; a.hyp = a.hyp || {}; a.hyp[k] = 'OK'; a.hypWhy = { ...(a.hypWhy || {}), [k]: 'не подтвердилось руками' }; await logOverride(a, k, from, 'OK', 'не подтвердилось руками'); } // в отчет как норма, в журнал правок с причиной
    if (btn.dataset.v === 'yes' && a.hyp && a.hyp[k] === 'OK') delete a.hyp[k];
    await put('assessments', a); const y = scrollY; await result(aid, view); scrollTo(0, y); });
  if (view === 'hyp') { let back = false; const lab = [false, true].flatMap(b => top.filter(s => s.back === b).slice(0, 4)).map(s => ({ key: s.key, title: (SHORT[s.id] || C.muscles[s.id].name) + (s.side === 'RIGHT' ? ' · П' : ' · Л'), sub: toneText(s, 0).toLowerCase(), color: TONE_HEX[s.k], text: TONE_TEXT_HEX[s.k] }));
    // гипотеза: видны только мышцы из списка ниже (до 5) и те, что специалист отметил сам
    const hk = () => { const all = proSpots(a); return new Set([...mainKeys(a, all), ...all.filter(x => x.edited).map(x => x.key)]); };
    let v3 = null, mode3 = false, cur = onlyKeys(sp, hk());
    const draw2 = () => { if (mode3) { if (v3) v3.turn(back); return; } drawHeat($('#heat'), cur, back, null, lab); }; draw2();
    $('#hf').onclick = async () => { if (mode3) await $('#h3').onclick(); back = false; $('#hf').classList.add('on'); $('#hb').classList.remove('on'); draw2(); }; $('#hb').onclick = async () => { if (mode3) await $('#h3').onclick(); back = true; $('#hb').classList.add('on'); $('#hf').classList.remove('on'); draw2(); };
    // 3D-модель с той же картой (с правками специалиста); касание мышцы прокручивает к ее карточке
    if ($('#h3')) $('#h3').onclick = async () => { mode3 = !mode3; HYP3D = mode3; $('#hf').classList.toggle('on', !back); $('#hb').classList.toggle('on', back); $('#hz').style.display = mode3 ? 'flex' : 'none';
      if (!mode3) { if (v3) v3.dispose(); v3 = null; $('#hvis').style.height = ''; $('#hvis').innerHTML = '<canvas id="heat" style="width:100%;display:block"></canvas>'; draw2(); return; }
      $('#hvis').style.height = '380px'; try { v3 = await body3D($('#hvis'), cur, key => muscleInfo(key, proSpots(a), analyze(a, C), { pro: true }), { arrows: true, onTurn: b => { back = b; $('#hf').classList.toggle('on', !b); $('#hb').classList.toggle('on', b); } }); }
      catch (e) { toast('3D не загрузилось, показываю схему'); mode3 = false; $('#hz').style.display = 'none'; $('#hvis').style.height = ''; $('#hvis').innerHTML = '<canvas id="heat" style="width:100%;display:block"></canvas>'; return draw2(); }
      v3.turn(back); document.querySelectorAll('[data-z]').forEach(b => b.onclick = () => v3.focus(b.dataset.z)); };
    // визуализация: реалистичная 3D-модель по умолчанию (точные границы мышц); без WebGL остается схема
    if ($('#h3')) $('#h3').click();
    $('#hf').onclick = () => { back = false; $('#hf').classList.add('on'); $('#hb').classList.remove('on'); if (mode3 && v3) v3.turn(false); else draw2(); };
    $('#hb').onclick = () => { back = true; $('#hb').classList.add('on'); $('#hf').classList.remove('on'); if (mode3 && v3) v3.turn(true); else draw2(); };
    if ($('#hdet')) $('#hdet').ontoggle = e => { HYPOPEN = e.target.open; };
    // правка на месте: перерисовываются только карточка, схема или 3D и счетчик
    const refresh = key => { const all = proSpots(a); cur = onlyKeys(all, hk()); const s = all.find(x => x.key === key);
      const el = document.querySelector(`[data-card="${key}"]`); if (el && s) { const open = el.querySelector('details') && el.querySelector('details').open; el.outerHTML = hypCard(a, an, s, open, evid); bindCard(document.querySelector(`[data-card="${key}"]`)); }
      if (mode3 && v3) v3.update(cur); else if ($('#heat')) drawHeat($('#heat'), cur, back, null, lab);
      const list = hypList(a, cur, top), testable = list.filter(x => C.muscles[x.id] && C.muscles[x.id].proTest), chk = a.check || {}; $('#hcnt').textContent = `${testable.filter(x => chk[x.key] || x.edited).length} из ${testable.length}`; };
    const bindCard = el => {
      el.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => { const key = b.dataset.k, to = b.dataset.s, s = cur.find(x => x.key === key), from = s ? s.k : null; if (to === from) return;
        const why = await whySheet(`${ntitle(s)} → ${STATE4.find(x => x[0] === to)[1].toLowerCase()}`); if (!why) return;
        a.hyp = a.hyp || {}; a.hyp[key] = to; a.hypWhy = { ...(a.hypWhy || {}), [key]: why }; await logOverride(a, key, from, to, why); await put('assessments', a); refresh(key); });
      el.querySelectorAll('[data-chk]').forEach(btn => btn.onclick = async () => { a.check = a.check || {}; const k = btn.dataset.chk;
        a.check[k] = a.check[k] === btn.dataset.v ? undefined : btn.dataset.v; if (!a.check[k]) delete a.check[k];
        if (btn.dataset.v === 'no' && a.check[k]) { a.hyp = a.hyp || {}; a.hyp[k] = 'OK'; a.hypWhy = { ...(a.hypWhy || {}), [k]: 'не подтвердилось руками' }; } // не подтвердилось руками: в отчет как норма
        if (btn.dataset.v === 'yes' && a.hyp && a.hyp[k] === 'OK') delete a.hyp[k];
        await put('assessments', a); refresh(k); });
      el.querySelectorAll('[data-conf]').forEach(b => b.onclick = () => { const s = cur.find(x => x.key === el.dataset.card); confSheet(scoreSpot(s, an.findings, evid), () => result(aid, 'hyp')); }); };
    document.querySelectorAll('[data-card]').forEach(bindCard);
    $('#addm').onclick = () => { const d = document.createElement('div'); d.className = 'sheet';
      d.innerHTML = `<div><h2>Добавить мышцу</h2>
        <select id="mm" class="field" style="margin-top:12px;padding:0 10px">${(() => { const all = Object.entries(C.muscles).sort((x, y) => (x[1].zone || '').localeCompare(y[1].zone || '')), fav = byUse('mus', all, x => x[0]).filter(x => (useGet().mus || {})[x[0]] >= 2).slice(0, 6);
          return (fav.length ? `<optgroup label="Часто отмечаете">${fav.map(([id, m]) => `<option value="${id}">${m.name}</option>`).join('')}</optgroup><optgroup label="Все мышцы">` : '') + all.map(([id, m]) => `<option value="${id}">${m.zone || m.name} — ${m.name}</option>`).join('') + (fav.length ? '</optgroup>' : ''); })()}</select>
        <div class="seg" style="margin-top:10px"><button id="sl" class="on">Левая</button><button id="sr">Правая</button></div>
        <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">${STATES.filter(x => x[0] !== 'OK').map(([k, n], i) => `<button class="pill" data-ns="${k}" style="border:1.5px solid ${i ? 'transparent' : 'var(--ink)'}">${n}</button>`).join('')}</div>
        <button class="btn" id="ma" style="margin-top:14px">Добавить</button><button class="btn ghost" id="mx" style="margin-top:8px;border:0">Отмена</button></div>`;
      document.body.appendChild(d); let side = 'LEFT', st = 'HYPER';
      d.querySelector('#sl').onclick = () => { side = 'LEFT'; d.querySelector('#sl').classList.add('on'); d.querySelector('#sr').classList.remove('on'); };
      d.querySelector('#sr').onclick = () => { side = 'RIGHT'; d.querySelector('#sr').classList.add('on'); d.querySelector('#sl').classList.remove('on'); };
      d.querySelectorAll('[data-ns]').forEach(b => b.onclick = () => { st = b.dataset.ns; d.querySelectorAll('[data-ns]').forEach(x => x.style.borderColor = x === b ? 'var(--ink)' : 'transparent'); });
      d.querySelector('#mx').onclick = () => d.remove();
      d.querySelector('#ma').onclick = async () => { a.hyp = a.hyp || {}; useHit('mus', d.querySelector('#mm').value); a.hyp[d.querySelector('#mm').value + ':' + side] = st; await put('assessments', a); d.remove(); result(aid, 'hyp'); }; }; }
  if (toPlan && $('#planh')) $('#planh').scrollIntoView({ block: 'start' });
  if (view === 'measured') { $('#dict').onclick = () => dictate($('#pt'), $('#dict'));
    // в списке видны только выбранные упражнения; остальные находятся поиском или кнопкой «Показать все»
    let exAll = false; const exShow = () => { const q = $('#exq').value.trim().toLowerCase(); document.querySelectorAll('[data-exq]').forEach(l => { const on = l.querySelector('input').checked; l.hidden = q ? !l.dataset.exq.includes(q) : !(exAll || on); }); $('#exall').textContent = exAll ? 'Только выбранные' : 'Показать все упражнения'; };
    wireEx3d(document, id => C.exercises[id], { fail: toast }); $('#exq').oninput = exShow; $('#exall').onclick = () => { exAll = !exAll; exShow(); };
    const recs = muscleRecs(a); const addIds = async list => { await savePlan(a); a.plan = a.plan || { ex: [], text: '' }; a.plan.ex = [...new Set([...a.plan.ex, ...list])]; await put('assessments', a); const y = scrollY; await result(aid, 'plan'); scrollTo(0, y); };
    document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addIds(recs[+b.dataset.add].all));
    if ($('#addall')) $('#addall').onclick = () => addIds(recs.flatMap(r => r.all));
    if ($('#aihints')) $('#aihints').onclick = () => { localStorage.setItem('bp_ai_hints', '1'); result(aid, view); }; }
}
/** Пересчет по сохраненной записи скелета; исходный расчет хранится, чтобы можно было вернуться. Повторное нажатие возвращает исходный. */
async function recalc(a) {
  if (a.recalc && a.orig) { Object.assign(a, a.orig); delete a.orig; delete a.recalc; await put('assessments', a); return; }
  const pp = await get('poses', a.id), poses = (pp && pp.poses) || {}; const W = (a.setup && a.setup.w) || 720, H = (a.setup && a.setup.h) || 1280;
  const frames = k => { const pk = poses[k]; if (!pk || !pk.n) return []; const fr = unpack(pk, W, H).map(f => ({ t: f.t, p: f.p.map(l => ({ x: l.x, y: l.y, visibility: l.v })) }));
    const w = unpackWorld(pk); if (w) fr.forEach((f, i) => { f.w = w[i]; }); return fr; };
  const r = recompute(a, frames); a.orig = { snapshot: a.snapshot, side: a.side, moves: a.moves }; Object.assign(a, r); a.recalc = Date.now(); await put('assessments', a);
}
/** Рекомендации по конкретным мышцам: что отпустить, что включить, чем закрепить. Из правок специалиста и черновика. */
function muscleRecs(a) {
  const sp = proSpots(a).filter(s => s.k !== 'OK' && (!s.derived || s.edited || s.byChain)).sort((x, y) => Math.abs(y.tone) - Math.abs(x.tone)).slice(0, 8);
  const sideW = s => s.side === 'RIGHT' ? 'справа' : 'слева', sk = s => s.side === 'RIGHT' ? 'right' : 'left';
  const ids = (l, s) => (l || []).map(x => x.replace('{s}', sk(s))).filter(x => C.exercises[x]);
  const exT = id => { const t = C.exercises[id].title, m = /\((левая|правая) сторона\)/.exec(t); return t.split(' (')[0] + (m ? (m[1] === 'левая' ? ', слева' : ', справа') : ''); };
  return sp.map(s => { const m = C.muscles[s.id], state = s.k === 'WEAK' ? 'слабая' : s.k === 'SHORT' ? 'гипертонус' : 'перерастяжение (МФР и растяжка запрещены)', out = [];
    if (s.k === 'WEAK') { const subs = ((m.plan && m.plan.subs) || []).map(x => C.muscles[x]).filter(Boolean);
      const rel = ids(m.plan && m.plan.release, s), iso = ids((m.plan && m.plan.isolate) || m.activate, s).filter(x => !rel.includes(x)), integ = ids(m.plan && m.plan.integrate, s).filter(x => !rel.includes(x) && !iso.includes(x));
      if (subs.length || rel.length) out.push(['Отпустить', `${subs.map(x => x.name.toLowerCase()).join(', ') || 'перехватывающие мышцы'}${rel.length ? ': ' + rel.map(exT).join(', ') : ''}`, rel]);
      if (iso.length) out.push(['Включить отдельно', iso.map(exT).join(', '), iso]);
      if (integ.length) out.push(['Закрепить в движении', integ.map(exT).join(', '), integ]); }
    else { const rel = ids(releaseFor(m, s.k, x => C.exercises[x]), s), ant = m.antagonist && C.muscles[m.antagonist];
      if (m.massage && massageAllowed(s.k)) out.push(['Самомассаж' + (m.tool ? ' (' + m.tool + ')' : ''), m.massage, []]);
      if (rel.length) out.push([s.k === 'HYPER' ? 'Мягкая изометрия' : 'Растянуть', rel.map(exT).join(', '), rel]);
      const act = ant ? ids(((ant.plan && ant.plan.isolate) || []).concat(ant.activate || []), s).filter(x => !rel.includes(x)).slice(0, 1) : [];
      if (act.length) out.push([`Включить антагонист: ${ant.name.toLowerCase()}`, act.map(exT).join(', '), act]); }
    return { s, head: `${m.name} ${sideW(s)}: ${state}`, out, all: [...new Set(out.flatMap(x => x[2]))] }; });
}

async function savePlan(a) {
  if ($('#pt')) { a.plan = { ex: [...document.querySelectorAll('[data-e]:checked')].map(x => x.dataset.e), text: $('#pt').value.trim() }; const d = $('#nd').value; if (d) a.nextDate = new Date(d + 'T10:00').getTime(); await put('assessments', a); }
}

// ---------- резервная копия ----------
// копия кабинета: в ней жалобы и боль клиентов, поэтому только зашифрованная паролем (PBKDF2 + AES-GCM, ключ не покидает телефон)
const te = new TextEncoder(), td = new TextDecoder();
const toB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function pwKey(pw, salt) { const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
async function seal2(obj, pw) { const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await pwKey(pw, salt), te.encode(JSON.stringify(obj))));
  return { app: 'bodypassport-pro', v: 2, created: Date.now(), enc: { salt: toB64(salt), iv: toB64(iv), ct: toB64(ct) } }; }
async function open2(d, pw) { const k = await pwKey(pw, fromB64(d.enc.salt));
  return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(d.enc.iv) }, k, fromB64(d.enc.ct)))); }
function pwSheet(title, text, twice) {
  return new Promise(res => { const d = document.createElement('div'); d.className = 'sheet';
    d.innerHTML = `<div><h2>${title}</h2><p class="sub" style="font-size:14px;margin-top:6px">${text}</p>
      <input class="field" id="pw1" type="password" autocomplete="new-password" placeholder="Пароль, от 6 символов" style="margin-top:var(--s4);height:48px">
      ${twice ? '<input class="field" id="pw2" type="password" autocomplete="new-password" placeholder="Повторите пароль" style="margin-top:var(--s2);height:48px">' : ''}
      <p id="pwe" class="sub" style="font-size:13px;min-height:18px;margin-top:6px;color:var(--over-t)"></p>
      <button class="btn" id="pwok">${twice ? 'Зашифровать и сохранить' : 'Открыть копию'}</button><button class="btn ghost" id="pwx" style="margin-top:var(--s2)">Отмена</button></div>`;
    document.body.appendChild(d); const done = v => { d.remove(); res(v); }; d.addEventListener('bp-close', () => res(null)); setTimeout(() => d.querySelector('#pw1').focus(), 50);
    d.querySelector('#pwok').onclick = () => { const a = d.querySelector('#pw1').value, b = twice ? d.querySelector('#pw2').value : a;
      if (a.length < 6) return d.querySelector('#pwe').textContent = 'Нужно хотя бы 6 символов'; if (a !== b) return d.querySelector('#pwe').textContent = 'Пароли не совпадают'; done(a); };
    d.querySelector('#pwx').onclick = () => done(null); }); }
async function backup() {
  const pw = await pwSheet('Копия кабинета', 'В копии жалобы и боль клиентов, поэтому она шифруется паролем. Запишите пароль: без него копию не открыть, восстановить его нельзя.', true); if (!pw) return;
  toast('Шифрую…');
  const data = { app: 'bodypassport-pro', v: 1, created: Date.now(), clients: await all('clients'), assessments: await all('assessments'), poses: await all('poses'), meta: await all('meta') };
  const blob = new Blob([JSON.stringify(await seal2(data, pw))], { type: 'application/json' }); const name = `bodypassport-${new Date().toISOString().slice(0, 10)}.bpbackup`;
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Копия кабинета BodyPassport' }); } catch (e) { return; } }
  else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); }
  track('backup_done', { n: data.clients.length }, false); await setMeta('lastBackup', Date.now()); proHome();
}
const okRows = (rows, key) => Array.isArray(rows) && rows.every(x => x && typeof x === 'object' && typeof x[key] === 'string' && x[key].length < 100);
async function restore(file) {
  try { let d = JSON.parse(await file.text()); if (!d || d.app !== 'bodypassport-pro') throw new Error('Это не копия BodyPassport');
    if (d.enc) { const pw = await pwSheet('Открыть копию', 'Введите пароль, который задали при сохранении копии.'); if (!pw) return;
      try { d = await open2(d, pw); } catch (e) { throw new Error('Неверный пароль или файл поврежден'); } }
    if (!okRows(d.clients, 'id') || !okRows(d.assessments, 'id') || !okRows(d.poses || [], 'assessmentId') || !okRows(d.meta || [], 'k')) throw new Error('Файл поврежден');
    if (d.assessments.some(a => !d.clients.some(c => c.id === a.clientId))) throw new Error('В копии оценки без клиентов, файл поврежден');
    // снимок текущей базы перед восстановлением: «Отменить восстановление» в меню вернет как было
    const snap = { created: Date.now(), clients: await all('clients'), assessments: await all('assessments'), poses: await all('poses'), meta: await all('meta') };
    await snapSave(snap);
    const have = new Set((await all('meta')).map(m => m.k));
    for (const x of d.clients) await put('clients', x); for (const x of d.assessments) await put('assessments', x); for (const x of d.poses || []) await put('poses', x);
    for (const x of d.meta || []) if (!have.has(x.k)) await put('meta', x); // свои настройки (имя, контакт, специализация) не затираем
    track('restore_done', { n: d.clients.length }, false);
    toast(`Восстановлено клиентов: ${d.clients.length}, оценок: ${d.assessments.length}`); proHome(); }
  catch (e) { toast('Не удалось восстановить: ' + e.message); }
}
// подтверждение своей шторкой вместо системного confirm(), который выглядит как ошибка браузера
function confirm2(text, ok = 'Да', danger = true) {
  return new Promise(res => { const d = document.createElement('div'); d.className = 'sheet';
    d.innerHTML = `<div><h2 style="font-size:20px;line-height:1.3">${esc(text)}</h2><button class="btn" id="cfy" style="margin-top:var(--s5);${danger ? 'background:var(--over-t)' : ''}">${esc(ok)}</button><button class="btn ghost" id="cfn" style="margin-top:var(--s2)">Отмена</button></div>`;
    document.body.appendChild(d); const done = v => { d.remove(); res(v); }; d.addEventListener('bp-close', () => res(false));
    d.querySelector('#cfy').onclick = () => done(true); d.querySelector('#cfn').onclick = () => done(false); d.onclick = e => { if (e.target === d) done(false); }; }); }
// снимок в отдельной базе этого аккаунта
const snapName = () => nameFor() + '-snap';
async function snapSave(v) { const d = await openDb(snapName()); await new Promise((ok, no) => { const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').put({ k: 'snap', v }); t.oncomplete = ok; t.onerror = () => no(t.error); }); d.close(); }
async function snapLoad() { const d = await openDb(snapName()); const r = await new Promise(ok => { const q = d.transaction('meta').objectStore('meta').get('snap'); q.onsuccess = () => ok(q.result && q.result.v); q.onerror = () => ok(null); }); d.close(); return r; }
async function undoRestore() { const v = await snapLoad(); if (!v) return toast('Нечего отменять');
  if (!(await confirm2(`Вернуть кабинет как было ${fmtDate(v.created)}? Клиенты из копии, которых не было раньше, исчезнут.`))) return;
  const d = await db(); await new Promise((ok, no) => { const t = d.transaction(['clients', 'assessments', 'poses', 'meta'], 'readwrite');
    for (const st of ['clients', 'assessments', 'poses', 'meta']) { const o = t.objectStore(st); o.clear(); v[st].forEach(x => o.put(x)); } t.oncomplete = ok; t.onerror = () => no(t.error); });
  indexedDB.deleteDatabase(snapName()); toast('Вернул как было'); proHome(); }

// для автотестов
export const _pro = { all, put, get, del, db, needPro: () => needPro(), canTrack: c => canTrack(c), trialGate: (id, next) => trialGate(id, next), backup: () => backup(), meta: k => meta(k), uid: () => uid(), author: () => defaultAuthor(), fmtDate: t => fmtDate(t), unpack: (...a) => unpack(...a), normalize: (...a) => normalize(...a), phaseRep: (...a) => phaseRep(...a), clientCard: (...a) => clientCard(...a), calendarScreen: (...a) => calendarScreen(...a), result: (...a) => result(...a), compare: (...a) => compare(...a) };

// =================== Этап 2: «было → стало» и отчет клиенту ===================
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32], [27, 29], [28, 30]];
const b64u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
/** Распаковка записи скелета в кадры с точками в пикселях исходного кадра. */
function unpack(pk, w = 720, h = 1280) {
  if (!pk || !pk.n) return [];
  const t = new Float32Array(b64u8(pk.t).buffer), d = new Int16Array(b64u8(pk.d).buffer), out = [];
  for (let i = 0; i < pk.n; i++) { const p = []; for (let j = 0; j < 33; j++) { const o = i * 99 + j * 3; p.push({ x: d[o] / 10000 * w, y: d[o + 1] / 10000 * h, v: d[o + 2] / 10000 }); } out.push({ t: t[i], p }); }
  return out;
}
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const medn = a => { const v = a.filter(Number.isFinite).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : 0; };
/**
 * Приведение к одному виду: стопы в начале координат, рост в стойке = 1.
 * Опорная точка и масштаб берутся из первых кадров (человек стоит), поэтому не зависят от расстояния до камеры и места в кадре.
 */
function normalize(fr) {
  if (!fr.length) return fr;
  const head = f => Math.min(f.p[0].y, f.p[7].y, f.p[8].y);
  const first = fr.slice(0, Math.min(10, fr.length));
  const ox = medn(first.map(f => mid(f.p[27], f.p[28]).x)), oy = medn(first.map(f => mid(f.p[27], f.p[28]).y));
  const hgt = Math.max(1, medn(first.map(f => mid(f.p[27], f.p[28]).y - head(f))));
  return fr.map(f => ({ t: f.t, p: f.p.map(l => ({ x: (l.x - ox) / hgt, y: (l.y - oy) / hgt, v: l.v })) }));
}
/** Один повтор, разложенный на 60 фаз от верхней точки через нижнюю обратно: повторы с разной скоростью совпадают по фазе. */
function phaseRep(fr) {
  if (fr.length < 20) return fr;
  const y = fr.map(f => mid(f.p[23], f.p[24]).y), sm = y.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 2); j <= Math.min(y.length - 1, i + 2); j++) { s += y[j]; n++; } return s / n; });
  const base = medn(sm.slice(0, 8)), bottoms = [];
  for (let i = 2; i < sm.length - 2; i++) if (sm[i] >= sm[i - 1] && sm[i] >= sm[i + 1] && sm[i] - base > .04 && (!bottoms.length || i - bottoms.at(-1) > 15)) bottoms.push(i);
  if (!bottoms.length) return resample(fr, 60);
  const b = bottoms[Math.floor(bottoms.length / 2)];
  let s0 = b; while (s0 > 0 && sm[s0 - 1] <= sm[s0] + 1e-4) s0--; let s1 = b; while (s1 < sm.length - 1 && sm[s1 + 1] <= sm[s1] + 1e-4) s1++;
  return resample(fr.slice(s0, s1 + 1), 60);
}
function resample(fr, n) {
  if (fr.length < 2) return fr; const out = [];
  for (let k = 0; k < n; k++) { const x = k / (n - 1) * (fr.length - 1), i = Math.floor(x), f = x - i, a = fr[i], b = fr[Math.min(fr.length - 1, i + 1)];
    out.push({ t: k / (n - 1), p: a.p.map((l, j) => ({ x: l.x + (b.p[j].x - l.x) * f, y: l.y + (b.p[j].y - l.y) * f, v: Math.min(l.v, b.p[j].v) })) }); }
  return out;
}
const REP_TESTS = ['ohs_front', 'ohs_side', 'ohs_back', 'sls_r', 'sls_l'];
const prepTrack = (pk, a, key) => { const fr = normalize(unpack(pk, a.setup && a.setup.w, a.setup && a.setup.h)); return REP_TESTS.includes(key) ? phaseRep(fr) : resample(fr, 120); };

function drawPair(cv, ghost, cur, k, fixed) {
  // fixed: холст для видео с заданным размером (не на экране)
  const ctx = cv.getContext('2d'), dpr = fixed ? cv.width / 360 : devicePixelRatio, W = fixed ? cv.width : (cv.width = cv.clientWidth * dpr), H = fixed ? cv.height : (cv.height = cv.clientHeight * dpr);
  ctx.clearRect(0, 0, W, H); const sc = H / 1.32, ox = W / 2, oy = H * .9;
  const P = l => [ox + l.x * sc, oy + l.y * sc];
  ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(W, oy); ctx.stroke();
  const sk = (fr, color, width, dash) => { const f = fr[Math.min(fr.length - 1, Math.round(k * (fr.length - 1)))]; if (!f) return; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.setLineDash(dash);
    for (const [i, j] of BONES) { if (f.p[i].v < .3 || f.p[j].v < .3) continue; ctx.beginPath(); ctx.moveTo(...P(f.p[i])); ctx.lineTo(...P(f.p[j])); ctx.stroke(); }
    const h = P(f.p[0]); ctx.beginPath(); ctx.arc(h[0], h[1], sc * .045, 0, 7); ctx.stroke(); ctx.setLineDash([]); };
  sk(ghost, 'rgba(255,255,255,.3)', 3 * dpr, [4 * dpr, 5 * dpr]); sk(cur, '#D4F25A', 3.5 * dpr, []);
}

/** Видео «было → стало» для соцсетей и клиента: 10 с, вертикальное 720×1280, прошлый скелет пунктиром, сегодняшний ярко. */
async function pairVideo(ghost, cur, top, bottom, legend) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('телефон не умеет записывать видео');
  const W = 720, H = 1280, c = document.createElement('canvas'); c.width = W; c.height = H; const sub = document.createElement('canvas'); sub.width = 720; sub.height = 900;
  const x = c.getContext('2d'), mime = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(c.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 2.5e6 } : {}), parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data);
  const wrap = (t, y, size, color) => { x.fillStyle = color; x.font = `600 ${size}px system-ui,sans-serif`; x.textAlign = 'center'; let line = '', yy = y;
    for (const w of String(t).split(' ')) { if (x.measureText(line + w).width > W - 80 && line) { x.fillText(line.trim(), W / 2, yy); line = ''; yy += size * 1.25; } line += w + ' '; } x.fillText(line.trim(), W / 2, yy); };
  const frame = t => { x.fillStyle = '#0B1B3B'; x.fillRect(0, 0, W, H); wrap(top, 110, 44, '#fff');
    drawPair(sub, ghost, cur, (t / 3.3) % 1, true); x.drawImage(sub, 0, 190);
    x.font = '500 26px system-ui,sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText(legend[0], W / 2 - 150, 1130); x.fillStyle = '#D4F25A'; x.fillText(legend[1], W / 2 + 150, 1130);
    if (bottom) wrap(bottom, 1185, 32, '#D4F25A'); x.fillStyle = 'rgba(255,255,255,.4)'; x.font = '500 22px system-ui,sans-serif'; x.fillText('BodyPassport', W / 2, H - 28); };
  frame(0); rec.start(500); const t0 = performance.now();
  await new Promise(res => { const step = () => { const t = (performance.now() - t0) / 1000; frame(t); if (t < 10) requestAnimationFrame(step); else res(); }; step(); });
  await new Promise(res => { rec.onstop = res; rec.stop(); });
  return new Blob(parts, { type: (mime || 'video/webm').split(';')[0] });
}

// пороги «существенного изменения»: меньше — это погрешность съемки (до собственной валидации — консервативные значения).
// Колено внутрь: минимальное обнаружимое изменение 2D-угла 7,5–8,9° (Munro 2011, doi:10.1123/jsr.21.1.7), берем 8°
const METRICS = [['sq_depth', 'Глубина приседа (сгибание колен)', '°', 8, true], ['valgus_max', 'Колено внутрь в приседе', '°', 8], ['sls_valgus_r', 'Колено внутрь, правая нога', '°', 8], ['sls_valgus_l', 'Колено внутрь, левая нога', '°', 8],
  ['sls_drop_r', 'Провал таза, на правой', '°', 2.5], ['sls_drop_l', 'Провал таза, на левой', '°', 2.5], ['sq_shift', 'Сдвиг таза в приседе', '', .12], ['sq_lean', 'Наклон корпуса в приседе', '°', 5],
  ['sq_arms', 'Руки падают вперед', '°', 6], ['oh_reach', 'Руки вверх: не хватает до вертикали', '°', 8], ['shoulder_shift', 'Плечи впереди таза (сбоку)', '', .02], ['knee_hyper', 'Переразгибание колен', '°', 3], ['shoulder_tilt', 'Перекос плеч', '°', 2], ['pelvic_tilt', 'Перекос таза', '°', 2], ['head_forward', 'Голова вперед', '°', 4],
  ['asym_delt', 'Разница рук в стороны', '°', 6], ['asym_bend', 'Разница наклонов', '°', 5], ['asym_calf', 'Разница икр', '%', 15], ['asym_quad', 'Разница глубины на одной ноге', '°', 8], ['femur_tibia', 'Пропорции: бедро / голень (учтены в наклоне корпуса)', '', .1]];
// сторона гипотезы не совпала со стороной боли: частая ловушка при компенсации, специалисту стоит проверить обе
const sideClash = (a, s) => (a.painSide === 'LEFT' || a.painSide === 'RIGHT') && (s.side === 'LEFT' || s.side === 'RIGHT') && s.side !== a.painSide;
// можно ли честно сравнивать два теста: та же постановка (рост в кадре ±10%) и среднее качество съемки не ниже 60
function comparable(pa, ca) {
  const qa = x => { const v = Object.values(x.quality || {}); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 100; };
  const bf0 = pa.setup && pa.setup.bodyFrac, bf1 = ca.setup && ca.setup.bodyFrac, setupOk = !(bf0 > 0 && bf1 > 0) || Math.abs(bf1 - bf0) / bf0 <= .1;
  return { setupOk, qualityOk: Math.min(qa(pa), qa(ca)) >= 60, ok: setupOk && Math.min(qa(pa), qa(ca)) >= 60 };
}
function deltas(pa, ca) {
  const f0 = analyze(pa, C).f, f1 = analyze(ca, C).f;
  return METRICS.filter(([k]) => Number.isFinite(f0[k]) && Number.isFinite(f1[k])).map(([k, n, u, thr, up]) => { const was = Math.abs(f0[k]), now = Math.abs(f1[k]), d = now - was;
    return { k, n, u, was, now, d, state: Math.abs(d) < thr ? 'same' : (up ? d > 0 : d < 0) ? 'better' : 'worse' }; });
}

export async function compare(prevId, curId) {
  { const pa = await get('assessments', prevId), ca = await get('assessments', curId); const same = pa && ca && Math.abs(ca.date - pa.date) < 12 * 3600e3;
    // Free: «было → стало» последних двух тестов клиента и до/после одного сеанса; более ранние сравнения в PRO
    const lastTwo = ca ? (await byClient(ca.clientId)).slice(-2).map(x => x.id) : [];
    if (!same && !(lastTwo.includes(prevId) && lastTwo.includes(curId)) && !gate('history', (await get('clients', ca && ca.clientId) || {}).name)) return; }
  const [pa, ca, pp, cp] = await Promise.all([get('assessments', prevId), get('assessments', curId), get('poses', prevId), get('poses', curId)]);
  if (pa.template === 'quick' && ca.template === 'quick') return quickJs().then(m => m.quickCompare(prevId, curId));
  const c = await get('clients', ca.clientId);
  const keys = Object.keys((cp && cp.poses) || {}).filter(k => pp && pp.poses && pp.poses[k]);
  let key = keys.includes('ohs_front') ? 'ohs_front' : keys[0], k = 0, playing = true, raf = 0;
  const ds = deltas(pa, ca), main = [...ds].sort((x, y) => Math.abs(y.d) - Math.abs(x.d))[0], rest = ds.filter(x => x !== main);
  const painRows = PAIN.filter(([z]) => (pa.pain || {})[z] > 0 || (ca.pain || {})[z] > 0);
  const qa = x => { const v = Object.values(x.quality || {}); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : '—'; };
  const { setupOk, qualityOk } = comparable(pa, ca);
  const badge = st => st === 'better' ? `<span style="color:var(--ok-t);display:inline-flex;align-items:center;gap:4px;font-size:13px;font-weight:600">${ic('check', 's')}лучше</span>` : st === 'worse' ? '<span style="color:var(--over-t);display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600"><i class="dia"></i>хуже</span>' : '<span style="color:var(--sub);font-size:13px">без изм.</span>';
  go(`<div class="scr fade"><div class="top-bar"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div class="t"><b>Было → стало</b><small>${esc(c.name)} · ${fmtDate(pa.date)} → ${fmtDate(ca.date)}</small></div></div>
   <div class="pad" style="display:flex;flex-direction:column;gap:var(--s3);margin-top:var(--s2);padding-bottom:var(--s4)">
   ${baBlock('bap')}
   ${keys.length ? `<div style="position:relative;height:260px;border-radius:var(--r-lg);background:var(--cam-bg);overflow:hidden"><canvas id="cv" style="width:100%;height:100%;display:block"></canvas>
       <span class="eyebrow" style="position:absolute;right:14px;top:12px;color:var(--cam-sub)">${REP_TESTS.includes(key) ? 'нижняя точка приседа' : esc(QNAMES[key] || key)}</span>
       <div style="position:absolute;left:14px;bottom:12px;font-size:12px;color:var(--cam-sub);display:flex;gap:12px"><span>— — ${new Date(pa.date).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}</span><span style="color:var(--signal)">▬ сегодня</span></div>
       <button class="round glass" id="pp" aria-label="Пауза" style="position:absolute;right:10px;bottom:8px;width:44px;height:44px">${ic('pause', 's')}</button>
       <button class="pill" id="vid" style="position:absolute;left:10px;top:8px;background:rgba(255,255,255,.14);color:#fff">${ic('share', 's')}Видео</button></div>
     <input type="range" id="ph" min="0" max="1000" value="0" style="width:100%;accent-color:var(--ink)" aria-label="Фаза движения">
     ${keys.length > 1 ? `<div class="row" style="gap:6px;flex-wrap:wrap">${keys.map(x => `<button class="pill ${x === key ? 'on' : ''}" data-k="${esc(x)}">${esc(QNAMES[x] || x)}</button>`).join('')}</div>` : ''}` : ''}
   ${main ? `<div class="card"><div style="font-size:14px;color:var(--sub)">${main.n}</div><div class="row" style="margin-top:6px"><div class="delta" style="flex:1"><s>${fmt(main.was)}${main.u}</s><span style="color:var(--faint)">${ic('chevron-right', 's')}</span><b>${fmt(main.now)}${main.u}</b></div>${main.state === 'better' ? `<span style="color:var(--ok-t);display:flex;align-items:center;gap:4px;font-weight:600">${ic('check', 's')}лучше</span>` : badge(main.state)}</div></div>` : '<p class="sub">Нет общих показателей.</p>'}
   ${rest.length || painRows.length ? `<div class="group">${rest.map(x => `<div class="row" style="min-height:56px"><span style="flex:1;font-size:14px">${x.n}</span><span class="num" style="font-size:17px">${fmt(x.was)}${x.u} → <b>${fmt(x.now)}${x.u}</b></span><span style="width:76px;text-align:right">${badge(x.state)}</span></div>`).join('')}
     ${painRows.map(([z, n]) => { const w = (pa.pain || {})[z] || 0, nw = (ca.pain || {})[z] || 0; return `<div class="row" style="min-height:56px"><span style="flex:1;font-size:14px">Боль, ${n.toLowerCase()}</span><span class="num" style="font-size:17px">${w} → <b>${nw}</b> <small style="font-size:13px;color:var(--sub)">/10</small></span><span style="width:76px;text-align:right">${badge(nw < w ? 'better' : nw > w ? 'worse' : 'same')}</span></div>`; }).join('')}</div>` : ''}
   <p style="font-size:12px;color:var(--sub)">${!setupOk ? '<span class="edge">Постановка отличается</span> сравнение приблизительное' : !qualityOk ? `<span class="edge">Качество съемки ниже 60</span> (${qa(pa)} и ${qa(ca)}), сравнение приблизительное` : `Постановка совпала с прошлым тестом · качество ${qa(pa)} и ${qa(ca)}`}. В отчете клиенту при приблизительном сравнении «хуже» не показывается. Изменения меньше погрешности съемки считаются «без изменений».</p>
   </div><div class="dock"><button class="btn" id="rep">Отправить клиенту</button></div></div>`);
  track('compare_open', { c: setupOk ? 'ok' : 'setup' }, false);
  $('#back').onclick = () => { cancelAnimationFrame(raf); result(curId); };
  bindBa('bap', pa, ca);
  $('#rep').onclick = () => report(curId);
  if (!keys.length) return;
  let ghost, cur; const load = () => { ghost = prepTrack(pp.poses[key], pa, key); cur = prepTrack(cp.poses[key], ca, key); };
  load(); const cv = $('#cv');
  const loop = () => { if (!cv.isConnected) return; if (playing) { k = (k + 1 / 90) % 1; $('#ph').value = Math.round(k * 1000); } drawPair(cv, ghost, cur, k); raf = requestAnimationFrame(loop); }; loop();
  const pbtn = () => { $('#pp').innerHTML = ic(playing ? 'pause' : 'play', 's'); $('#pp').setAttribute('aria-label', playing ? 'Пауза' : 'Продолжить'); };
  $('#pp').onclick = () => { playing = !playing; pbtn(); };
  $('#ph').oninput = e => { playing = false; pbtn(); k = e.target.value / 1000; };
  $('#vid').onclick = async () => { const b = $('#vid'); if (b.disabled) return; b.disabled = true; b.textContent = 'Запись 10 с…';
    const d1 = new Date(pa.date).toLocaleDateString('ru', { day: 'numeric', month: 'short' }), fmtM = m => m ? `${m.n}: ${fmt(m.was)}${m.u} → ${fmt(m.now)}${m.u}` : '';
    try { const blob = await pairVideo(ghost, cur, `${c.name.split(' ')[0]}: было → стало`, main && main.state === 'better' ? fmtM(main) : '', ['- - ' + d1, '— сегодня']);
      const file = new File([blob], `bodypassport-${new Date(ca.date).toISOString().slice(0, 10)}.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: blob.type }); track('compare_video', {}, false);
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] }).catch(() => {}); else saveBlob(file, file.name); }
    catch (e) { toast('Не получилось: ' + e.message); }
    b.disabled = false; b.innerHTML = ic('share', 's') + 'Видео'; };
  document.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { key = b.dataset.k; load(); document.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b)); });
}

// отчет клиенту: паспорт движения (что увидели, что делаем, было → стало, проверим снова), без технических показателей
async function report(aid) {
  // быстрый тест: тот же отчет, что после теста и в карточке клиента (одна версия везде)
  { const q = await get('assessments', aid); if (q && q.template === 'quick') return quickJs().then(m => m.quickResult(aid)); }
  const a = await get('assessments', aid), c = await get('clients', a.clientId), prev = a.prevId ? await get('assessments', a.prevId) : null;
  const author = (await meta('profile')) || defaultAuthor(), contact = await meta('contact');
  const sp = proSpots(a), an = analyze(a, C), top = sp.filter(s => s.k !== 'OK' && (!s.derived || s.edited || s.byChain)).sort((x, y) => Math.abs(y.tone) - Math.abs(x.tone)).slice(0, 5);
  const plain = t => t.replace(/ \(на границе нормы\)/, '').replace(/\s*на\s*[\d,.]+\s*°.*$/, '').replace(/:\s*$/, '');
  const same = prev && Math.abs(a.date - prev.date) < 12 * 3600e3;
  const conf = a.check || {}, decided = sp.filter(s => s.k !== 'OK' && (conf[s.key] === 'yes' || s.edited)).sort((x, y2) => Math.abs(y2.tone) - Math.abs(x.tone));
  // отчет клиенту говорит языком клиента: зоны тела и задачи («Укрепить: ягодица сбоку»), без латыни и состояний мышц
  const fo = focusOf(a, sp), v = await asClient(() => verdict(fo.items, an.findings, true)), pl = a.plan || { ex: plan(fo.planSpots), text: '' };
  // отчет для клиента: что видно на видео, над чем работаем, упражнения на дом; на схеме только главное
  const exs = pl.ex.slice(0, 4).map(id => C.exercises[id]).filter(Boolean);
  const sections = [{ h: 'Что видно на видео', rows: an.findings.slice(0, 3).map(f => ({ text: '• ' + plain(f.observed) })) },
    { h: 'Над чем работаем', rows: v.slice(0, 3).map(x => ({ k: x.k, small: true, text: `${x.verb}: ${x.what}` })) },
    { h: 'Упражнения на дом', rows: [...exs.map((e, i) => ({ text: `${i + 1}. ${e.title.split(' (')[0]}${e.title.includes('(') ? ', ' + e.title.split('(')[1].replace(')', '').replace(' сторона', '') : ''}${e.dose ? ': ' + e.dose : ''}` })), ...(pl.text ? [{ text: pl.text }] : [])] }];
  const mapSp = onlyKeys(sp, mainKeys(a, sp));
  let delta = null; const after = [];
  if (prev) { const cmp = comparable(prev, a);
    // при другой постановке или плохой съемке «хуже» может быть ошибкой камеры: клиенту его не показываем, только улучшения с оговоркой
    const ds = deltas(prev, a).filter(x => x.state !== 'same' && (cmp.ok || x.state === 'better')).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)); const h = same ? 'До и после сеанса' : `Было → стало, с ${fmtDate(prev.date)}`;
    if (!cmp.ok) after.push({ h: 'О сравнении', text: cmp.setupOk ? 'Качество съемки в этот раз ниже обычного, сравнение приблизительное.' : 'Телефон стоял иначе, чем в прошлый раз, сравнение приблизительное. В следующий раз поставим так же.' });
    if (ds.length) { const m = ds[0]; delta = { h, name: m.n, was: m.was, now: m.now, u: m.u, state: m.state, note: m.state === 'better' ? (cmp.ok ? 'Лучше' : 'Похоже, лучше') : 'Хуже, разберем на встрече' };
      if (ds.length > 1) after.push({ h: 'Что еще изменилось', text: ds.slice(1, 3).map(x => `${x.n}: ${fmt(x.was)}${x.u} → ${fmt(x.now)}${x.u}`).join(' · ') }); }
    else after.push({ h, text: 'Существенных изменений пока нет' });
    const pr = PAIN.filter(([z]) => (prev.pain || {})[z] > 0 || (a.pain || {})[z] > 0); if (pr.length) after.push({ h: 'Боль 0–10', text: pr.map(([z, n]) => `${n}: ${(prev.pain || {})[z] || 0} → ${(a.pain || {})[z] || 0}`).join(' · ') }); }
  if (!same) after.push({ h: 'Проверим снова', text: fmtDate(a.nextDate) + ': тот же тест, сравним с сегодняшним' });
  // сноска по факту: сколько мышц из показанных проверено руками; тест из дома не выдаем за прием (аудит, п. 5)
  const shownM = sp.filter(s => s.k !== 'OK'), nChecked = shownM.filter(s => (a.check || {})[s.key] !== undefined || s.edited).length, remote = /^По ссылке/.test(a.templateName || '');
  const note = 'Предварительная оценка движения по камере телефона, не медицинское заключение. ' + (nChecked ? `Проверено руками: ${nChecked} из ${shownM.length}.` : remote ? 'Тест пройден дома по ссылке, руками пока не проверен.' : 'Выводы о мышцах пока не проверены руками.');
  // занятия дома: комплаенс и боль до/после (если клиент делал комплекс по ссылке)
  const hv = c.progress && c.progress.vas || []; if (hv.length) { const m = vasStats(hv, 30), pairs = hv.filter(r => Number.isFinite(r.pre) && Number.isFinite(r.post));
    sections.push({ h: 'Занятия дома, 30 дней', rows: [{ text: `Выполнено в ${m.activeDays} из 30 дней (${m.compliance}%)` }, ...(m.avgPre != null ? [{ text: `Боль в среднем: ${String(m.avgPre).replace('.', ',')} до занятия → ${String(m.avgPost).replace('.', ',')} после` }] : [])], chart: pairs.slice(-14) }); }
  // для коллеги (по переключателю): клиническая классификация и векторная сетка (θ относительно g, мм); клиенту они непонятны
  const techSections = async () => { const pp = await get('poses', a.id).catch(() => null), st = pp && pp.poses && unpack(pp.poses.stand, (a.setup && a.setup.w) || 720, (a.setup && a.setup.h) || 1280), pose = st && st.length ? st[st.length >> 1].p : null;
    return [clinicalSection(top, C.muscles), vectorSection(a.snapshot, a.setup, pose)].filter(Boolean); };
  const pro = isPro(), logo = pro ? await meta('logo') : '', photo = await meta('photo'), title = await meta('title'), myLogo = await meta('logo');
  const build = async tech => { const secs = tech ? [...sections, ...await techSections()] : sections, foot = { name: author, title, contact: contact ? 'Запись: ' + contact : location.host, after, note, logo, photo, brand: pro ? 'pro' : 'free' };
    return tech ? passportImage({ eyebrow: 'ПАСПОРТ ДВИЖЕНИЯ', name: c.name, date: 'Оценка ' + fmtDate(a.date), sp: mapSp, sections: secs, delta, footer: foot, raw: true })
      : asClient(() => passportImage({ eyebrow: 'ПАСПОРТ ДВИЖЕНИЯ', name: c.name, date: 'Оценка ' + fmtDate(a.date), sp: mapSp, sections: secs, delta, footer: foot, raw: true })); };
  let cv = await build(false);
  // предпросмотр перед отправкой: специалист видит ровно то, что получит клиент
  const base = `bodypassport-${c.name.replace(/[^\p{L}\p{N}]+/gu, '-')}-${new Date(a.date).toISOString().slice(0, 10)}`;
  const d = document.createElement('div'); d.className = 'sheet';
  d.innerHTML = `<div><h2 style="font-size:20px">Отчет клиенту</h2><p class="sub" style="font-size:13px;margin-top:4px">Так его увидит ${esc(c.name)}. PDF удобно распечатать, картинку переслать в мессенджер.</p>
    <div style="margin-top:12px;max-height:46dvh;overflow:auto;border-radius:16px;border:1px solid var(--line)"><img id="rimg" src="${cv.toDataURL('image/jpeg', .8)}" alt="Отчет" style="width:100%;display:block"></div>
    <label class="row" style="gap:8px;margin-top:10px;font-size:14px"><input type="checkbox" id="rtech"> Технические данные для коллеги (классификация, углы, мм)</label>
    ${!pro ? `<p class="sub" style="font-size:13px;margin-top:8px">${myLogo ? 'Ваш логотип' : 'Логотип'} и отчет без плашки BodyPassport: <a href="/pricing" class="gopro">PRO</a></p>` : ''}${photo && (logo || !pro) ? '' : `<button class="link" id="rplg" style="font-size:13px;margin-top:8px">Добавить в отчет ${photo ? 'логотип' : 'свое фото'}</button>`}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px"><button class="btn" id="rpdf">${ic('file-text', 's')}Скачать PDF${pro ? '' : ' · PRO'}</button><button class="btn line" id="rpng">${ic('image', 's')}Картинка</button></div>
    <button class="btn line" id="rweb" style="margin-top:8px">${ic('mail', 's')}Поделиться веб-ссылкой${pro ? '' : ' · PRO'}</button>
    <button class="btn ghost" id="rpx" style="margin-top:8px">Закрыть</button></div>`;
  document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); }; d.querySelector('#rpx').onclick = () => d.remove();
  d.querySelector('#rtech').onchange = async e => { cv = await build(e.target.checked); d.querySelector('#rimg').src = cv.toDataURL('image/jpeg', .8); };
  if (d.querySelector('#rplg')) d.querySelector('#rplg').onclick = () => { d.remove(); profileForm(); };
  const send = async (blob, name, type, kind) => { const file = new File([blob], name, { type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Паспорт движения' }); track('report_shared', { c: kind }, false); } catch (e) {} }
    else { const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = name; l.click(); track('report_shared', { c: kind + '_download' }, false); }
    // первый готовый отчет: событие воронки и предложение установить приложение (ТЗ v4, п. 4.1–4.2)
    if (!localStorage.getItem('bp_first_report')) { localStorage.setItem('bp_first_report', String(Date.now())); track('first_report', null, false); setTimeout(() => installSheet(backup), 1200); } };
  d.querySelector('#rpdf').onclick = async () => { if (!gate('pdf')) return; const b = d.querySelector('#rpdf'); b.disabled = true; b.textContent = 'Собираю PDF…';
    try { const { canvasToPdf } = await import('./pdf.js'); await send(await canvasToPdf(cv, 'BodyPassport'), base + '.pdf', 'application/pdf', 'pdf'); } catch (e) { toast('Не удалось собрать PDF: ' + e.message); }
    b.disabled = false; b.innerHTML = ic('file-text', 's') + 'PDF'; };
  d.querySelector('#rpng').onclick = async () => send(await new Promise(r => cv.toBlob(r, 'image/png')), base + '.png', 'image/png', 'png');
  d.querySelector('#rweb').onclick = async () => { if (!gate('weblink')) return; const b = d.querySelector('#rweb'); b.disabled = true; b.textContent = 'Создаю ссылку…';
    try { const url = await reportLink(cv, { name: c.name, date: fmtDate(a.date), author, contact: contact || '', at: a.date, ex: (pl.ex || []).slice(0, 8), next: Number.isFinite(+a.nextDate) ? +a.nextDate : 0, note: String(pl.text || '').slice(0, 600), focus: v.slice(0, 3).map(x => `${x.verb}: ${x.what}`) }); track('report_link', {}, false);
      const text = `${c.name.split(' ')[0]}, здравствуйте! Ваш паспорт движения по ссылке:`;
      if (navigator.share) await navigator.share({ text, url }).catch(() => {}); else { await navigator.clipboard.writeText(text + ' ' + url); toast('Ссылка скопирована'); } }
    catch (e) { toast('Не удалось создать ссылку: ' + e.message); }
    b.disabled = false; b.innerHTML = ic('mail', 's') + 'Поделиться веб-ссылкой'; };
}
/** Веб-ссылка на отчет только для просмотра: картинка шифруется здесь, ключ во фрагменте ссылки, сервер видит только шифр. */
async function reportLink(cv, info) {
  const k = await seal.key(), body = await seal.encrypt(k, { img: cv.toDataURL('image/jpeg', .82), ...info });
  const r = await fetch('/api/share', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.id) throw new Error(j.error || r.status);
  return location.origin + '/#rep=' + j.id + '.' + k;
}
/** Домашка клиенту: одна ссылка на клиента. Обновление перезаписывает шифр по той же ссылке, у клиента она обновится сама.
 *  В ссылке ящик клиента: отметки занятий и боль до и после возвращаются в карточку тем же зашифрованным каналом. */
/** Программа «Осанка: 4 недели» для своего клиента по уже сделанному быстрому тесту: переснимать не нужно, 4 недели считаются с сегодня. */
export async function programLink(c, a, cfg = c.progCfg || {}, md = null) {
  const box = await freshBox(c.invite); if (box !== c.invite) c.invite = box; const now = Date.now(), author = (await meta('profile')) || defaultAuthor() || '', { packCabinet } = await import('./personplan.js');
  const code = await packCabinet({ v: 1, q: [{ t: a.date, s: now, ...(md ? { m: cfg.m } : {}), by: a.quick.by, zones: md ? md.zones : a.quick.zones, h: +c.height || 0 }], d: [], f: [], n: (cfg.n || []).slice(0, 20), x: '', g: cfg.g || '', a: String(author).replace(/[^\p{L}\d\s.,\-]/gu, ' ').trim().slice(0, 60), b: { i: box.id, k: box.key } });
  // короткая ссылка: на сервере лежит шифр, ключ только в самой ссылке (как у отчета с домашкой)
  const k = await seal.key(), r = await fetch('/api/share', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: await seal.encrypt(k, { type: 'program', me: code }) }), j = await r.json().catch(() => ({})); if (!r.ok || !j.id) throw new Error(j.error || r.status);
  c.prog = { at: now, aid: a.id, id: j.id, key: k, cfg: { g: cfg.g || '', n: (cfg.n || []).slice(0, 20), ...(md ? { m: cfg.m } : {}) } }; await put('clients', c); return progUrl(c.prog); }
export const progUrl = p => location.origin + '/#rep=' + p.id + '.' + p.key;
export async function homeworkLink(c, cv, info) {
  const box = await freshBox(c.invite); if (box !== c.invite) c.invite = box;
  let hw = c.hw && /^[A-Za-z0-9_-]{43}$/.test(c.hw.key || '') ? { ...c.hw } : { key: await seal.key() }, r;
  const upd = Date.now();
  for (;;) { const body = await seal.encrypt(hw.key, { img: cv.toDataURL('image/jpeg', .82), ...info, box: { i: box.id, k: box.key }, upd });
    r = await fetch('/api/share' + (hw.id ? '?id=' + hw.id : ''), { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body });
    if (r.status === 404 && hw.id) { hw = { key: await seal.key() }; continue; } break; } // ссылка истекла (90 дней): новая
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.id) throw new Error(j.error || r.status);
  const fresh = !hw.id; c.hw = { ...hw, id: j.id, at: fresh ? upd : hw.at || upd, upd, ex: info.ex.slice(), ...(fresh ? { seen: 0, seenUpd: 0 } : {}) }; await put('clients', c);
  return { url: location.origin + '/#rep=' + j.id + '.' + hw.key, fresh };
}



// =================== Ссылка клиенту: тест дома → результат сразу у специалиста ===================
// ящик для результатов выдает и подписывает сервер. Старые ящики (id из браузера) сервер принимает до LEGACY_UNTIL:
// при новой ссылке такой ящик заменяется подписанным, а старый еще читается, чтобы дошли результаты по уже отправленным ссылкам
const LEGACY_UNTIL = Date.parse('2026-11-30T23:59:59Z');
const signedBox = id => typeof id === 'string' && id.length === 46;
async function newBoxId() {
  let r; try { r = await fetch('/api/relay?a=new', { method: 'POST' }); } catch (e) { r = null; }
  if (r && r.ok) { const j = await r.json().catch(() => ({})); if (j.id) return j.id; }
  if (r && r.status === 429) throw new Error('на сегодня создано слишком много ссылок, попробуйте завтра');
  // вход на этом адресе не настроен: до конца переходного периода работает ящик старого формата
  if (Date.now() < LEGACY_UNTIL) return seal.rid();
  throw new Error('войдите в кабинет и попробуйте снова');
}
async function freshBox(b) {
  if (b && signedBox(b.id)) return b;
  const id = await newBoxId(); if (!b) return { id, key: await seal.key() };
  return signedBox(id) ? { id, key: b.key, old: b.id } : b;
}
async function inviteLink(c, units, date, extra = {}) {
  const fresh = await freshBox(c.invite); if (fresh !== c.invite) { c.invite = fresh; await put('clients', c); }
  const author = (await meta('profile')) || defaultAuthor();
  return location.origin + '/?src=inv' + (myRef() ? '&ref=' + myRef() : '') + '#inv=' + seal.pack({ i: c.invite.id, k: c.invite.key, n: c.name.split(' ')[0], s: author, p: units, ...(date ? { d: date } : {}), ...extra });
}
/** Какой тест пройдет клиент по ссылке: хранится на сервере у ящика, поэтому тест можно сменить после отправки. */
async function setInviteTest(c, units) { if (!c.invite || !c.invite.id) return false;
  const r = await fetch('/api/relay?a=proto&id=' + encodeURIComponent(c.invite.id), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p: units }) }).catch(() => null);
  if (r && r.ok) { c.invite.sent = Date.now(); c.invite.p = units; await put('clients', c); return true; } return false; }
async function sendInvite(c) {
  if (!gate('invite')) return;
  if ((await byClient(c.id)).length && !(await canTrack(c))) return; // повторный тест из дома = ведение
  const as = await byClient(c.id); const lastT = as.at(-1); let tpl = TEMPLATES.find(t => t[0] === (lastT && lastT.template)) || favTpl();
  const d = document.createElement('div'); d.className = 'sheet';
  const draw = () => { d.innerHTML = `<div><h2>Ссылка клиенту</h2><p class="sub" style="font-size:14px;margin-top:6px">${esc(c.name)} откроет ссылку, пройдет тест дома, и результат сам появится в его карточке. Клиент тоже видит свою карту.</p>
    <div class="eyebrow" style="margin-top:14px">Какой тест пройдет клиент</div>${tplPicker(tpl, t => `<button class="pill" data-t="${t[0]}" style="border:1.5px solid ${tpl[0] === t[0] ? 'var(--ink)' : 'transparent'}">${t[1]}</button>`)}
    <p class="sub" style="font-size:13px;margin-top:8px">${rowsOf(tpl[2]).length} шагов · около ${mins(SETUP_SEC + secs(rowsOf(tpl[2])))} мин</p>
    ${c.invite && c.invite.id ? `<button class="btn" id="chg" style="margin-top:14px">Сменить тест по отправленной ссылке</button><p style="font-size:12px;color:var(--sub);margin-top:6px">Клиент откроет ту же ссылку и пройдет выбранный тест. Новую ссылку отправлять не нужно.</p>` : ''}
    <button class="btn${c.invite && c.invite.id ? ' line' : ''}" id="snd" style="margin-top:14px">${c.invite && c.invite.id ? 'Отправить ссылку заново' : 'Отправить ссылку'}</button><p style="font-size:12px;color:var(--sub);margin-top:8px">Результат шифруется на телефоне клиента. Ключ есть только у вас и клиента.</p>
    <button class="btn ghost" id="cx" style="margin-top:8px;border:0">Отмена</button></div>`;
    d.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tpl = TEMPLATES.find(t => t[0] === b.dataset.t); draw(); });
    d.querySelector('#cx').onclick = () => d.remove();
    if (d.querySelector('#chg')) d.querySelector('#chg').onclick = async () => { const ok = await setInviteTest(c, tpl[2]); toast(ok ? `Тест изменен: ${tpl[1]}. Клиент увидит его по прежней ссылке` : 'Не удалось изменить тест, проверьте интернет'); if (ok) d.remove(); };
    d.querySelector('#snd').onclick = async () => { let url; try { url = await inviteLink(c, tpl[2]); } catch (e) { toast('Не удалось создать ссылку: ' + e.message); return; } setInviteTest(c, tpl[2]); track('invite_sent'); useHit('tpl', tpl[0]); const text = `${c.name.split(' ')[0]}, здравствуйте! Пройдите, пожалуйста, тест движения по ссылке, это 2–4 минуты. Результат сразу придет мне.`;
      if (navigator.share) await navigator.share({ text, url }).catch(() => {}); else { await navigator.clipboard.writeText(text + ' ' + url); toast('Ссылка скопирована'); } d.remove(); }; };
  draw(); document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); };
}
/** Онлайн-тест с главного экрана: выбрать клиента или завести нового (имя и рост), затем ссылка. */
async function selfPick() {
  if (!needPro()) return;
  const clients = (await all('clients')).filter(c => !c.demo && !c.nocard).sort((x, y) => (y.created || 0) - (x.created || 0)).slice(0, 8);
  const d = document.createElement('div'); d.className = 'sheet';
  d.innerHTML = `<div><h2>Онлайн-тест клиенту</h2><p class="sub" style="font-size:14px;margin-top:6px;line-height:1.45">Клиент получит ссылку, сам снимет 4 фото с автоспуском, и они придут к вам с точками. Кому отправить?</p>
    ${clients.length ? `<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:12px">${clients.map(c => `<button class="pill" data-c="${c.id}">${esc(c.name)}</button>`).join('')}</div><div class="eyebrow" style="margin-top:14px">Или новый клиент</div>` : ''}
    <input id="snm" class="field" placeholder="Имя клиента" autocomplete="off" aria-label="Имя клиента" style="margin-top:8px">
    <input id="shg" class="field" type="text" inputmode="numeric" maxlength="3" placeholder="Рост, см (по желанию)" aria-label="Рост, см" style="margin-top:8px">
    <button class="btn" id="sgo" style="margin-top:14px">Дальше</button><button class="btn ghost" id="cx" style="margin-top:8px;border:0">Отмена</button></div>`;
  document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); }; d.querySelector('#cx').onclick = () => d.remove();
  d.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { d.remove(); sendSelfQuick(clients.find(c => c.id === b.dataset.c)); });
  d.querySelector('#sgo').onclick = async () => { const n = d.querySelector('#snm').value.trim(); if (!n) { d.querySelector('#snm').focus(); d.querySelector('#snm').placeholder = 'Введите имя клиента'; return; }
    const h = +String(d.querySelector('#shg').value).replace(',', '.'), same = (await all('clients')).find(c => !c.demo && c.name.toLowerCase() === n.toLowerCase());
    const c = same || { id: uid(), created: Date.now(), name: n.slice(0, 60), first: n.slice(0, 60), last: '', quick: true };
    if (h >= 100 && h <= 230 && !+c.height) c.height = String(Math.round(h));
    await put('clients', c); d.remove(); sendSelfQuick(c); };
}
/** Онлайн-работа: ссылка на быстрый тест, клиент снимает себя сам. Фото и точки приходят зашифрованными в карточку, специалист проверяет точки. */
async function sendSelfQuick(c) {
  if (!needPro()) return;
  if ((await byClient(c.id)).length && !(await canTrack(c))) return;
  const d = document.createElement('div'); d.className = 'sheet';
  d.innerHTML = `<div><h2>Клиент снимет себя сам</h2><p class="sub" style="font-size:14px;margin-top:6px;line-height:1.45">${esc(c.name)} откроет ссылку, поставит телефон на полку и сделает 4 фото: снимки делаются сами по отсчету. Фото с точками придут в карточку, вы проверите точки и отправите отчет как обычно.</p>
    <p class="sub" style="font-size:13px;margin-top:8px">${+c.height ? `Рост из карточки: ${esc(c.height)} см.` : 'Роста в карточке нет: клиент сможет указать его сам.'} Фото шифруются на телефоне клиента, ключ только у вас и в ссылке.</p>
    <button class="btn" id="snd" style="margin-top:14px">${ic('mail', 's')}Отправить ссылку</button><button class="btn ghost" id="cx" style="margin-top:8px;border:0">Отмена</button></div>`;
  document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); }; d.querySelector('#cx').onclick = () => d.remove();
  d.querySelector('#snd').onclick = async () => { let url; try { url = await inviteLink(c, [], null, { q: 1, ...(+c.height >= 100 && +c.height <= 230 ? { h: Math.round(+c.height) } : {}) }); } catch (e) { toast('Не удалось создать ссылку: ' + e.message); return; }
    track('self_quick_link'); const text = `${c.name.split(' ')[0]}, здравствуйте! Сделайте, пожалуйста, 4 фото для теста осанки: телефон на полку на уровне пояса, отойти на 3 метра, снимки делаются сами. Около 5 минут.`;
    if (navigator.share) await navigator.share({ text, url }).catch(() => {}); else { await navigator.clipboard.writeText(text + ' ' + url); toast('Ссылка скопирована'); } d.remove(); };
}
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : '';
const KEY = /^[a-z_]{1,20}$/;
/** Результат пришел с чужого телефона: пропускаем только ожидаемые поля и типы (иначе возможна вставка HTML в кабинет). */
function cleanRemote(r) {
  const base = cleanResult(r), pick = (o, f) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 30).filter(([k]) => KEY.test(k)).map(([k, v]) => [k, f(v)]).filter(([, v]) => v !== undefined));
  const n = v => typeof v === 'number' && Number.isFinite(v) ? v : undefined;
  const protocol = sortUnits(Array.isArray(r.protocol) ? r.protocol.filter(u => typeof u === 'string' && Object.prototype.hasOwnProperty.call(UNITS, u)) : []);
  const limits = pick(r.limits, l => l && typeof l === 'object' ? { reasons: Array.isArray(l.reasons) ? l.reasons.slice(0, 8).map(x => str(x, 60)).filter(Boolean) : [], level: str(l.level, 80) || null, side: ['LEFT', 'RIGHT', 'BOTH'].includes(l.side) ? l.side : null, ...(l.alt ? { alt: 'support' } : {}) } : undefined);
  const poses = pick(r.poses, p => p && typeof p === 'object' && Number.isInteger(p.n) && p.n > 0 && p.n < 20000 && typeof p.t === 'string' && typeof p.d === 'string' ? { n: p.n, t: p.t, d: p.d, w: typeof p.w === 'string' ? p.w : null } : undefined);
  const setup = r.setup && typeof r.setup === 'object' ? { bodyFrac: n(r.setup.bodyFrac), w: n(r.setup.w), h: n(r.setup.h), back: !!r.setup.back } : {};
  return { ...base, ...cleanCns(r.vns, r.touch), protocol, comment: str(r.comment, 1000), quality: pick(r.quality, v => n(v) !== undefined ? Math.max(0, Math.min(100, Math.round(v))) : undefined), limits, pain: pick(r.pain, v => n(v) !== undefined ? Math.max(0, Math.min(10, Math.round(v))) : undefined), poses, setup };
}
async function addResult(c, r) {
  if (r && r.beta) throw new Error('demo result');
  r = cleanRemote(r); const prev = (await byClient(c.id)).at(-1); const tpl = TEMPLATES.find(t => t[2].join() === (r.protocol || []).join());
  const a = { id: uid(), clientId: c.id, date: r.date || Date.now(), template: tpl ? tpl[0] : 'custom', templateName: 'По ссылке · ' + (tpl ? tpl[1] : 'свой протокол'), protocol: r.protocol, snapshot: r.snapshot, side: r.side, moves: r.moves, quality: r.quality, setup: r.setup, ...(r.main ? { main: r.main } : {}),
    limits: r.limits || {}, pain: r.pain || {}, clientNote: r.comment || '', hyp: {}, plan: null, note: '', nextDate: (r.date || Date.now()) + 30 * DAY, prevId: prev ? prev.id : null, draft: true, source: 'home', ...(r.vns ? { vns: r.vns } : {}), ...(r.touch ? { touch: r.touch } : {}) };
  await put('assessments', a); await put('poses', { assessmentId: a.id, poses: r.poses || {} });
  if (prev) endTrialOnRetest();
}
// =================== Калибровка (бета, только администратор) ===================
// Автор методики заранее знает проблему человека: отмечает ее здесь, человек проходит анкету (где болит, что беспокоит)
// и полный видеотест, результат с записью движения приходит в кабинет. Выгрузка сводит экспертную оценку, ответы и замеры в один файл.
const CAL_STATES = [['SHORT', 'гипертонус'], ['HYPER', 'перерастяжение'], ['WEAK', 'слабая']], CAL_SIDES = [['LEFT', 'Л'], ['RIGHT', 'П'], ['BOTH', 'обе']];
async function calibSheet(edit) {
  const d = document.createElement('div'); d.className = 'sheet'; const labels = edit ? edit.calib.labels.slice() : []; let side = 'BOTH', q = '', tpl = TEMPLATES.find(t => t[0] === 'full') || TEMPLATES[0];
  const ms = Object.entries(C.muscles).map(([id, m]) => ({ id, name: m.name, zone: m.zone || '' }));
  const draw = () => { const list = ms.filter(m => !q || (m.name + ' ' + m.zone).toLowerCase().includes(q.toLowerCase())).slice(0, q ? 12 : 60);
    d.querySelector('#cl_sel').innerHTML = labels.length ? labels.map((l, i) => `<button class="pill" data-rm="${i}" style="font-size:13px">${esc(C.muscles[l.id].name)} · ${CAL_SIDES.find(x => x[0] === l.side)[1]} · ${CAL_STATES.find(x => x[0] === l.k)[1]} ×</button>`).join('') : '<span class="sub" style="font-size:13px">Пока ничего не отмечено</span>';
    d.querySelector('#cl_list').innerHTML = list.map(m => `<div class="row" style="gap:6px;padding:8px 0;border-top:1px solid var(--line-2)"><span style="flex:1;font-size:14px;min-width:0">${esc(m.name)}</span>${CAL_STATES.map(([k, t]) => `<button class="pill" data-add="${m.id}|${k}" style="font-size:12px;min-height:30px;padding:0 8px">${t}</button>`).join('')}</div>`).join('');
    d.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { labels.splice(+b.dataset.rm, 1); draw(); });
    d.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const [id, k] = b.dataset.add.split('|'); if (!labels.some(l => l.id === id && l.side === side)) labels.push({ id, side, k }); draw(); }); };
  d.innerHTML = `<div><h2>Калибровка</h2><p class="sub" style="font-size:14px;margin-top:6px">Как это работает: 1) отметьте, что вы уже знаете о проблеме человека; 2) отправьте ему ссылку, он пройдет анкету и полный видеотест, результат придет в его карточку здесь; 3) в карточке нажмите «Отправить на калибровку», данные без имени уйдут разработчику.</p>
    ${edit ? '' : '<input class="field" id="cl_name" placeholder="Имя, например Илья" style="margin-top:12px;height:48px">'}
    <p style="font-size:13px;line-height:1.4;margin-top:10px;background:var(--surface-2);border-radius:12px;padding:8px 12px">Каждую мышцу отмечайте кнопкой: сначала сторона, потом состояние. Только отмеченное кнопками сравнивается с приложением автоматически, заметка нет.</p>
    <div class="eyebrow" style="margin-top:14px">Ваша оценка</div><div class="row" id="cl_sel" style="flex-wrap:wrap;gap:6px;margin-top:8px"></div>
    <div class="row" style="gap:6px;margin-top:10px"><span class="sub" style="font-size:13px">Сторона следующей отметки:</span>${CAL_SIDES.map(([k, t]) => `<button class="pill" data-side="${k}" style="font-size:13px;min-height:30px;border:1.5px solid ${k === side ? 'var(--ink)' : 'transparent'}">${t}</button>`).join('')}</div>
    <input class="field" id="cl_q" type="search" placeholder="Найти мышцу" style="margin-top:8px;height:44px"><div id="cl_list" style="margin-top:6px;max-height:260px;overflow:auto"></div>
    ${edit ? '' : `<div class="eyebrow" style="margin-top:14px">Какой тест пройдет человек</div><div id="cl_tpl">${tplPicker(tpl, t => `<button class="pill" data-tp="${t[0]}" style="font-size:13px;border:1.5px solid ${tpl[0] === t[0] ? 'var(--ink)' : 'transparent'}">${t[1]}</button>`)}</div><p class="sub" style="font-size:12px;margin-top:6px">Для калибровки лучше «Полный»: больше замеров для сравнения.</p>`}
    <textarea class="field" id="cl_note" rows="3" placeholder="Что еще знаете: история травм, жалобы, что делали" style="margin-top:12px;height:auto;padding:12px 16px;font-size:15px"></textarea>
    <button class="btn" id="cl_go" style="margin-top:14px">${edit ? 'Сохранить оценку' : 'Создать ссылку'}</button><button class="btn ghost" id="cl_x" style="margin-top:8px;border:0">Отмена</button></div>`;
  document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); }; draw();
  d.querySelectorAll('[data-side]').forEach(b => b.onclick = () => { side = b.dataset.side; d.querySelectorAll('[data-side]').forEach(x => x.style.borderColor = x.dataset.side === side ? 'var(--ink)' : 'transparent'); });
  d.querySelectorAll('[data-tp]').forEach(b => b.onclick = () => { tpl = TEMPLATES.find(t => t[0] === b.dataset.tp); d.querySelectorAll('[data-tp]').forEach(x => x.style.borderColor = x.dataset.tp === tpl[0] ? 'var(--ink)' : 'transparent'); });
  d.querySelector('#cl_q').oninput = e => { q = e.target.value.trim(); draw(); }; d.querySelector('#cl_x').onclick = () => d.remove();
  if (edit) d.querySelector('#cl_note').value = edit.calib.note || '';
  if (edit) { d.querySelector('#cl_go').onclick = async () => { edit.calib = { ...edit.calib, labels: labels.slice(), note: d.querySelector('#cl_note').value.trim().slice(0, 2000), editedAt: Date.now() };
    await put('clients', edit); d.remove(); toast('Оценка сохранена'); clientCard(edit.id); }; return; }
  d.querySelector('#cl_go').onclick = async () => { const name = d.querySelector('#cl_name').value.trim(); if (!name) { d.querySelector('#cl_name').focus(); toast('Введите имя'); return; }
    const b = d.querySelector('#cl_go'); b.disabled = true; b.textContent = 'Создаю ссылку…';
    try { const c = { id: uid(), created: Date.now(), name, notes: '', calib: { labels: labels.slice(), note: d.querySelector('#cl_note').value.trim().slice(0, 2000), at: Date.now() } };
      c.invite = await freshBox(null); await put('clients', c); track('calib_link', { n: labels.length }, false);
      const author = (await meta('profile')) || defaultAuthor();
      const url = location.origin + '/?src=calib#join=' + seal.pack({ i: c.invite.id, k: c.invite.key, s: author, p: tpl[2], cal: 1 });
      const text = `${name.split(' ')[0]}, здравствуйте! Помогите настроить тест движения: короткая анкета (где болит, что беспокоит) и тест перед камерой, около ${mins(SETUP_SEC + secs(rowsOf(tpl[2])))} мин. Результат придет мне, а без имени уйдет разработчику для настройки приложения.`;
      d.remove(); if (navigator.share) await navigator.share({ text, url }).catch(() => {}); else { await navigator.clipboard.writeText(text + ' ' + url).catch(() => {}); toast('Ссылка скопирована'); }
      clientCard(c.id); }
    catch (e) { b.disabled = false; b.textContent = 'Создать ссылку'; toast('Не удалось создать ссылку: ' + e.message); } };
}
/** Вердикты специалиста по разбору: свои правки мышц и «Подтверждаю / Убрать» у гипотез приложения.
 *  hands: проверено руками (мышечный тест или кнопки проверки), а не просто мнение. */
function verdictsOf(a) { const out = new Map(), raw = (() => { try { return spots(analyze(a, C)); } catch (e) { return []; } })();
  for (const [k, v] of Object.entries(a.check || {})) { const app = raw.find(x => x.key === k); const [id, side] = k.split(':');
    if (v === 'yes' && app && app.k !== 'OK') out.set(k, { muscle: id, side, state: app.k, why: 'подтверждено руками', hands: true });
    if (v === 'no') out.set(k, { muscle: id, side, state: 'OK', why: 'не подтвердилось руками', hands: true }); }
  for (const [k, v] of Object.entries(a.hyp || {})) { const [id, side] = k.split(':'), why = (a.hypWhy || {})[k] || ''; out.set(k, { muscle: id, side, state: v, why, hands: /тест|рук/i.test(why) || (a.check || {})[k] != null }); }
  return [...out.values()]; }
/** Фоновая калибровка (бета): проверки специалиста в разборах уходят без имени, как только изменились. Раз в 10 минут, при открытии главной. */
let autoCalAt = 0;
// работает и после беты: каждый специалист, не выключивший «Улучшать точность», пополняет общую базу; веса пересчитываются раз в сутки (api/_autolearn.js)
async function syncAutoCalib() { if (!meSync() || !calibOn() || localStorage.getItem('bp_autocal') !== '1' || Date.now() - autoCalAt < 10 * 60e3) return; autoCalAt = Date.now();
  const as = (await all('assessments').catch(() => [])).filter(a => !a.demo);
  for (const a of as) { const v = verdictsOf(a); if (!v.length) continue; const h = JSON.stringify(v); if (a.autoCal === h) continue;
    const c = await get('clients', a.clientId).catch(() => null); if (!c || c.demo) continue;
    // свободный текст (жалобы) в фоновую калибровку не идет: там могут быть имена
    const sr = c.selfReport ? { sex: c.selfReport.sex || '', age: c.selfReport.dob ? Math.floor((Date.now() - Date.parse(c.selfReport.dob)) / 31557600000) : null } : null;
    const body = JSON.stringify({ app: location.host, case: { auto: true, caseId: (a.id || '').slice(0, 8), created: new Date(a.date).toISOString(), expert: { labels: [], note: '' }, selfReport: sr,
      assessments: [{ date: new Date(a.date).toISOString(), protocol: a.protocol, pain: a.pain, quality: a.quality, limits: a.limits, snapshot: a.snapshot, side: a.side, moves: a.moves, specialistEdits: v }] } });
    const r = await fetch('/api/calib', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).catch(() => null);
    if (r && r.ok) { a.autoCal = h; await put('assessments', a); } else break; } }
/** Один случай калибровки: оценка специалиста, анкета, замеры, гипотезы приложения, запись движения. anon: без имени (для отправки разработчику). */
async function calibCase(c, anon) { const as = await byClient(c.id), out = [];
  for (const a of as) { const pp = await get('poses', a.id), sp = spots(analyze(a, C)).filter(s => s.k !== 'OK' && (!s.derived || s.byChain)).sort((x, y) => Math.abs(y.tone) - Math.abs(x.tone));
    out.push({ date: new Date(a.date).toISOString(), protocol: a.protocol, pain: a.pain, clientNote: a.clientNote || '', quality: a.quality, limits: a.limits, snapshot: a.snapshot, side: a.side, moves: a.moves,
      findings: analyze(a, C).findings.map(f => f.observed), appHypotheses: sp.slice(0, 10).map(s => ({ muscle: s.id, name: C.muscles[s.id].name, side: s.side, state: s.k, tone: Math.round(s.tone * 100) / 100 })),
      // правки специалиста в карточке («Норма», «Слабость» и т.д.) отдельно: в гипотезы приложения они больше не подмешиваются
      specialistEdits: verdictsOf(a), poses: pp && pp.poses || {} }); }
  const sr = c.selfReport ? { ...c.selfReport } : null; if (sr && anon) { if (sr.dob) sr.age = Math.floor((Date.now() - Date.parse(sr.dob)) / 31557600000); delete sr.dob; delete sr.name; delete sr.contact; delete sr.phone; }
  return { ...(anon ? { caseId: c.id.slice(0, 8) } : { name: c.name }), created: new Date(c.created).toISOString(), expert: { labels: c.calib.labels.map(l => ({ muscle: l.id, name: C.muscles[l.id] ? C.muscles[l.id].name : l.id, side: l.side, state: l.k })), note: c.calib.note },
    selfReport: sr, assessments: out }; }
/** Отправить случай разработчику: сервер сохраняет его и пишет администратору. Большие записи уходят по одному тесту. */
async function calibSend(c, btn) { if (!meSync()) return toast('Войдите в аккаунт, чтобы отправить');
  const t0 = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = 'Отправляю…'; }
  try { const cs = await calibCase(c, true), post = body => fetch('/api/calib', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).then(async r => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status); });
    const whole = JSON.stringify({ app: location.host, case: cs });
    if (whole.length < 3.8e6) await post(whole); else for (const [k, a] of cs.assessments.entries()) await post(JSON.stringify({ app: location.host, case: { ...cs, part: k + 1, parts: cs.assessments.length, assessments: [a] } }));
    c.calib.sentAt = Date.now(); await put('clients', c); track('calib_sent', { n: cs.assessments.length }, false); toast('Отправлено на калибровку. Спасибо!'); clientCard(c.id); }
  catch (e) { if (btn) { btn.disabled = false; btn.textContent = t0; } toast('Не удалось отправить: ' + e.message); } }
/** Файл для себя: те же данные, что уходят на калибровку, но с именами. */
async function calibExport() {
  const cs = (await all('clients')).filter(c => c.calib); if (!cs.length) return toast('Калибровочных карточек пока нет');
  const cases = [];
  for (const c of cs) cases.push(await calibCase(c, false));
  const blob = new Blob([JSON.stringify({ exported: new Date().toISOString(), app: location.host, cases }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `bodypassport-calibration-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove();
  toast(`Выгружено: ${cases.length} ${cases.length === 1 ? 'человек' : 'человек'}`);
}
/** Личный «почтовый ящик» специалиста для ссылки новому клиенту. */
async function inbox() { const b = await meta('inbox'), f = await freshBox(b); if (f !== b) await setMeta('inbox', f); return f; }
async function sendJoin() {
  if (!gate('invite')) return;
  let tpl = favTpl(); const d = document.createElement('div'); d.className = 'sheet';
  const draw = () => { d.innerHTML = `<div><h2>Ссылка новому клиенту</h2><p class="sub" style="font-size:14px;margin-top:6px">Клиент сам заполнит имя и анкету, пройдет тест, и у вас появится его карточка с результатом и записью движения. Одну ссылку можно отправлять разным людям.</p>
    <div class="eyebrow" style="margin-top:14px">Какой тест пройдет клиент</div>${tplPicker(tpl, t => `<button class="pill" data-t="${t[0]}" style="border:1.5px solid ${tpl[0] === t[0] ? 'var(--ink)' : 'transparent'}">${t[1]}</button>`)}
    <p class="sub" style="font-size:13px;margin-top:8px">${rowsOf(tpl[2]).length} шагов · около ${mins(SETUP_SEC + secs(rowsOf(tpl[2])))} мин + анкета</p>
    <button class="btn" id="snd" style="margin-top:14px">Отправить ссылку</button><button class="btn ghost" id="cx" style="margin-top:8px;border:0">Отмена</button></div>`;
    d.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tpl = TEMPLATES.find(t => t[0] === b.dataset.t); draw(); });
    d.querySelector('#cx').onclick = () => d.remove();
    d.querySelector('#snd').onclick = async () => { let bx; try { bx = await inbox(); } catch (e) { toast('Не удалось создать ссылку: ' + e.message); return; } track('join_sent'); useHit('tpl', tpl[0]); const author = (await meta('profile')) || defaultAuthor();
      const url = location.origin + '/?src=join' + (myRef() ? '&ref=' + myRef() : '') + '#join=' + seal.pack({ i: bx.id, k: bx.key, s: author, p: tpl[2] });
      const text = 'Здравствуйте! Пройдите, пожалуйста, тест движения по ссылке: короткая анкета и 2–4 минуты перед камерой. Результат сразу придет мне.';
      if (navigator.share) await navigator.share({ text, url }).catch(() => {}); else { await navigator.clipboard.writeText(text + ' ' + url); toast('Ссылка скопирована'); } d.remove(); }; };
  draw(); document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); };
}
/** Забирает новые результаты с сервера (по ссылкам клиентам и по общей ссылке), расшифровывает и кладет в карточки. */
// вернулись в приложение на главный экран кабинета: проверяем, не пришли ли результаты по ссылке (для входа через Google, где бота нет)
let pullAt = 0;
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible' || !document.getElementById('join') || !document.getElementById('menu') || Date.now() - pullAt < 30000) return;
  pullAt = Date.now(); pullResults().then(n => { if (n.length && document.getElementById('join')) proHome('', n); }).catch(() => {}); });
/** Занятия клиента дома: VAS до/после и число упражнений. Только числа, иначе отбрасываем. */
async function saveProgress(c, vas) {
  const n = (v, lo, hi) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : undefined;
  const list = (Array.isArray(vas) ? vas : []).slice(-60).map(r => r && typeof r === 'object' ? { t: n(r.t, 0, Date.now() + DAY), pre: n(r.pre, 0, 10), post: n(r.post, 0, 10), n: n(r.n, 0, 50), all: n(r.all, 0, 50) } : null).filter(r => r && r.t);
  c.progress = { vas: list, at: Date.now() }; await put('clients', c);
}
/** Досланные замеры ЦНС: дописать в оценки клиента с той же датой, если их там нет. */
async function saveCns(c, items) {
  const as = await byClient(c.id); let n = 0;
  for (const it of (Array.isArray(items) ? items : []).slice(0, 10)) { if (!it || typeof it !== 'object' || !Number.isFinite(it.date)) continue;
    const a = as.find(x => x.date === it.date); if (!a || a.vns || a.touch) continue; const cn = cleanCns(it.vns, it.touch); if (!cn.vns && !cn.touch) continue;
    Object.assign(a, cn); await put('assessments', a); n++; }
  if (n) track('cns_backfill_got', { n }, false);
}
export async function pullResults() {
  const clients = (await all('clients')).filter(c => c.invite); const bx = await meta('inbox');
  const boxes = b => [b.id].concat(b.old && Date.now() < LEGACY_UNTIL ? [b.old] : []);
  const ids = clients.flatMap(c => boxes(c.invite)).concat(bx ? boxes(bx) : []); if (!ids.length) return [];
  let data; try { data = await (await fetch('/api/relay?ids=' + ids.join(','), { cache: 'no-store' })).json(); } catch (e) { return []; }
  const got = [], done = p => fetch('/api/relay?p=' + encodeURIComponent(p), { method: 'DELETE' }).catch(() => {});
  for (const c of clients) for (const item of boxes(c.invite).flatMap(id => data[id] || [])) {
    let r; try { r = await seal.decrypt(c.invite.key, item.data); } catch (e) { done(item.p); continue; } // не расшифровывается этим ключом: мусор, иначе он занимает лимит ссылки
    if (r && r.type === 'progress') { await saveProgress(c, r.vas); done(item.p); continue; }
    // программа «Осанка: 4 недели», которую передал специалист: дни занятий и ответ о дискомфорте
    if (r && r.type === 'program') { if (c.prog) { c.prog = { ...c.prog, seen: c.prog.seen || Date.now(), log: (Array.isArray(r.log) ? r.log : []).slice(-60).filter(x => x && Number.isFinite(x.t) && x.t > 0 && x.t < Date.now() + DAY).map(x => ({ t: x.t, n: Math.max(0, Math.min(20, Math.round(+x.n) || 0)), ...(['Нет', 'Немного', 'Сильный'].includes(x.p) ? { p: x.p } : {}) })) }; await put('clients', c); } done(item.p); continue; }
    // клиент открыл ссылку с домашкой или подтянул новую версию: подтверждение доставки
    if (r && r.type === 'seen') { if (c.hw && Number.isFinite(+r.upd)) { c.hw.seen = Date.now(); c.hw.seenUpd = Math.max(+r.upd, c.hw.seenUpd || 0); await put('clients', c); } done(item.p); continue; }
    if (r && r.type === 'cns') { await saveCns(c, r.items); done(item.p); continue; }
    // быстрый тест, клиент снял себя сам: фото с точками в карточку, точки проверяет специалист
    if (r && r.type === 'quick') { try { await (await import('./quick.js')).addRemoteQuick(c, r); got.push(c.name); done(item.p); } catch (e) { console.warn('quick item', e); if (/^bad|^no views/.test(e.message)) done(item.p); } continue; }
    if (r && r.type === 'join') { const p0 = r.profile && typeof r.profile === 'object' ? r.profile : {};
      c.selfReport = { complaints: str(p0.complaints, 600), activity: str(p0.activity, 120), dob: /^\d{4}-\d{2}-\d{2}$/.test(p0.dob) ? p0.dob : '', sex: ['M', 'F'].includes(p0.sex) ? p0.sex : '', height: /^\d{2,3}$/.test(p0.height) ? p0.height : '', name: [str(p0.name, 40), str(p0.surname, 60)].filter(Boolean).join(' ') };
      await put('clients', c); r = r.result; if (!r || typeof r !== 'object') { done(item.p); continue; } }
    // демо-результат без камеры («Пропустить видеотест») в кабинет не принимаем: это не замер
    if (r && r.beta) { done(item.p); continue; }
    try { await addResult(c, r); got.push(c.name); done(item.p); } catch (e) { console.warn('relay item', e); } }
  if (bx) for (const item of boxes(bx).flatMap(id => data[id] || [])) {
    let m; try { m = await seal.decrypt(bx.key, item.data); } catch (e) { done(item.p); continue; }
    if (m && m.type === 'cns') { const c = typeof m.token === 'string' && m.token.length >= 16 && (await all('clients')).find(x => x.remoteToken === m.token); if (c) await saveCns(c, m.items); done(item.p); continue; }
    if (m && m.type === 'progress') { const c = typeof m.token === 'string' && m.token.length >= 16 && (await all('clients')).find(x => x.remoteToken === m.token); if (c) await saveProgress(c, m.vas); done(item.p); continue; }
    try { const p0 = m.profile && typeof m.profile === 'object' ? m.profile : {}, pr = { name: str(p0.name, 40), surname: str(p0.surname, 60), email: /^[^\s@<>]{1,64}@[^\s@<>]{1,120}$/.test(p0.email || '') ? p0.email : '', dob: /^\d{4}-\d{2}-\d{2}$/.test(p0.dob) ? p0.dob : '', sex: ['M', 'F'].includes(p0.sex) ? p0.sex : '', height: /^\d{2,3}$/.test(p0.height) ? p0.height : '', hand: ['R', 'L'].includes(p0.hand) ? p0.hand : '', activity: str(p0.activity, 120), complaints: str(p0.complaints, 1000) };
      if (typeof m.token !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(m.token)) m.token = null;
      // тот же человек по общей ссылке повторно — в ту же карточку
      let c = m.token && (await all('clients')).find(x => x.remoteToken && x.remoteToken === m.token);
            if (!c) c = { id: uid(), created: Date.now(), remoteToken: m.token, notes: '' };
      Object.assign(c, { name: [pr.name, pr.surname].filter(Boolean).join(' ') || 'Без имени', dob: pr.dob || c.dob || '', sex: pr.sex || c.sex || '', height: pr.height || c.height || '', hand: pr.hand || c.hand || 'R', leg: pr.hand || c.leg || 'R', activity: pr.activity || c.activity || '', email: pr.email || c.email || '', complaints: pr.complaints || c.complaints || '' });
      if (!m.result || typeof m.result !== 'object' || m.result.beta) throw new Error('no result');
      await put('clients', c); await addResult(c, m.result); got.push(c.name); done(item.p); } catch (e) { console.warn('inbox item', e); } }
  if (got.length) track('result_pulled', { n: got.length }, false);
  return got;
}

// =================== Просмотр записи движения: схема и объемная фигура ===================
function unpackWorld(pk) { if (!pk || !pk.w) return null; const d = new Int16Array(b64u8(pk.w).buffer), out = [];
  for (let i = 0; i < pk.n; i++) { const p = []; for (let j = 0; j < 33; j++) { const o = i * 99 + j * 3; p.push({ x: d[o] / 1000, y: d[o + 1] / 1000, z: d[o + 2] / 1000 }); } out.push(p); } return out; }
/** Усиление отклонений для наглядности: отклонение колена от линии таз–стопа и смещение плеч над тазом ×k. */
function exaggerate(p, k) {
  if (k === 1) return p; const q = p.map(l => ({ ...l }));
  for (const [h, kn, a] of [[23, 25, 27], [24, 26, 28]]) { const t = Math.max(0, Math.min(1, (q[kn].y - q[h].y) / ((q[a].y - q[h].y) || 1e-6)));
    const lx = q[h].x + (q[a].x - q[h].x) * t, lz = (q[h].z ?? 0) + ((q[a].z ?? 0) - (q[h].z ?? 0)) * t; q[kn].x = lx + (q[kn].x - lx) * k; if (q[kn].z != null) q[kn].z = lz + (q[kn].z - lz) * k; }
  const hx = (q[23].x + q[24].x) / 2, sx = (q[11].x + q[12].x) / 2, dx = (sx - hx) * (k - 1);
  for (const j of [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16]) q[j].x += dx;
  return q;
}
export async function motionViewer(poses, setup, back, titleText) {
  const keys = Object.keys(poses || {}).filter(k => poses[k] && poses[k].n); if (!keys.length) { toast('В этой оценке нет записи движения'); return back(); }
  let key = keys.includes('ohs_front') ? 'ohs_front' : keys[0], mode = 'flat', amp = 1, speed = 1, k = 0, playing = true, raf = 0, v3 = null;
  go(`<div class="fade" style="padding-bottom:40px"><div class="pad row" style="padding-top:8px"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div style="flex:1"><b style="font-size:17px">Запись движения</b><div style="font-size:13px;color:var(--sub)">${esc(titleText || '')}</div></div></div>
   <div class="pad"><div class="row" style="gap:6px;flex-wrap:wrap">${keys.map(x => `<button class="pill" data-k="${esc(x)}" style="border:1.5px solid ${x === key ? 'var(--ink)' : 'transparent'}">${esc(QNAMES[x] || UNIT_NAMES[x] || x)}</button>`).join('')}</div>
    <div class="row" style="margin-top:10px;gap:8px"><div class="seg" style="flex:1"><button id="m2" class="on">Схема</button><button id="m3">3D-фигура</button></div></div>
    <div class="card" style="margin-top:10px;padding:10px"><div id="stage" style="width:100%;height:380px;position:relative"><canvas id="cv" style="width:100%;height:100%;display:block"></canvas></div>
     <div class="row" style="margin-top:8px"><button class="round" id="pp" aria-label="Пауза" style="background:var(--surface-2)">${ic('pause', 's')}</button><input type="range" id="ph" min="0" max="1000" value="0" style="flex:1;accent-color:var(--ink)"></div>
     <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap"><button class="pill" id="sp" style="font-size:12px">Скорость 1×</button><button class="pill" id="am" style="font-size:12px">Подчеркнуть отклонения</button><button class="pill" id="gh" style="font-size:12px">Норма поверх факта</button><span id="amn" style="font-size:12px;color:var(--short-t)"></span></div>
     <p style="font-size:12px;color:var(--sub);margin-top:8px" id="note"></p></div></div></div>`);
  let fr2 = [], fr3 = null, dur = 1;
  const load = () => { const pk = poses[key]; fr2 = normalize(unpack(pk, setup && setup.w, setup && setup.h)); fr3 = unpackWorld(pk); dur = Math.max(1, fr2.length ? fr2.at(-1).t : 1);
    $('#note').textContent = mode === '3d' && !fr3 ? 'Для этой записи нет объемных данных: фигура построена по плоской записи.' : 'Скелет выровнен по стопам и росту. Скорость реальная.'; };
  const frameAt = () => { const i = Math.min(fr2.length - 1, Math.round(k * (fr2.length - 1))); return i; };
  let ghost = false;
  const draw2 = () => { const cv = $('#cv'); if (!cv) return; const ctx = cv.getContext('2d'), W = cv.width = cv.clientWidth * devicePixelRatio, H = cv.height = cv.clientHeight * devicePixelRatio;
    ctx.clearRect(0, 0, W, H); const f = fr2[frameAt()]; if (!f) return; const p = exaggerate(f.p, amp), sc = H / 1.6, ox = W / 2, oy = H * .94, P = l => [ox + l.x * sc, oy + l.y * sc];
    ctx.strokeStyle = '#E0D8CA'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(W, oy); ctx.stroke();
    ctx.lineCap = 'round'; for (const [i, j] of BONES) { if (p[i].v < .3 || p[j].v < .3) continue; ctx.strokeStyle = [25, 26, 23, 24].includes(i) || [25, 26].includes(j) ? '#FF7A45' : '#1A2A4F'; ctx.lineWidth = 7 * devicePixelRatio; ctx.beginPath(); ctx.moveTo(...P(p[i])); ctx.lineTo(...P(p[j])); ctx.stroke(); }
    ctx.fillStyle = '#C6E84B'; for (const j of [11, 12, 13, 14, 23, 24, 25, 26, 27, 28]) { ctx.beginPath(); ctx.arc(...P(p[j]), 6 * devicePixelRatio, 0, 7); ctx.fill(); }
    const h = P(p[0]); ctx.strokeStyle = '#1A2A4F'; ctx.lineWidth = 5 * devicePixelRatio; ctx.beginPath(); ctx.arc(h[0], h[1], sc * .05, 0, 7); ctx.stroke();
    // Ghost Overlay: зеленая симметричная норма полупрозрачно поверх факта, углы плеч и таза
    if (ghost) { const g = drawGhost(ctx, p.map(l => { const [x, y] = P(l); return { x, y, visibility: l.v }; }), 0, { fact: false }); if (g) { ctx.fillStyle = '#15803D'; ctx.font = `600 ${13 * devicePixelRatio}px system-ui`; ctx.fillText(`θ плеч ${g.shoulderDeg}° · θ таза ${g.pelvisDeg}°`, 12 * devicePixelRatio, 20 * devicePixelRatio); } } };
  const loop = () => { if (!document.getElementById('stage')) return; if (playing) { k = (k + (1 / 60) * speed / dur) % 1; $('#ph').value = Math.round(k * 1000); }
    if (mode === 'flat') draw2(); else if (v3) v3.set(frameAt()); raf = requestAnimationFrame(loop); };
  const open3d = async () => { const THREE = await import('three'); const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
    const stage = $('#stage'); stage.innerHTML = ''; const W = stage.clientWidth, H = stage.clientHeight;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0xF3EEE6); scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7f70, 1.2)); const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(1, 2, 2); scene.add(dl);
    const grid = new THREE.GridHelper(2, 10, 0xCDBFA9, 0xE0D8CA); grid.position.y = -1; scene.add(grid);
    const camera = new THREE.PerspectiveCamera(35, W / H, .05, 20); camera.position.set(0, 0, 3.4);
    const r = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(W, H); stage.appendChild(r.domElement);
    const ctl = new OrbitControls(camera, r.domElement); ctl.enablePan = true; ctl.zoomToCursor = true; ctl.enableDamping = true;
    const matB = new THREE.MeshStandardMaterial({ color: 0x1E2533, roughness: .6 }), matL = new THREE.MeshStandardMaterial({ color: 0xE8765A, roughness: .6 }), matJ = new THREE.MeshStandardMaterial({ color: 0xC6E84B, roughness: .4 });
    const SEG = [...BONES.filter(([i, j]) => j <= 28), ['ms', 'mh'], [0, 'ms']];
    const limbs = SEG.map(([i, j]) => { const leg = [23, 24, 25, 26].includes(i); const m = new THREE.Mesh(new THREE.CylinderGeometry(leg ? .045 : .035, leg ? .04 : .03, 1, 12), leg ? matL : matB); scene.add(m); return { i, j, m }; });
    const joints = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].map(j => { const m = new THREE.Mesh(new THREE.SphereGeometry(.05, 16, 12), matJ); scene.add(m); return { j, m }; });
    const head = new THREE.Mesh(new THREE.SphereGeometry(.11, 24, 16), matB); scene.add(head);
    const up = new THREE.Vector3(0, 1, 0);
    // точки кадра в координатах сцены: 3D-запись (метры) или плоская запись, рост = 1.7 м
    const pts = i => { let p;
      if (fr3) { p = exaggerate(fr3[Math.min(fr3.length - 1, i)], amp).map(l => new THREE.Vector3(l.x, -l.y, -l.z)); }
      else { p = exaggerate(fr2[i].p, amp).map(l => new THREE.Vector3(l.x * 1.7, -l.y * 1.7 - 0, 0)); }
      const mid = (a, b) => a.clone().add(b).multiplyScalar(.5); const ms = mid(p[11], p[12]), mh = mid(p[23], p[24]);
      const foot = Math.min(p[27].y, p[28].y, p[31] ? p[31].y : 9); const shift = new THREE.Vector3(-mh.x, -1 - foot, -mh.z);
      const g = x => (x === 'ms' ? ms : x === 'mh' ? mh : p[x]).clone().add(shift); return g; };
    const set = i => { const g = pts(i);
      for (const L of limbs) { const a = g(L.i), b = g(L.j), d = b.clone().sub(a), len = d.length(); L.m.position.copy(a.clone().add(b).multiplyScalar(.5)); L.m.scale.set(1, Math.max(.001, len), 1); L.m.quaternion.setFromUnitVectors(up, d.normalize()); }
      for (const J of joints) J.m.position.copy(g(J.j)); const hp = g(0); head.position.copy(hp); };
    let alive = true; const dispose = () => { if (!alive) return; alive = false; ctl.dispose(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); [matB, matL, matJ].forEach(x => x.dispose()); r.dispose(); try { r.forceContextLoss(); } catch (e) {} };
    // ушли с экрана: освобождаем WebGL, иначе после нескольких просмотров браузер упирается в лимит контекстов
    ctl.target.set(0, -.1, 0); (function a() { if (!alive) return; if (!r.domElement.isConnected) return dispose(); ctl.update(); r.render(scene, camera); requestAnimationFrame(a); })();
    return { set, dispose }; };
  load();
  $('#back').onclick = () => { cancelAnimationFrame(raf); if (v3) v3.dispose(); back(); };
  $('#pp').onclick = () => { playing = !playing; $('#pp').innerHTML = ic(playing ? 'pause' : 'play', 's'); };
  $('#ph').oninput = e => { playing = false; $('#pp').innerHTML = ic('play', 's'); k = e.target.value / 1000; };
  $('#sp').onclick = () => { speed = speed === 1 ? .5 : speed === .5 ? .25 : 1; $('#sp').textContent = `Скорость ${String(speed).replace('.', ',')}×`; };
  $('#gh').onclick = () => { ghost = !ghost; $('#gh').style.borderColor = ghost ? 'var(--ok-t)' : 'transparent'; draw2(); };
  $('#am').onclick = () => { amp = amp === 1 ? 2 : 1; $('#am').style.borderColor = amp > 1 ? 'var(--short)' : 'transparent'; $('#amn').textContent = amp > 1 ? 'Колени и наклон корпуса усилены ×2 для наглядности' : ''; };
  $('#m2').onclick = () => { if (mode === 'flat') return; mode = 'flat'; $('#m2').classList.add('on'); $('#m3').classList.remove('on'); if (v3) v3.dispose(); v3 = null; $('#stage').innerHTML = '<canvas id="cv" style="width:100%;height:100%;display:block"></canvas>'; load(); };
  $('#m3').onclick = async () => { if (mode === '3d') return; mode = '3d'; $('#m3').classList.add('on'); $('#m2').classList.remove('on'); load(); v3 = await open3d(); };
  document.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => { key = b.dataset.k; k = 0; document.querySelectorAll('[data-k]').forEach(x => x.style.borderColor = x === b ? 'var(--ink)' : 'transparent'); load(); if (mode === '3d') { if (v3) v3.dispose(); v3 = await open3d(); } });
  loop();
}
export const consumerPoses = { save: p => put('poses', { assessmentId: 'consumer-last', poses: p }), get: async () => (await get('poses', 'consumer-last'))?.poses, clear: () => del('poses', 'consumer-last') };

/** Повторяемость: показатели трех последних оценок, разброс сравнивается с погрешностью съемки. */
async function repeatability(list, clientId) {
  if (!gate('repeat')) return;
  const fs = list.map(a => analyze(a, C).f);
  const rows = METRICS.map(([k, n, u, thr]) => { const v = fs.map(f => f[k]).filter(Number.isFinite).map(Math.abs); if (v.length < 2) return null;
    const range = Math.max(...v) - Math.min(...v); return { n, u, v, range, ok: range <= thr, thr }; }).filter(Boolean);
  const okN = rows.filter(r => r.ok).length;
  go(`<div class="fade" style="padding-bottom:40px"><div class="pad row" style="padding-top:8px"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div style="flex:1"><b style="font-size:17px">Повторяемость</b><div style="font-size:13px;color:var(--sub)">${list.map(a => fmtDate(a.date)).join(' · ')}</div></div></div>
   <div class="pad"><div class="card" style="background:${okN === rows.length ? 'var(--ok-s)' : 'var(--short-s)'}"><b>Стабильно: ${okN} из ${rows.length} показателей</b><div style="font-size:13px;color:var(--sub);margin-top:4px">Стабильно — разброс между тестами не больше погрешности съемки. Для проверки сделай 3 теста подряд с той же постановкой телефона.</div></div>
   <div class="card" style="margin-top:10px">${rows.map(r => `<div class="row" style="margin-top:8px;font-size:14px"><span style="flex:1">${r.n}</span><span style="font-variant-numeric:tabular-nums;font-size:13px">${r.v.map(x => fmt(x) + r.u).join(' / ')}</span><span class="badge" style="margin-left:8px;background:${r.ok ? 'var(--ok-s)' : 'var(--over-s)'};color:${r.ok ? 'var(--ok-t)' : 'var(--over)'}">±${fmt(r.range / 2)}${r.u}</span></div>`).join('') || '<p class="sub">Нет общих показателей.</p>'}</div></div></div>`);
  $('#back').onclick = () => clientCard(clientId);
}

// ---------- менеджер владельца (только администратор, по галочке в «Администрировании») ----------
// Сводка кабинета для своего менеджера: клиенты и оценки без фото, поз и картинок. Отправляется не чаще раза в 10 минут.
const slim = (v, d = 0) => {
  if (v == null || typeof v === 'number' || typeof v === 'boolean') return v;
  if (typeof v === 'string') return v.startsWith('data:') || v.length > 4000 ? undefined : v;
  if (v instanceof Blob || v instanceof ArrayBuffer || ArrayBuffer.isView(v) || d > 4) return undefined;
  if (Array.isArray(v)) return v.length > 200 ? undefined : v.map(x => slim(x, d + 1)).filter(x => x !== undefined);
  if (typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) { if (/photo|image|img|pose|frame|thumb|video|blob|canvas|keypoint|landmark/i.test(k)) continue; const y = slim(x, d + 1); if (y !== undefined) o[k] = y; } return o; }
  return undefined;
};
export async function managerPush(force) {
  const u = meSync(); if (!u || !u.admin || localStorage.getItem('bp_mgr') !== '1') return null;
  const last = +(localStorage.getItem('bp_mgr_at') || 0); if (!force && Date.now() - last < 6e5) return null;
  const [clients, asses] = await Promise.all([all('clients'), all('assessments')]);
  const data = { at: Date.now(), clients: clients.filter(c => !c.demo).map(c => slim(c)), assessments: asses.filter(a => a.clientId !== 'demo').map(a => slim(a)) };
  const r = await fetch('/api/manager?a=cabinet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.status);
  localStorage.setItem('bp_mgr_at', String(Date.now())); return data.clients.length;
}

// Команды менеджера кабинету (POST /api/manager?a=command): выполняются, пока кабинет администратора открыт.
const CL_FIELDS = ['first', 'last', 'dob', 'sex', 'height', 'weight', 'hand', 'activity', 'complaints', 'notes', 'phone'];
const toTime = s => { const t = typeof s === 'number' ? s : Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(String(s)) ? s + 'T10:00:00' : s); if (!Number.isFinite(t)) throw new Error('дата: ' + s); return t; };
async function findClient(x) {
  const cs = (await all('clients')).filter(c => !c.demo);
  if (x.id) { const c = cs.find(c => c.id === x.id); if (c) return c; }
  const n = String(x.name || x.client || '').trim().toLowerCase(); if (!n) throw new Error('нужен id или name клиента');
  const hit = cs.filter(c => c.name.toLowerCase() === n); const part = hit.length ? hit : cs.filter(c => c.name.toLowerCase().includes(n));
  if (part.length !== 1) throw new Error(part.length ? 'несколько клиентов: ' + part.map(c => c.name).join(', ') : 'нет клиента «' + n + '»');
  return part[0];
}
async function runManagerCommand(c) {
  const x = c.args || {};
  if (c.op === 'client_add') { if (!x.first && !x.name) throw new Error('нужно имя');
    const [f, ...l] = String(x.name || '').trim().split(/\s+/), cl = { id: uid(), created: Date.now(), first: x.first || f, last: x.last ?? l.join(' ') };
    for (const k of CL_FIELDS) if (x[k] != null && k !== 'first' && k !== 'last') cl[k] = String(x[k]);
    cl.leg = cl.hand || 'R'; cl.name = [cl.first, cl.last].filter(Boolean).join(' '); await put('clients', cl); return 'Клиент добавлен: ' + cl.name + ' (' + cl.id + ')'; }
  const cl = await findClient(x);
  if (c.op === 'client_update') { const f = x.fields || {}; for (const k of CL_FIELDS) if (f[k] != null) cl[k] = String(f[k]);
    if (f.hand) cl.leg = cl.hand; cl.name = [cl.first, cl.last].filter(Boolean).join(' ') || cl.name; await put('clients', cl); return 'Обновлен: ' + cl.name; }
  if (c.op === 'note') { cl.notes = [cl.notes, String(x.text || '').trim()].filter(Boolean).join('\n'); await put('clients', cl); return 'Заметка добавлена: ' + cl.name; }
  if (c.op === 'retest') { const t = toTime(x.date), last = (await all('assessments')).filter(a => a.clientId === cl.id).sort((p, q) => q.date - p.date)[0];
    if (last) { last.nextDate = t; last.retestSet = true; last.draft = false; await put('assessments', last); } else { cl.plannedRetest = t; await put('clients', cl); }
    syncReminders().catch(() => {}); return 'Ретест ' + cl.name + ': ' + fmtDate(t); }
  if (c.op === 'visit_add') { const t = toTime(x.at || x.date); cl.visits = (cl.visits || []).concat({ id: uid(), t, done: !!x.done }); await put('clients', cl); syncReminders().catch(() => {}); return 'Визит ' + cl.name + ': ' + new Date(t).toLocaleString('ru'); }
  if (c.op === 'visit_done') { const t = x.at ? toTime(x.at) : null, v = (cl.visits || []).filter(v => !v.done).sort((p, q) => Math.abs((t || Date.now()) - p.t) - Math.abs((t || Date.now()) - q.t))[0];
    if (!v) throw new Error('нет открытых визитов'); v.done = true; await put('clients', cl); return 'Визит отмечен: ' + cl.name; }
  throw new Error('неизвестная команда ' + c.op);
}
let mgrBusy = false;
export async function managerInbox() {
  const u = meSync(); if (mgrBusy || !u || !u.admin || localStorage.getItem('bp_mgr') !== '1') return 0; mgrBusy = true; let n = 0;
  try { const r = await fetch('/api/manager?a=inbox'); if (!r.ok) return 0;
    for (const c of await r.json()) { let ok = true, result; try { result = await runManagerCommand(c); } catch (e) { ok = false; result = e.message; }
      await fetch('/api/manager?a=done', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: c.id, ok, result }) }); n++; }
    if (n) { localStorage.removeItem('bp_mgr_at'); await managerPush(true).catch(() => {}); toast('Менеджер: выполнено команд ' + n); }
  } finally { mgrBusy = false; }
  return n;
}
setInterval(() => { if (document.visibilityState === 'visible' && localStorage.getItem('bp_mode') === 'pro') managerInbox().catch(() => {}); }, 60000);
