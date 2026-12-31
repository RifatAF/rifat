// Обезличенная аналитика воронки, технические события и ошибки из браузера. Без имен, почты и данных теста:
// название шага, роль (клиент / специалист), случайный номер вкладки и, если человек вошел, псевдоним аккаунта,
// который считает сервер (HMAC от id, обратно не превращается). Нужен, чтобы видеть одного специалиста по неделям.
const EVENTS = new Set(['app_open', 'plan_minutes', 'onb_done', 'login_ok', 'safety_ok', 'test_start', 'test_done', 'test_cancel', 'map_view', 'share_result',
  'inv_open', 'result_sent', 'result_fail', 'pro_open', 'assess_start', 'assess_done', 'invite_sent', 'join_sent', 'result_pulled', 'report_sent', 'retest_set', 'err',
  'fb_sent', 'ref_share', 'install_shown', 'install_ok', 'install_guide', 'install_copy', 'install_later', 'app_start', 'paste_link_view', 'paste_link_ok', 'client_welcome', 'client_step',
  // воронка ТЗ v4 (п. 8.4): регистрация, первый тест, первый отчет, повтор за 14 дней, установка, оплата; плюс события, что раньше терялись
  'page_view', 'signup', 'first_test', 'first_report', 'retest_14d', 'install_click', 'profile_done', 'beta_skip_test', 'calib_sent',
  // бета: техника и трение
  'pose_init', 'pose_fail', 'cam_err', 'setup', 'retake', 'step_skip', 'cam_q', 'storage', 'db_empty', 'db_other', 'backup_done', 'restore_done',
  'gate_hit', 'compare_open', 'retest_done', 'report_shared', 'bug_sent', 'rage', 'slow',
  'pro_click', 'vas_done', 'report_link', 'progress_sent',
  'paywall_view', 'limit_hit', 'trial_end', 'trial_end_view', 'balance_pay',
  // поведение: экран (сколько секунд, сколько нажатий, нажатия мимо кнопок), жест «назад»
  'screen', 'back', 'device',
  // результат и обновления: «узнаете себя», блок комплекса при боли, плашка обновления
  'main_recognize', 'workout_pain_block', 'update_offer', 'retest_after', 'ba_period', 'session_start', 'session_done', 'pay_redirect',
  // чтение: глубина и скорость листания экрана, мгновенный уход назад (зашел не туда), пара тестов до и после комплекса
  'scroll', 'qback', 'retest_pair', 'menu', 'try_click',
  // домашка по ссылке: отправлена или обновлена, клиент открыл новую версию, спросил специалиста
  'hw_sent', 'hw_seen', 'hw_ask',
  // путь человека с ролика до приема (?for=me): открыл, начал, увидел отчет, кабинет, занятие, нажал «Написать в Telegram». Без замеров и боли
  'home_view', 'pub_quick_open', 'pub_inapp', 'pub_quick_start', 'pub_quick_result', 'pub_pairs', 'pub_open_cab', 'pairs_play', 'pairs_play_done', 'consult_click',
  // 3D-просмотр упражнения (c: какое) и гид на /en и /ja (c: язык)
  'move3d', 'moves_open', 'pub_prep', 'pub_later', 'pub_try', 'stats_on', 'stats_no', 'me_open', 'me_login', 'prog_sent', 'pairs_next', 'pairs_play_close', 'pairs_mic', 'pairs_voice_cmd', 'cab_3d', 'pub_safety', 'cab_return', 'cab_save', 'cab_restore', 'cab_remind', 'cab_noball']);
import { pixel } from './pixel.js';
let sid; try { sid = sessionStorage.getItem('bp_sid'); if (!sid) { sid = Math.random().toString(36).slice(2, 12); sessionStorage.setItem('bp_sid', sid); } } catch (e) { sid = Math.random().toString(36).slice(2, 12); }
const t0 = Date.now(), q = [], seen = new Set(); let errs = 0;
const role = () => { try { return localStorage.getItem('bp_mode') === 'pro' ? 'pro' : 'client'; } catch (e) { return 'client'; } };
const clip = v => String(v).replace(/https?:\/\/[^\s)]+/g, u => u.split(/[?#]/)[0]).slice(0, 160);
// последние действия для кнопки «Что-то не так»: остаются в памяти вкладки и уходят только вместе с жалобой
const trail = []; const remember = s => { trail.push(Math.round((Date.now() - t0) / 1000) + 's ' + s); if (trail.length > 40) trail.shift(); };
export const lastErrors = [];

function flush() {
  if (!q.length) return;
  // администратор тестирует сам: его действия не попадают в статистику (переключатель в панели администратора)
  try { if (localStorage.getItem('bp_noev') === '1') { q.length = 0; return; } } catch (e) {}
  const body = JSON.stringify({ s: sid, r: role(), src: source(), ev: q.splice(0, 40) });
  try { if (navigator.sendBeacon && navigator.sendBeacon('/api/ev', body)) return; } catch (e) {}
  fetch('/api/ev', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {});
}

/** Шаг воронки. once: считать один раз за вкладку (открытие экрана, а не каждое перерисовывание). */
export function track(e, p, once = true) {
  if (!EVENTS.has(e)) return;
  try { pixel(e); } catch (x) {}
  if (once && !p) { if (seen.has(e)) return; seen.add(e); }
  const ev = { e, t: Date.now() - t0 };
  if (p) ev.p = Object.fromEntries(Object.entries(p).slice(0, 4).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 10) / 10 : clip(v).slice(0, e === 'err' ? 150 : 60)]));
  remember(e + (ev.p ? ' ' + JSON.stringify(ev.p) : ''));
  q.push(ev); if (q.length >= 15) flush();
}

