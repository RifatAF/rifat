// Кабинет человека, который пришел сам (ролик → /test → тест осанки → занятия → повторный тест), 24.12.2026, Рифат.
// Один вопрос на экране: «что мне делать сегодня». Кабинет клиента по ссылке специалиста (clientHome в app.js) остается прежним.
// Данные на телефоне: bp_quick, bp_done, bp_pairs_fb (js/quicklog.js), область bp_goal, «нет мяча» bp_noball. Расчеты: js/personplan.js.
import { go, esc, ic, toast, settings, clientHome, specBar } from './app.js';
import { track, bookLink, RIFAT_TG } from './track.js';
import { LANG, T, HOME_URL } from './i18n.js';
import { langLinks } from './lang.js';
import { quickLog, doneLog, pairsFeedback, markPair, savePairsFeedback, mergeCabinet, clearCabinet } from './quicklog.js';
import { loadPairs, pairHtml, wireVideos, cardSec, doseText, posterSrc, quickChanges, dayState } from './pairs.js';
import { mountFigure, openFigure, publicTest } from './quick.js';
import { FLAGS, safetyOk } from './auth.js';
import { statsState, statsAsk, statsRow, bindStats, syncStats, statsOpen } from './share-stats.js';
import { platform, installGuide, canInstall } from './grow.js';
import { seal, device } from './core.js';
import { meMail, meOpen, meOut, meDelete, syncMe, loginSheet } from './me-cloud.js';
import { personState, personPairs, sessionIds, dayAdvice, packCabinet, unpackCabinet, cleanCabinet, reminderPlan, reminderIcs, googleCal, GOALS, WEEKS, PROGRAM } from './personplan.js';

const $ = s => document.querySelector(s), LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const fmtD = t => new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'long' }), wday = t => new Date(t).toLocaleDateString('ru', { weekday: 'long' });
const pl = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? b : c;
const KIND = { massage: 'Мячом', stretch: 'Растяжка', strength: 'Укрепление', breath: 'Дыхание' };
export const goal = () => { const g = LS.get('bp_goal'); return GOALS.some(x => x[0] === g) ? g : ''; }, setGoal = g => LS.set('bp_goal', g || '');
const noBall = () => LS.get('bp_noball') === '1';
// упражнения, после которых был сильный дискомфорт: человек сам отметил их в конце занятия
const skipped = () => { try { const l = JSON.parse(LS.get('bp_skip') || '[]'); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; } catch (e) { return []; } };
/** Из упражнений занятия (all) убраны bad; прежние отметки по другим занятиям сохраняются. before: что было убрано до этого занятия. */
const setSkip = (bad, all, before) => LS.set('bp_skip', JSON.stringify([...new Set([...skipped().filter(x => !all.includes(x) || before.includes(x)), ...bad])]));
const state = () => personState({ log: baseLog(), done: doneLog(), fb: pairsFeedback() });
// окно снизу: страница под ним недоступна с клавиатуры, Esc закрывает, фокус возвращается на место
const sheet = html => { const d = document.createElement('div'), app = document.getElementById('app'), was = document.activeElement; d.className = 'sheet'; d.innerHTML = `<div role="dialog" aria-modal="true" tabindex="-1">${html}</div>`; document.body.appendChild(d); app.inert = true;
  const esc1 = e => { if (e.key === 'Escape') d.remove(); }; document.addEventListener('keydown', esc1); d.remove = () => { document.removeEventListener('keydown', esc1); Element.prototype.remove.call(d); if (!document.querySelector('.sheet')) app.inert = false; if (was && was.isConnected) was.focus({ preventScroll: true }); }; d.firstChild.focus({ preventScroll: true }); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.remove(); }); return d; };
const btnLink = 'text-decoration:none;display:flex;align-items:center;justify-content:center';

/** Пары на сегодня (главная и вторая) по последнему тесту и очереди занятий. */
export function todayPlan(rec, t, turn = 0) { const l = personPairs(rec, goal(), t).filter(p => sessionIds(p, t, noBall(), skipped()).length), n = l.length; if (!n) return []; const a = l[turn % n], b = n > 1 ? l[(turn + 1) % n] : null; return b ? [a, b] : [a]; }
const minutes = (pair, t) => Math.max(1, Math.round(sessionIds(pair, t, noBall(), skipped()).reduce((s, id) => s + cardSec(t.cards[id], pair.side), 0) / 60));
/** Область словами человека («Поясница и живот»), а не названием мышцы. */
export const areaName = z => (GOALS.find(g => g[0] === (z.of || z.id)) || [])[1] || z.title;
const NEED = { 'коврик': 'коврик или плед', 'мяч': 'теннисный мяч', 'стена': 'свободная стена', 'полотенце': 'полотенце', 'стул': 'стул' };
/** Что приготовить к занятию: собирается из упражнений (поле need в data/pairs.json). */
export const needs = (pair, t) => Object.keys(NEED).filter(k => sessionIds(pair, t, noBall(), skipped()).some(id => (t.cards[id].need || []).includes(k)));
/** Человек начал с занятия без камеры: программа идет и без теста, замеров и фигуры в ней нет. Тест можно пройти в любой день. */
export const noTestStart = () => { const n = +LS.get('bp_nt'); return n > 1.7e12 && n <= Date.now() + 864e5 ? n : 0; };
export const startNoTest = () => { if (!quickLog().length && !noTestStart()) LS.set('bp_nt', String(Date.now())); };
const baseLog = () => { const l = quickLog(), n = noTestStart(); return l.length || !n ? l : [{ t: n, by: {}, zones: [], h: 0, nt: 1 }]; };
/** Короткий список занятия: картинка, вид, название, дозировка. */
export const planRows = (pair, t) => sessionIds(pair, t, noBall(), skipped()).map(id => { const c = t.cards[id]; return `<div class="row" style="gap:12px;align-items:center"><img src="${posterSrc(id, c)}" alt="" loading="lazy" width="72" height="56" style="width:72px;height:56px;border-radius:12px;object-fit:cover;object-position:50% ${c.land ? 50 : 15}%;flex:none;background:#4273c0">
  <span style="flex:1;min-width:0"><small class="sub" style="display:block;font-size:13px">${KIND[c.type]}</small><b style="display:block;font-size:16px;line-height:1.25">${esc(c.title)}</b><small class="sub" style="display:block;font-size:14px;margin-top:1px">${esc(doseText(c, pair.side))}</small></span></div>`; }).join('');
export const planMinutes = minutes;
/** Где я в программе: 4 недели по 3 занятия и повторный тест в конце. Одна и та же полоса в отчете и на главной. */
export const programMap = s => `<div style="display:grid;grid-template-columns:repeat(${WEEKS},1fr);gap:8px" role="img" aria-label="Сделано занятий: ${s.sessions} из ${s.total}. Идёт неделя ${s.week + 1} из ${WEEKS}">${s.weeks.map((n, i) => `<div style="border-radius:14px;padding:9px 4px 11px;text-align:center;background:${i === s.week && !s.due ? 'var(--brand)' : 'var(--surface-2)'};color:${i === s.week && !s.due ? '#fff' : 'var(--text)'}"><span style="font-size:13px;font-weight:600">${i + 1} нед.</span><span style="display:flex;gap:5px;justify-content:center;margin-top:7px">${Array.from({ length: s.perWeek }, (_, k) => `<i style="width:11px;height:11px;border-radius:50%;background:${k < n ? '#34C759' : i === s.week && !s.due ? 'rgba(255,255,255,.3)' : '#C9D1DF'}"></i>`).join('')}</span></div>`).join('')}</div>`;
const mapNote = s => `<div class="row" style="gap:10px;font-size:15px;flex-wrap:wrap"><span style="flex:1;white-space:nowrap">Занятий: <b>${s.sessions > s.total ? `${s.sessions}, план ${s.total}` : `${s.sessions} из ${s.total}`}</b></span><span>Повторный тест: <b>${s.due ? 'пора' : fmtD(s.retestAt)}</b></span></div>`;
/** Карточка программы в отчете: название, ритм, что в ней и когда сравнение. */
export function programCard(rec, t) { const s = personState({ log: [rec], done: [], fb: [] }), z = [...new Set(personPairs(rec, goal(), t).map(p => areaName(p.zone)))].slice(0, 4), ball = !noBall() && personPairs(rec, goal(), t).some(p => p.relax.some(id => t.cards[id].type === 'massage'));
  return `<section class="card" style="display:flex;flex-direction:column;gap:12px"><b style="font-size:20px;line-height:1.2">${PROGRAM}</b>${programMap(s)}<p style="font-size:16px;line-height:1.45">3 раза в неделю${rec.m ? '' : ', до 10 минут'}. ${fmtD(s.retestAt)} повторите тест и сравните себя с сегодняшним днём.</p>
    <p style="font-size:16px;line-height:1.45"><b>Чередуем:</b> ${esc(z.join(', ').toLowerCase())}.</p><p class="sub" style="font-size:15px;line-height:1.45">Нужны коврик или плед${ball ? ' и теннисный мяч. Мяча нет, занимайтесь без него' : ''}.</p></section>`; }

// ---------- занятие ----------
/** Перед первым занятием и раз в 30 дней: признаки, с которыми сначала к врачу. */
const PFLAGS = [...FLAGS, ['clot', 'Тромбоз сейчас или раньше, приём препаратов, разжижающих кровь'], ['neckhead', 'Недавняя травма шеи или внезапная сильная головная боль']];
export const doctor = urgent => sheet(`<h2 style="font-size:24px;line-height:1.2">${urgent ? 'Нужен врач сегодня' : 'Сначала к врачу'}</h2><p style="font-size:16px;line-height:1.45;margin-top:10px">${urgent ? 'С такими признаками обратитесь за неотложной помощью. Упражнения отложите.' : 'С такими признаками упражнения сейчас могут навредить. Покажитесь врачу. Когда он разрешит нагрузку, возвращайтесь: программа останется здесь.'}</p><button class="btn" data-close style="margin-top:16px">Понятно</button>`);
/** Те же признаки, что в PFLAGS, коротко и на одном экране: человек без них нажимает одну кнопку, список с галочками видит только тот, у кого что-то есть. ids: какие ключи PFLAGS закрывает строка (проверяет tests/person.test.mjs). */
export const SAFE_SHORT = [['urgent neuro', 'Онемение, покалывание или слабость в руке, ноге или в паху'], ['urgent', 'Проблемы с контролем мочеиспускания'], ['night', 'Сильная боль в покое или ночью, боль растёт с каждым днём'], ['radic', 'Боль в спине отдаёт в ногу ниже колена'], ['neckhead', 'Внезапная сильная головная боль, недавняя травма шеи'],
  ['injury', 'Травма, перелом или операция за последние 3 месяца'], ['cardio', 'Головокружение, обмороки, проблемы с сердцем или давлением'], ['fever', 'Температура, недомогание, резкая потеря веса'], ['preg osteo', 'Беременность, остеопороз, переломы от небольшой нагрузки'], ['onco clot', 'Онкология за последние 5 лет, тромбоз, препараты, разжижающие кровь']];