// откуда пришел человек: канал первого касания (ссылка калибровки, тест по ссылке, приглашение специалиста, ссылка на приложение)
export function channel() {
  let ch = ''; try { const q = new URLSearchParams(location.search), h = location.hash;
    ch = (q.get('src') || '').replace(/[^\w-]/g, '').slice(0, 20) || (/^#join=/.test(h) ? 'join' : /^#inv=/.test(h) ? 'inv' : /^#(r|rep|share)=/.test(h) ? 'report' : q.get('ref') ? 'ref' : '');
    if (ch && !localStorage.getItem('bp_src')) localStorage.setItem('bp_src', ch); return ch || localStorage.getItem('bp_src') || 'direct'; } catch (e) { return ch || 'direct'; } }
// метка ссылки, по которой человек пришел впервые: «youtube/profile» (ref и utm_campaign). Личный код приглашения не передаем, только слово referral
export function source() { try { const g = k => (localStorage.getItem(k) || '').replace(/[^\w.-]/g, '').slice(0, 40), r = g('bp_ref'), c = g('bp_camp');
  return (/^r[0-9a-f]{8}$/.test(r) ? 'referral' : r || 'direct') + (c ? '/' + c : ''); } catch (e) { return 'direct'; } }
/** 28.12.2026, Рифат: разбор пока без оплаты, пишут ему в Telegram. */
export const RIFAT_TG = 'https://t.me/rifataiupov';
/** Ссылка в Telegram с готовым черновиком: метка источника видна человеку в тексте, он отправляет сам и может ее стереть. Без метки (direct) строки нет. Замеров и боли тут нет. */
export const tgLink = () => { const s = source(); return RIFAT_TG + '?text=' + encodeURIComponent('Здравствуйте, Рифат! Пишу из BodyPassport, хочу разбор.' + (s === 'direct' ? '' : `\n\nОткуда узнал: ${s}`)); };
/** Ссылка на запись к автору: вместе с человеком на сайт уходит метка, откуда он пришел, чтобы путь не рвался между тестом и записью. */
export const bookLink = camp => `https://rifataiupov.com/?book=1&utm_source=bodypassport&utm_campaign=${camp}&src=${encodeURIComponent(source())}`;
// экраны: сколько секунд человек провел, сколько раз нажал и сколько раз мимо кнопок (признак «не понял, куда жать»)
let scr = null;
// листание: до какой доли экрана дочитали (v, %) и с какой скоростью листали (s, экранов в секунду). Быстро и до конца = пролистал не читая
const leave = (s, now) => { track('screen', { c: s.name, d: Math.min(1800, (now - s.t) / 1000), n: s.taps, q: s.miss }, false);
  if (s.tall && s.px > 0) track('scroll', { c: s.name, v: Math.round(s.depth * 100), s: Math.round(s.px / innerHeight / Math.max(1, (s.last - s.first) / 1000) * 10) / 10 }, false); };
export function screenView(name) { const now = Date.now();
  if (scr && scr.name !== name) leave(scr, now);
  if (!scr || scr.name !== name) scr = { name, t: now, taps: 0, miss: 0, depth: 0, px: 0, y: scrollY, first: 0, last: 0, tall: false }; }
addEventListener('scroll', () => { if (!scr) return; const h = document.documentElement.scrollHeight, now = Date.now(); scr.tall = h > innerHeight * 1.3;
  scr.depth = Math.max(scr.depth, Math.min(1, (scrollY + innerHeight) / h)); scr.px += Math.abs(scrollY - scr.y); scr.y = scrollY; if (!scr.first) scr.first = now; scr.last = now; }, { passive: true });
// «назад» в первые 3 секунды на экране: человек зашел не туда
addEventListener('popstate', () => { if (!scr) return; const d = (Date.now() - scr.t) / 1000; track('back', { c: scr.name, d }, false); if (d < 3) track('qback', { c: scr.name }, false); });
export const currentScreen = () => scr ? scr.name : '';
// устройство (бета): система, браузер, класс экрана, установлено ли приложение, модель (Android Chrome отдает ее по запросу). Без серийных номеров
export async function deviceInfo() { const n = navigator, ua = n.userAgent || '';
  const os = /iPhone|iPad|iPod/.test(ua) ? 'iOS ' + ((ua.match(/OS (\d+)_/) || [])[1] || '') : /Android/.test(ua) ? 'Android ' + ((ua.match(/Android (\d+)/) || [])[1] || '') : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : 'другое';
  const br = /YaBrowser/.test(ua) ? 'Yandex' : /Telegram/.test(ua) || (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) ? 'Telegram' : /SamsungBrowser/.test(ua) ? 'Samsung' : /CriOS|Chrome/.test(ua) ? 'Chrome' : /FxiOS|Firefox/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'другой';
  let model = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : '';
  try { if (n.userAgentData && n.userAgentData.getHighEntropyValues) { const h = await n.userAgentData.getHighEntropyValues(['model']); if (h.model) model = h.model; } } catch (e) {}
  const sc = screen || {}, w = Math.min(sc.width || 0, sc.height || 0);
  return { os: os.trim(), br, model: String(model).slice(0, 30), cls: w >= 600 ? 'планшет' : w >= 400 ? 'большой' : 'обычный', mem: n.deviceMemory || null, pwa: matchMedia('(display-mode: standalone)').matches || n.standalone === true }; }
addEventListener('pagehide', () => { if (scr) { leave(scr, Date.now()); scr = null; flush(); } });
/** Сведения об устройстве и последних действиях для отчета о проблеме. Без имен и данных клиентов. */
export function diagnostics(extra = {}) {
  const n = navigator, sc = screen || {};
  const ua = n.userAgent || '', os = /iPhone|iPad/.test(ua) ? 'iOS ' + ((ua.match(/OS (\d+[_\d]*)/) || [])[1] || '').replace(/_/g, '.') : /Android/.test(ua) ? 'Android ' + ((ua.match(/Android ([\d.]+)/) || [])[1] || '') : n.platform || '?';
  const br = /YaBrowser/.test(ua) ? 'Yandex' : /Telegram/.test(ua) || window.Telegram?.WebApp?.initData ? 'Telegram' : /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : /Firefox/.test(ua) ? 'Firefox' : '?';
  return { os, br, ua: ua.slice(0, 200), scr: `${sc.width || 0}x${sc.height || 0}@${devicePixelRatio || 1}`, mem: n.deviceMemory || null, cpu: n.hardwareConcurrency || null,
    pwa: matchMedia('(display-mode: standalone)').matches || n.standalone === true, net: n.connection ? n.connection.effectiveType : null, role: role(),
    path: location.pathname, sec: Math.round((Date.now() - t0) / 1000), trail: trail.slice(-30), errors: lastErrors.slice(-5), ...extra };
}

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
addEventListener('pagehide', flush);
setInterval(flush, 30000);

// нажатия: в след пишем только id кнопки (подписи могут содержать имя клиента); 4 нажатия по одному месту за 1,5 с = «злой тап»
let taps = [];
addEventListener('click', e => { const el = e.target.closest && e.target.closest('button,a,label,[role=button],input,select'); const id = el ? (el.id || el.className && String(el.className).split(' ')[0] || el.tagName.toLowerCase()) : '-';
  remember('tap ' + id); if (scr) { scr.taps++; if (id === '-') scr.miss++; } const now = Date.now(); taps = taps.filter(x => now - x.t < 1500 && x.id === id); taps.push({ t: now, id });
  if (taps.length === 4 && id !== '-') track('rage', { c: id }, false); }, { capture: true, passive: true });

// долгие подвисания интерфейса (больше 1 с) на слабых телефонах
try { let n = 0; new PerformanceObserver(l => { for (const x of l.getEntries()) if (x.duration > 1000 && n++ < 3) track('slow', { d: x.duration / 1000 }, false); }).observe({ type: 'longtask', buffered: false }); } catch (e) {}

// ошибки JS: до 5 за вкладку, адреса без параметров и фрагмента (во фрагменте ссылки клиента лежит ключ шифрования)
function err(m, f, l) { const x = { m: clip(m || 'unknown'), f: clip(f || '').split('/').pop(), l: l || 0 }; lastErrors.push(`${x.m} @ ${x.f}:${x.l}`); if (lastErrors.length > 10) lastErrors.shift();
  if (errs++ >= 5) return; track('err', x, false); flush(); }
// чужие скрипты (встроенные браузеры Instagram и Facebook, расширения) и безвредное предупреждение ResizeObserver не наши ошибки
const foreign = (m, f) => /ResizeObserver loop|^Script error\.?$|Java object is gone|window\._M|M_ID/.test(m || '') || (!!f && !String(f).startsWith(location.origin));
addEventListener('error', e => { if (!foreign(e.message, e.filename)) err(e.message, e.filename, e.lineno); });
addEventListener('unhandledrejection', e => { const r = e.reason; if (foreign(r && r.message ? r.message : String(r))) return; err(r && r.message ? r.message : String(r), r && r.stack ? (String(r.stack).match(/\/([\w.-]+\.js):(\d+)/) || [])[1] : '', r && r.stack ? +((String(r.stack).match(/\.js:(\d+)/) || [])[1] || 0) : 0); });

// шкала боли VAS 0–10 и комплаенс: чистые функции в js/vas.js (без DOM, проверяются в tests/api.test.mjs)
export { vasDelta, vasLog, vasSave, vasStats } from './vas.js';