function safety(cont) {
  // отметка «сначала к врачу» помнится на телефоне: снять галочку и начать заново нельзя, нужен ответ врача
  const stop = LS.get('bp_stop');
  if (stop) { const d = sheet(`<h2 style="font-size:24px;line-height:1.2">Врач разрешил вам упражнения?</h2><p style="font-size:16px;line-height:1.45;margin-top:10px">В прошлый раз вы отметили признак, с которым сначала к врачу.</p><button class="btn line" id="psno" style="margin-top:16px">Ещё нет</button><button class="btn line" id="psyes" style="margin-top:8px">Да, врач разрешил</button>`);
    d.querySelector('#psno').onclick = () => { d.remove(); doctor(stop === 'urgent'); }; d.querySelector('#psyes').onclick = () => { d.remove(); LS.set('bp_stop', ''); LS.set('bp_rf', String(Date.now())); cont(); }; return; }
  if (safetyOk()) return cont(); track('pub_safety', null, false);
  const pass = () => { track('safety_ok'); LS.set('bp_rf', String(Date.now())); cont(); };
  const d0 = sheet(`<h2 style="font-size:22px;line-height:1.2">Есть что-то из этого?</h2><ul style="margin:10px 0 0;padding-left:20px;font-size:15px;line-height:1.35;display:grid;gap:5px">${SAFE_SHORT.map(x => `<li>${x[1]}</li>`).join('')}</ul>
    <button class="btn" id="psnone" style="margin-top:14px">Ничего нет, мне есть 18</button><button class="btn line" id="pssome" style="margin-top:8px">Что-то есть</button><p class="sub" style="font-size:14px;line-height:1.35;margin-top:8px;text-align:center">Это общие упражнения, а не лечение.</p>`);
  d0.querySelector('#psnone').onclick = () => { d0.remove(); pass(); }; d0.querySelector('#pssome').onclick = () => { d0.remove(); which(pass); };
}
function which(pass) {
  const sel = new Set(), d = sheet(`<h2 style="font-size:24px;line-height:1.2">Есть ли у вас сейчас что-то из этого?</h2><p class="sub" style="font-size:15px;margin-top:6px">Отметьте, если есть. Спросим раз в месяц. Ответ остаётся на телефоне.</p>
    <div class="group" style="margin-top:12px">${PFLAGS.map(([k, x]) => `<label class="chk-row"><input type="checkbox" class="check" value="${k}"><span>${x}</span></label>`).join('')}</div>
    <p style="font-size:15px;line-height:1.45;margin-top:12px">Программа для взрослых от 18 лет. Это общие упражнения, а не лечение.</p>
    <button class="btn" id="psok" style="margin-top:12px">Ничего нет, мне есть 18</button><button class="btn ghost" data-close style="border:0;margin-top:4px">Не сейчас</button>`);
  d.addEventListener('change', e => { e.target.checked ? sel.add(e.target.value) : sel.delete(e.target.value); d.querySelector('#psok').textContent = sel.size ? 'Продолжить' : 'Ничего нет, мне есть 18'; });
  d.querySelector('#psok').onclick = () => { d.remove(); if (!sel.size) return pass();
    const u = sel.has('urgent'); LS.set('bp_stop', u ? 'urgent' : '1'); LS.set('bp_rf', ''); doctor(u); };
}
/** Занятие по экранам с голосом (js/pairplayer.js). after(finished) вызывается, когда человек закрыл занятие. */
let opening = false;
export async function startSession(pairs, after) {
  if (opening || document.querySelector('.bp-pp')) return; opening = true; // двойное касание не открывает два занятия
  let t; try { t = await loadPairs(); } catch (e) { opening = false; return toast('Занятие не открылось: проверьте интернет'); }
  const fresh = !doneLog().some(r => String(r.id).startsWith('pair:'));
  const begin = () => { opening = true; const box = document.createElement('div');
    box.dataset.plan = JSON.stringify(pairs.map(p => ({ ids: sessionIds(p, t, noBall(), skipped()), side: p.side || null, zone: p.zone.title })));
    box.addEventListener('bp-pairs-done', e => markPair(e.detail.id, e.detail.on)); box.addEventListener('bp-pairs-feedback', e => savePairsFeedback({ ...e.detail, z: pairs[0].zone.of || pairs[0].zone.id }));
    const before = skipped(); box._skip = (bad, all) => setSkip(bad, all, before);
    box._closed = fin => after && after(fin);
    import('./pairplayer.js').then(m => m.playPairs(box, 0)).catch(() => toast('Занятие не открылось: проверьте интернет')).finally(() => { opening = false; }); };
  safety(() => fresh ? getReady(pairs, t, begin) : begin());
  if (document.querySelector('.sheet')) opening = false;
}

/** Перед самым первым занятием: сколько минут, что взять, как это будет. Дальше человек это уже знает, и экран не показываем. */
function getReady(pairs, t, begin) { const d = sheet('<div id="grb"></div>');
  const draw = () => { const p = pairs[0], ball = p.relax.some(id => t.cards[id] && t.cards[id].type === 'massage' && !skipped().includes(id)), row = (i, h, x) => `<div class="row" style="gap:12px;align-items:flex-start">${ic(i, 's')}<span style="flex:1;font-size:17px;line-height:1.4"><b>${h}</b> ${x}</span></div>`;
    d.querySelector('#grb').innerHTML = `<h2 style="font-size:26px;line-height:1.2;padding-right:44px">Первое занятие, около ${minutes(p, t)} минут</h2><p class="sub" style="font-size:16px;line-height:1.4;margin-top:6px">${esc(areaName(p.zone))}. Упражнений: ${sessionIds(p, t, noBall(), skipped()).length}.</p>
      <div style="display:flex;flex-direction:column;gap:16px;margin-top:18px">${row('check', 'Приготовьте:', esc(needs(p, t).map(k => NEED[k]).join(', ') || 'ничего не нужно') + '.')}${row('smartphone', 'Телефон поставьте рядом,', 'чтобы видеть экран. Включите звук.')}${row('play', 'Голос всё объяснит', 'и подождёт, пока вы займёте положение. Потом сам считает время, отдых и смену стороны.')}</div>
      ${ball ? `<label class="row" style="gap:12px;min-height:52px;margin-top:12px;font-size:17px;cursor:pointer"><input type="checkbox" class="check" id="grn"${noBall() ? ' checked' : ''}><span>Мяча нет, занимаюсь без него</span></label>` : ''}
      <button class="btn" id="grgo" style="margin-top:14px">${ic('play', 's')}Начать занятие</button><button class="btn ghost" data-close style="border:0;margin-top:4px">Не сейчас</button>`;
    d.querySelector('#grgo').onclick = () => { d.remove(); begin(); }; if (d.querySelector('#grn')) d.querySelector('#grn').onchange = e => { LS.set('bp_noball', e.target.checked ? '1' : ''); draw(); }; };
  draw(); }

// ---------- кабинет ----------
export async function personHome() {
  const t = await loadPairs(), log = quickLog(), s = state(), last = s.last; if (!last) return publicTest(); const nt = !!last.nt; if (nt) s.due = false;
  track('client_home'); const day = new Date().toDateString(), was = LS.get('bp_cab_day'); if (was && was !== day) track('cab_return', { n: s.allDays }, false); LS.set('bp_cab_day', day);
  const plan = todayPlan(last, t, s.turn), a = plan[0], all = personPairs(last, goal(), t), min = a ? minutes(a, t) : 0, hasBall = plan.some(p => p.relax.some(id => t.cards[id].type === 'massage')), tip = dayAdvice(s.fb), two = log.length > 1, ch = two ? quickChanges(s.first, last) : [];
  const card = (body, st = '') => `<section class="card" style="display:flex;flex-direction:column;gap:12px;${st}">${body}</section>`, eye = x => `<div class="eyebrow">${x}</div>`;
  const sp = from(), hard = s.fbToday && s.fbToday.pain === 'Сильный';
  // занятие начато и брошено на середине: предлагаем закончить, а не хвалим за сделанное
  const ids = a ? sessionIds(a, t, noBall(), skipped()) : [], dn = dayState().done, rest = s.doneToday && !s.fbToday && ids.some(x => dn.includes(x)) ? ids.filter(x => !dn.includes(x)).length : 0;
  // 1. сегодня: сначала вопрос после сильного дискомфорта, потом повторный тест, сделанное занятие или занятие
  const sore = !s.fbToday && s.fb && s.fb.pain === 'Сильный' && +LS.get('bp_painok') !== s.fb.t, off = skipped();
  const today = LS.get('bp_stop') ? card(`${eye('Сегодня')}<b style="font-size:22px;line-height:1.2">Сначала к врачу</b><p style="font-size:16px;line-height:1.45">Вы отметили признак, с которым упражнения могут навредить. Когда врач разрешит нагрузку, продолжим отсюда.</p><button class="btn line" data-act="go">Врач разрешил</button>`)
    : sore ? card(`${eye('Сегодня')}<b style="font-size:22px;line-height:1.2">Дискомфорт после прошлого занятия прошёл?</b><div class="row" style="gap:10px"><button class="btn line" data-act="soreno" style="flex:1">Нет</button><button class="btn line" data-act="soreyes" style="flex:1">Да, прошёл</button></div>`)
    : s.due ? card(`${eye('Сегодня')}<b style="font-size:22px;line-height:1.2">Пора повторить тест</b><p class="sub" style="font-size:16px;line-height:1.45">С прошлого теста прошло 4 недели, занятий за это время: ${s.sessions}. Снимите те же 4 фото, и вы увидите, что изменилось.</p><button class="btn" data-act="test">${ic('camera', 's')}Пройти тест · 5 минут</button>${a ? `<button class="btn line" data-act="go">Сначала занятие · ${min} мин</button>` : ''}`, 'border:1.5px solid var(--brand)')
    : rest ? card(`${eye('Сегодня')}<b style="font-size:22px;line-height:1.2">Осталось ${rest} ${pl(rest, 'упражнение', 'упражнения', 'упражнений')}</b><p class="sub" style="font-size:16px;line-height:1.45">Продолжим с того места, где вы остановились.</p><button class="btn" data-act="go">${ic('play', 's')}Продолжить занятие</button>`, 'border:1.5px solid var(--brand)')
    : s.doneToday ? card(`${eye('Сегодня')}<div class="row" style="gap:12px"><span style="flex:none;width:44px;height:44px;border-radius:50%;background:var(--ok-s);color:var(--ok-t);display:grid;place-items:center">${ic('check', 's')}</span><div><b style="font-size:20px;line-height:1.25">Занятие сделано</b><div class="sub" style="font-size:15px;line-height:1.4;margin-top:2px">Следующее: ${wday(s.next)}, ${fmtD(s.next)}${plan[1] ? '. ' + esc(areaName(plan[1].zone)) : ''}</div></div></div>
      ${hard ? `<p style="font-size:15px;line-height:1.45;background:#FEF2F2;color:#991B1B;border-radius:12px;padding:10px 12px"><b>Вы отметили сильный дискомфорт.</b> Сегодня больше не занимайтесь. Если боль сильная, не проходит или отдаёт в руку или ногу, обратитесь к врачу.</p>` : ''}${plan[1] && !hard ? `<button class="link" data-act="second" style="font-size:15px;min-height:44px;text-align:left">Хочу ещё, начать следующее сейчас · ${minutes(plan[1], t)} мин</button>` : ''}`)
    : a ? card(`${eye('Сегодня')}<b style="font-size:22px;line-height:1.2">${s.allDays ? 'Занятие' : 'Первое занятие'} · ${min} мин</b>
      <p class="sub" style="font-size:16px;line-height:1.45"><b style="color:var(--text)">${esc(areaName(a.zone))}.</b> ${esc(a.zone.plan)}${a.side ? ` ${a.side === 'RIGHT' ? 'Справа' : 'Слева'} отклонение заметнее, там делаем больше.` : ''}</p>${s.gap > 7 ? '<p style="font-size:15px;line-height:1.45">Был перерыв, это нормально. Продолжайте с этого занятия, догонять ничего не нужно.</p>' : ''}
      ${tip && s.gap <= 7 ? `<p style="font-size:15px;line-height:1.45;background:var(--surface-2);border-radius:12px;padding:10px 12px">${tip}</p>` : ''}<div style="display:flex;flex-direction:column;gap:12px">${planRows(a, t)}</div>
      <p style="font-size:16px;line-height:1.45"><b>Понадобится:</b> ${esc(needs(a, t).map(k => NEED[k]).join(', '))}.</p>
      ${hasBall ? `<label class="row" style="gap:12px;min-height:44px;font-size:15px;cursor:pointer"><input type="checkbox" class="check" id="noball"${noBall() ? ' checked' : ''}><span>Нет теннисного мяча, заниматься без него</span></label>` : ''}
      <button class="btn" data-act="go">${ic('play', 's')}Начать занятие</button>`, 'border:1.5px solid var(--brand)') : off.length ? card(`${eye('Сегодня')}<b style="font-size:20px;line-height:1.25">Все упражнения убраны</b><p style="font-size:16px;line-height:1.45">После них был сильный дискомфорт. Покажите их врачу или специалисту. Если разрешат, верните.</p><button class="btn line" data-act="unskip">Вернуть упражнения</button>`) : '';
  // 2. первые шаги: пока человек не закрепился
  const saved = !!LS.get('bp_cab_saved') || !!meMail(), rem = +LS.get('bp_cab_rem') >= last.t;
  const steps = [nt ? ['Тест осанки', 0, 'ptest', '4 фото, 5 минут. Подберём упражнения под вас'] : ['Тест осанки', 1], ['Первое занятие', s.allDays > 0], ...(nt ? [] : [['Сохранить программу', saved, 'save', device.iosWeb ? 'Сейчас сайт открыт внутри другого приложения. Сохраните, чтобы открыть и в Safari' : 'На почту или ссылкой себе, чтобы не потерять']]), ['Поставить в календарь', rem, 'rem', '3 раза в неделю, без рекламы']], nd = steps.filter(x => x[1]).length;
  const stepRow = ([h, ok, act, sub], i) => `<div class="row" style="gap:12px;align-items:center;min-height:44px"><span style="flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:14px;background:${ok ? 'var(--ok-s)' : 'var(--surface-2)'};color:${ok ? 'var(--ok-t)' : 'inherit'}">${ok ? ic('check', 's') : i + 1}</span><span style="flex:1;font-size:16px;${ok ? 'opacity:.6' : ''}">${h}${sub && !ok ? `<small class="sub" style="display:block;font-size:14px;line-height:1.35">${sub}</small>` : ''}</span>${act && !ok ? `<button class="pill" data-act="${act}">${{ save: 'Сохранить', ptest: 'Пройти' }[act] || 'Поставить'}</button>` : ''}</div>`;
  const first = nd < steps.length && !sore ? card(`<div class="row"><b style="flex:1;font-size:18px">Первые шаги</b><span class="sub num" style="font-size:14px">${nd} из ${steps.length}</span></div>${steps.map(stepRow).join('')}`) : '';
  // 3. фигура, 4. путь до повторного теста, 5. все упражнения, 6. разбор
  const col = { better: 'var(--ok-t)', worse: 'var(--over-t)', same: 'var(--text)' };
  const path = two ? card(`${eye('Что изменилось')}<div class="sub" style="font-size:14px">${fmtD(s.first.t)} → ${fmtD(last.t)}, тестов: ${log.length}</div><div class="row" style="font-size:16px"><span style="flex:1">Занятий между тестами</span><b class="num">${personState({ log: [log.at(-2)], done: doneLog().filter(d => d.t < last.t), now: last.t }).sessions}</b></div>
      ${ch.map(r => `<div class="row" style="font-size:16px"><span style="flex:1">${r.n}</span><span class="num sub">${r.from}</span><span style="margin:0 8px;color:var(--faint)">→</span><b class="num" style="color:${col[r.trend]}">${r.to}</b></div>`).join('')}<p class="sub" style="font-size:14px;line-height:1.4">Зелёным то, что изменилось заметно больше погрешности камеры. Поза меняется день ото дня, это не показатель здоровья.</p>`) : '';
  const list = all.length ? `<details class="card" id="pall"><summary style="font-size:18px;font-weight:700;cursor:pointer;min-height:44px;display:flex;align-items:center">Все мои упражнения</summary><div id="pallb"></div>${off.length ? `<p style="font-size:16px;line-height:1.45;margin-top:14px">Убрали из занятий: ${off.map(id => esc((t.cards[id] || {}).title || '')).filter(Boolean).join(', ')}.</p><button class="link" data-act="unskip" style="min-height:44px;font-size:15px">Вернуть их</button>` : ''}</details>` : '';
  const book = card(`<div class="row" style="gap:12px;align-items:flex-start"><img src="img/rifat.jpg" alt="Рифат Аюпов" width="56" height="56" style="width:56px;height:56px;border-radius:50%;object-fit:cover;flex:none"><div style="flex:1;min-width:0"><b style="font-size:18px;line-height:1.25">Разбор с Рифатом</b><p class="sub" style="font-size:15px;line-height:1.45;margin-top:4px">По желанию. Напишите мне в Telegram: проверю точки вручную, объясню, как эти места связаны, и подскажу, что делать.</p></div></div>
    <a class="btn line" data-consult="cabinet" href="${RIFAT_TG}" target="_blank" rel="noopener" style="${btnLink}">Написать в Telegram</a>`);
  document.body.classList.add('person');
  go(`<div class="scr fade" style="padding-bottom:40px"><div class="pad row" style="padding-top:calc(env(safe-area-inset-top) + 14px)"><h1 style="flex:1">${PROGRAM}</h1><button class="round" id="pset" aria-label="Настройки">${ic('settings')}</button></div>
    <div class="pad" style="display:flex;flex-direction:column;gap:var(--s3);margin-top:var(--s3)">${sp && sp.a ? `<p style="font-size:16px;line-height:1.4">Программу для вас подготовил специалист: <b>${esc(sp.a)}</b>. ${sp.b ? 'Он видит, в какие дни вы занимались и был ли дискомфорт.' : ''}</p>` : ''}${programMap(s)}${nt ? `<p style="font-size:15px">Занятий: <b>${s.sessions} из ${s.total}</b></p>` : mapNote(s)}${today}${first}<div id="pask" style="display:contents"></div><div id="pfig" style="display:contents"></div>${path}${list}${hard || sp || LANG !== 'ru' ? '' /* разбор идет на русском */ : book}
    ${saved ? '<button class="btn ghost" data-act="save" style="border:0">Сохранить или открыть на другом телефоне</button>' : ''}<button class="btn ghost" data-act="share" style="border:0">${ic('share', 's')}Отправить тест другу</button>${s.due || nt ? '' : '<button class="btn ghost" data-act="test" style="border:0">Пройти тест раньше</button>'}${LS.get('bp_reports') ? '<button class="btn ghost" id="prep" style="border:0">Отчёт и домашка от специалиста</button>' : ''}<div id="pask2" style="display:contents"></div><p class="sub" style="font-size:14px;line-height:1.4;text-align:center">Это общие упражнения${nt ? '' : ' по снимкам'}, а не лечение и не диагноз.</p></div></div>`);
  langLinks(document.querySelector('.scr')); mountFigure($('#pfig'), log); syncStats(); tellSpecialist(); const home0 = $('#pfig'); sync().then(ch => { if (ch && home0.isConnected && !document.querySelector('.sheet,.bp-pp')) personHome(); });
  // просьба о статистике после первого занятия; строка внизу, когда человек уже решил. Отключить и удалить можно всегда
  const ask = () => { const st0 = statsState(), a1 = $('#pask'), a2 = $('#pask2'); if (!a1) return; if (st0 === 'on') a2.innerHTML = statsRow(); else statsOpen().then(ok => { if (!a1.isConnected) return; if (!ok) { a2.innerHTML = ''; return; } if (!st0 && s.allDays && !nt && !rest && !hard && !sore && !LS.get('bp_stop')) a1.innerHTML = statsAsk(); else if (st0) a2.innerHTML = statsRow(); bindStats(personHome); }); bindStats(personHome); }; ask();
  if ($('#prep')) $('#prep').onclick = () => clientHome(true); specBar(document.querySelector('.scr')); $('#pset').onclick = settings; if ($('#noball')) $('#noball').onchange = e => { LS.set('bp_noball', e.target.checked ? '1' : ''); track('cab_noball', { c: e.target.checked ? 'on' : 'off' }, false); const y = scrollY; personHome().then(() => scrollTo(0, y)); };
  const det = $('#pall'); if (det) det.addEventListener('toggle', () => { const b = $('#pallb'); if (!det.open || b.dataset.on) return; b.dataset.on = 1; b.innerHTML = all.map(p => pairHtml(p, 0, t)).join(''); b.querySelectorAll('[data-timer],[data-done]').forEach(x => x.remove()); wireVideos(b); });
  const act = { ptest: () => publicTest(true), go: () => startSession(plan, personHome), second: () => startSession([plan[1]], personHome), test: () => s.due || !s.sessions ? publicTest() : earlyTest(s), soreyes: () => { LS.set('bp_painok', String(s.fb.t)); personHome(); }, soreno: () => { LS.set('bp_stop', '1'); personHome().then(() => doctor(false)); }, save: saveSheet, rem: remindSheet, unskip: () => { LS.set('bp_skip', '[]'); personHome(); }, share: shareTest };
  document.querySelectorAll('[data-act]').forEach(b => b.onclick = () => act[b.dataset.act]());
}
/** Тест раньше срока начинает новые 4 недели: предупреждаем, чтобы счет занятий не пропал неожиданно. */
function earlyTest(s) { const d = sheet(`<h2 style="font-size:24px;line-height:1.2">Начать новые 4 недели?</h2><p style="font-size:16px;line-height:1.45;margin-top:10px">Сейчас сделано ${s.sessions} из ${s.total}. После нового теста счёт занятий начнётся заново. Сравнивать лучше ${fmtD(s.retestAt)}: за меньший срок разницу легко спутать с погрешностью камеры.</p><button class="btn" data-close style="margin-top:16px">Продолжить программу</button><button class="btn ghost" id="etgo" style="border:0;margin-top:4px">Всё равно пройти тест</button>`); d.querySelector('#etgo').onclick = () => { d.remove(); publicTest(); }; }
function shareTest() { const url = location.origin + HOME_URL + '?for=me&ref=friend', text = T('Осанка: 4 недели. Бесплатная домашняя программа: тест по 4 фото, занятия до 10 минут и повторный тест через месяц.'); track('share_result', { c: 'cabinet' }, false);
  if (navigator.share) navigator.share({ title: T('Тест осанки BodyPassport'), text, url }).catch(() => {}); else navigator.clipboard.writeText(text + ' ' + url).then(() => toast('Ссылка скопирована'), () => prompt('Скопируйте ссылку', url)); }

// ---------- сохранить кабинет ----------
const cabinet = () => ({ v: 1, q: quickLog(), d: doneLog(), f: pairsFeedback(), g: goal(), n: skipped(), x: LS.get('bp_stop') || '', ...(from() || {}) });
/** Программу передал специалист: { a: имя, b: ящик для отметок }. */
const from = () => { try { return JSON.parse(LS.get('bp_me_from') || 'null'); } catch (e) { return null; } };
export async function cabinetLink() { return location.origin + HOME_URL + '#me=' + await packCabinet(cabinet()); }
/** Специалист видит, что программу открыли и как идут занятия: зашифровано ключом из ссылки, без замеров. */
let sending = false;
async function tellSpecialist() { const f = from(); if (!f || !f.b || sending || LS.get('bp_acc') === 'pro') return; const byDay = new Map(); for (const r of doneLog()) { const k = new Date(r.t).toDateString(), x = byDay.get(k) || { t: r.t, n: 0 }; x.n++; byDay.set(k, x); }
  for (const r of pairsFeedback()) { const x = byDay.get(new Date(r.t).toDateString()); if (x) x.p = r.pain; } const log = [...byDay.values()].slice(-60), key = f.b.i + JSON.stringify(log); if (LS.get('bp_me_told') === key) return; sending = true;
  try { const body = await seal.encrypt(f.b.k, { type: 'program', log }), r = await fetch('/api/relay?id=' + f.b.i, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body }); if (r.ok || r.status === 410) LS.set('bp_me_told', key); } catch (e) {} finally { sending = false; } }
/** Обмен с копией на почте. На экране ничего не меняется, если новых данных нет. */
const sync = () => syncMe(() => quickLog().length ? cleanCabinet(cabinet()) : null, o => { mergeCabinet(o); takeLink(o, true); });
/** Вход по почте: программа с сервера открывается здесь, а если там пусто, туда уходит программа этого телефона. */
/** after: программы на почте нет; before: вызвать перед переходом на экран программы (уход с главной). */
export function mailLogin(after, before) { const d = loginSheet(sheet, { save: !!quickLog().length, done: async j => { if (j.cabinet) await adopt(cleanCabinet(j.cabinet)); } });
  d._ok = async () => { await sync(); if (!quickLog().length) { toast('Вы вошли. Программы на этой почте ещё нет, начните с теста'); return after ? after() : publicTest(); } LS.set('bp_cab_saved', String(Date.now())); toast('Готово, программа сохранена на почту'); if (before) before(); personHome(); }; }
export { meMail, meOpen, meDelete };
const takeLink = (o, quiet) => { if (o.a || o.b) LS.set('bp_me_from', JSON.stringify({ ...(o.a ? { a: o.a } : {}), ...(o.b ? { b: o.b } : {}) })); if (o.g && !goal()) setGoal(o.g); if (o.n.length) LS.set('bp_skip', JSON.stringify([...new Set([...skipped(), ...o.n])])); if (o.x) LS.set('bp_stop', o.x); if (quiet) return; LS.set('bp_cab_saved', String(Date.now())); track('cab_restore', null, false); };
/** Открыть программу из ссылки. Своя программа на этом телефоне уже есть и это другой человек: спрашиваем, а не смешиваем молча. */
export const openCabinetLink = async code => adopt(await unpackCabinet(code));
async function adopt(o) { const own = quickLog(), same = !own.length || own.some(r => o.q.some(x => x.t === r.t));
  const how = same ? 'add' : await new Promise(ok => { const d = sheet(`<h2 style="font-size:24px;line-height:1.2">На этом телефоне уже есть программа</h2><p style="font-size:16px;line-height:1.45;margin-top:10px">Здесь другая: тест ${fmtD(o.q.at(-1).t)}, занятий ${new Set(o.d.map(r => new Date(r.t).toDateString())).size}. Если это программа другого человека, откройте её на его телефоне.</p><button class="btn" data-h="cancel" style="margin-top:16px">Оставить мою</button><button class="btn line" data-h="add" style="margin-top:8px">Это тоже моя, объединить</button><button class="btn ghost" data-h="replace" style="border:0;margin-top:4px">Заменить мою</button>`), rm = d.remove; let done = false;
    d.remove = () => { rm(); if (!done) { done = true; ok('cancel'); } }; d.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { done = true; rm(); ok(b.dataset.h); }); });
  if (how === 'cancel') throw new Error('cancel'); if (how === 'replace') { clearCabinet(); LS.set('bp_skip', '[]'); LS.set('bp_stop', ''); LS.set('bp_goal', ''); LS.set('bp_me_from', ''); }
  mergeCabinet(o); takeLink(o); }
async function saveSheet() {
  const url = await cabinetLink().catch(() => ''), pf = platform(), ios = pf.startsWith('ios'), mail = meMail(), can = !mail && await meOpen();
  const d = sheet(`<h2 style="font-size:24px;line-height:1.2">Сохраните программу</h2><p style="font-size:16px;line-height:1.45;margin-top:8px">${mail ? `Программа сохранена на почту <b>${esc(mail)}</b>. На другом телефоне нажмите «Войти по почте».` : `Результаты хранятся только на этом телефоне, в браузере.${ios ? ' Safari может стереть их, если неделю не заходить на сайт.' : ' Если очистить браузер, они пропадут.'}`}</p>${can ? `<button class="btn" id="svm" style="margin-top:16px">${ic('mail', 's')}Сохранить на почту</button><p class="sub" style="font-size:14px;line-height:1.4;margin-top:8px">Код из письма, без пароля. Откроется на любом телефоне.</p>` : ''}
    ${url ? `<button class="btn${can || mail ? ' line' : ''}" id="svl" style="margin-top:16px">${ic('share', 's')}Отправить ссылку себе</button><p class="sub" style="font-size:14px;line-height:1.4;margin-top:8px">Например, в «Избранное» Telegram. Откроете её на любом телефоне, и программа вернётся. В ссылке ваши замеры, чужим её не отправляйте.</p>` : ''}
    ${canInstall() ? `<button class="btn line" id="svi" style="margin-top:14px">${ic('download', 's')}Поставить иконку на экран</button>` : ''}<button class="btn ghost" data-close style="border:0;margin-top:6px">Закрыть</button>`);
  const ok = c => { LS.set('bp_cab_saved', String(Date.now())); track('cab_save', { c }, false); };
  if (can) d.querySelector('#svm').onclick = () => { d.remove(); mailLogin(); };
  if (url) d.querySelector('#svl').onclick = async () => { try { if (navigator.share) await navigator.share({ title: T('Моя программа BodyPassport'), url }); else { await navigator.clipboard.writeText(url); toast('Ссылка скопирована. Вставьте её в «Избранное»'); } ok('link'); d.remove(); personHome(); }
    catch (e) { if (e && e.name === 'AbortError') return; prompt('Скопируйте ссылку', url); ok('link'); } };
  if (d.querySelector('#svi')) d.querySelector('#svi').onclick = () => { d.remove(); track('cab_save', { c: 'icon' }, false); installGuide({ link: url || location.origin, client: true, person: true }); };
}
// ---------- напоминания ----------
function remindSheet() {
  let hour = 19; const s = state(), android = /Android/i.test(navigator.userAgent);
  const d = sheet(`<h2 style="font-size:24px;line-height:1.2">Когда вам удобно заниматься?</h2><p class="sub" style="font-size:16px;line-height:1.45;margin-top:8px">Три раза в неделю${(quickLog().at(-1) || {}).m ? '' : ' до 10 минут'}. Это события в вашем календаре: удалить их можно в любой момент.</p>
    <div class="row" role="group" aria-label="Время" style="gap:8px;margin-top:14px;flex-wrap:wrap">${[[8, 'Утром, 8:00'], [13, 'Днём, 13:00'], [19, 'Вечером, 19:00'], [21, 'Поздно, 21:00']].map(([h, x]) => `<button class="pill" data-h="${h}" aria-pressed="${h === hour}" style="flex:1 1 44%;min-height:48px;font-size:16px">${x}</button>`).join('')}</div>
    <button class="btn" id="rmok" style="margin-top:16px">${ic('calendar', 's')}Добавить в календарь</button><button class="btn ghost" data-close style="border:0;margin-top:4px">Не сейчас</button>`);
  const paint = () => d.querySelectorAll('[data-h]').forEach(b => { const on = +b.dataset.h === hour; b.setAttribute('aria-pressed', on); b.style.background = on ? 'var(--brand)' : ''; b.style.color = on ? '#fff' : ''; }); paint();
  d.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { hour = +b.dataset.h; paint(); });
  d.querySelector('#rmok').onclick = () => { const p = reminderPlan({ hour, doneToday: s.doneToday, retestAt: s.retestAt }), url = location.origin + HOME_URL;
    if (android) window.open(googleCal(p, url, Intl.DateTimeFormat().resolvedOptions().timeZone, LANG), '_blank', 'noopener');
    else if (platform().startsWith('ios') || /iPhone|iPad/.test(navigator.userAgent)) { const m = /UNTIL=(\w+)/.exec(p.rule); location.href = '/api/cabinet?' + new URLSearchParams({ a: 'ics', l: LANG, s: p.startS, e: p.endS, rs: p.retestS, re: p.retestE, d: p.days.join(','), u: m[1] }); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([reminderIcs(p, url, LANG)], { type: 'text/calendar' })); a.download = 'bodypassport.ics'; a.click(); }
    LS.set('bp_cab_rem', String(Date.now())); track('cab_remind', { n: hour }, false); d.remove(); toast(android ? 'Нажмите «Сохранить» в календаре' : 'Откройте файл и добавьте события'); personHome(); };
}
