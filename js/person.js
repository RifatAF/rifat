// Кабинет человека, который пришел сам (ролик → /test → тест осанки → занятия → повторный тест), 24.12.2026, Рифат.
// Один вопрос на экране: «что мне делать сегодня». Кабинет клиента по ссылке специалиста (clientHome в app.js) остается прежним.
// Данные на телефоне: bp_quick, bp_done, bp_pairs_fb (js/quicklog.js), область bp_goal, «нет мяча» bp_noball. Расчеты: js/personplan.js.
import { go, esc, ic, toast, settings } from './app.js';
import { track, bookLink } from './track.js';
import { quickLog, doneLog, pairsFeedback, markPair, savePairsFeedback, mergeCabinet } from './quicklog.js';
import { loadPairs, pairHtml, wireVideos, cardSec, doseText, posterSrc, quickChanges } from './pairs.js';
import { mountFigure, openFigure, publicTest } from './quick.js';
import { FLAGS, safetyOk } from './auth.js';
import { platform, installGuide, canInstall } from './grow.js';
import { personState, personPairs, sessionIds, dayAdvice, packCabinet, unpackCabinet, reminderPlan, reminderIcs, googleCal, GOALS, WEEKS, PROGRAM } from './personplan.js';

const $ = s => document.querySelector(s), LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const fmtD = t => new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'long' }), wday = t => new Date(t).toLocaleDateString('ru', { weekday: 'long' });
const pl = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? b : c;
const KIND = { massage: 'Мячом', stretch: 'Растяжка', strength: 'Укрепление' };
export const goal = () => { const g = LS.get('bp_goal'); return GOALS.some(x => x[0] === g) ? g : ''; }, setGoal = g => LS.set('bp_goal', g || '');
const noBall = () => LS.get('bp_noball') === '1';
const state = () => personState({ log: quickLog(), done: doneLog(), fb: pairsFeedback() });
const sheet = html => { const d = document.createElement('div'); d.className = 'sheet'; d.innerHTML = `<div role="dialog" aria-modal="true">${html}</div>`; document.body.appendChild(d); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.remove(); }); return d; };
const btnLink = 'text-decoration:none;display:flex;align-items:center;justify-content:center';

/** Пары на сегодня (главная и вторая) по последнему тесту и очереди занятий. */
export function todayPlan(rec, t, turn = 0) { const l = personPairs(rec, goal(), t), n = l.length; if (!n) return []; const a = l[turn % n], b = n > 1 ? l[(turn + 1) % n] : null; return b ? [a, b] : [a]; }
const minutes = (pair, t) => Math.max(1, Math.round(sessionIds(pair, t, noBall()).reduce((s, id) => s + cardSec(t.cards[id], pair.side), 0) / 60));
/** Короткий список занятия: картинка, вид, название, дозировка. */
export const planRows = (pair, t) => sessionIds(pair, t, noBall()).map(id => { const c = t.cards[id]; return `<div class="row" style="gap:12px;align-items:center"><img src="${posterSrc(id, c)}" alt="" loading="lazy" width="72" height="56" style="width:72px;height:56px;border-radius:12px;object-fit:cover;flex:none;background:#4273c0">
  <span style="flex:1;min-width:0"><small class="sub" style="display:block;font-size:13px">${KIND[c.type]}</small><b style="display:block;font-size:16px;line-height:1.25">${esc(c.title)}</b><small class="sub" style="display:block;font-size:14px;margin-top:1px">${esc(doseText(c, pair.side))}</small></span></div>`; }).join('');
export const planMinutes = minutes;
/** Где я в программе: 4 недели по 3 занятия и повторный тест в конце. Одна и та же полоса в отчете и на главной. */
export const programMap = s => `<div style="display:grid;grid-template-columns:repeat(${WEEKS},1fr);gap:8px" role="img" aria-label="Сделано занятий: ${s.sessions} из ${s.total}. Идёт неделя ${s.week + 1} из ${WEEKS}">${s.weeks.map((n, i) => `<div style="border-radius:14px;padding:9px 4px 11px;text-align:center;background:${i === s.week && !s.due ? 'var(--brand)' : 'var(--surface-2)'};color:${i === s.week && !s.due ? '#fff' : 'var(--text)'}"><span style="font-size:13px;font-weight:600">${i + 1} нед.</span><span style="display:flex;gap:5px;justify-content:center;margin-top:7px">${Array.from({ length: s.perWeek }, (_, k) => `<i style="width:11px;height:11px;border-radius:50%;background:${k < n ? '#34C759' : i === s.week && !s.due ? 'rgba(255,255,255,.3)' : '#C9D1DF'}"></i>`).join('')}</span></div>`).join('')}</div>`;
const mapNote = s => `<div class="row" style="gap:10px;font-size:15px"><span style="flex:1">Занятий: <b>${s.sessions} из ${s.total}</b></span><span>Повторный тест: <b>${fmtD(s.retestAt)}</b></span></div>`;
/** Карточка программы в отчете: название, ритм, что в ней и когда сравнение. */
export function programCard(rec, t) { const s = personState({ log: [rec], done: [], fb: [] }), z = personPairs(rec, goal(), t).slice(0, 4).map(p => p.zone.title), ball = !noBall() && personPairs(rec, goal(), t).some(p => p.relax.some(id => t.cards[id].type === 'massage'));
  return `<section class="card" style="display:flex;flex-direction:column;gap:12px"><b style="font-size:20px;line-height:1.2">${PROGRAM}</b>${programMap(s)}<p style="font-size:16px;line-height:1.45">3 раза в неделю, до 10 минут. ${fmtD(s.retestAt)} повторите тест и сравните себя с сегодняшним днём.</p>
    <p style="font-size:16px;line-height:1.45"><b>Чередуем:</b> ${esc(z.join(', ').toLowerCase())}.</p><p class="sub" style="font-size:15px;line-height:1.45">Нужны коврик или плед${ball ? ' и теннисный мяч. Мяча нет, занимайтесь без него' : ''}.</p></section>`; }

// ---------- занятие ----------
/** Перед первым занятием и раз в 30 дней: признаки, с которыми сначала к врачу. */
function safety(cont) {
  if (safetyOk()) return cont(); track('pub_safety', null, false);
  const sel = new Set(), d = sheet(`<h2 style="font-size:24px;line-height:1.2">Есть ли у вас сейчас что-то из этого?</h2><p class="sub" style="font-size:15px;margin-top:6px">Отметьте, если есть. Спросим один раз в месяц.</p>
    <div class="group" style="margin-top:12px">${FLAGS.map(([k, x]) => `<label class="chk-row"><input type="checkbox" class="check" value="${k}"><span>${x}</span></label>`).join('')}</div>
    <button class="btn" id="psok" style="margin-top:14px">Ничего из этого нет, начать</button><button class="btn ghost" data-close style="border:0;margin-top:4px">Не сейчас</button>`);
  d.addEventListener('change', e => { e.target.checked ? sel.add(e.target.value) : sel.delete(e.target.value); d.querySelector('#psok').textContent = sel.size ? 'Продолжить' : 'Ничего из этого нет, начать'; });
  d.querySelector('#psok').onclick = () => { d.remove(); if (!sel.size) { track('safety_ok'); LS.set('bp_rf', String(Date.now())); return cont(); }
    track('safety_stop'); const u = sel.has('urgent');
    sheet(`<h2 style="font-size:24px;line-height:1.2">${u ? 'Нужен врач сегодня' : 'Сначала к врачу'}</h2><p style="font-size:16px;line-height:1.45;margin-top:10px">${u ? 'С такими признаками обратитесь за неотложной помощью. Упражнения отложите.' : 'С такими признаками упражнения сейчас могут навредить. Покажитесь врачу. Когда он разрешит нагрузку, возвращайтесь: результат теста останется в программе.'}</p><button class="btn" data-close style="margin-top:16px">Понятно</button>`); };
}
/** Занятие по экранам с голосом (js/pairplayer.js). after(finished) вызывается, когда человек закрыл занятие. */
export async function startSession(pairs, after) {
  const t = await loadPairs(); safety(() => { const box = document.createElement('div');
    box.dataset.plan = JSON.stringify(pairs.map(p => ({ ids: sessionIds(p, t, noBall()), side: p.side || null, zone: p.zone.title })));
    box.addEventListener('bp-pairs-done', e => markPair(e.detail.id, e.detail.on)); box.addEventListener('bp-pairs-feedback', e => savePairsFeedback(e.detail));
    box._closed = fin => after && after(fin);
    import('./pairplayer.js').then(m => m.playPairs(box, 0)).catch(() => toast('Занятие не открылось: проверьте интернет')); });
}

// ---------- кабинет ----------
export async function personHome() {
  const t = await loadPairs(), log = quickLog(), s = state(), last = s.last; if (!last) return publicTest();
  track('client_home'); const day = new Date().toDateString(), was = LS.get('bp_cab_day'); if (was && was !== day) track('cab_return', { n: s.allDays }, false); LS.set('bp_cab_day', day);
  const plan = todayPlan(last, t, s.turn), a = plan[0], all = personPairs(last, goal(), t), min = a ? minutes(a, t) : 0, hasBall = plan.some(p => p.relax.some(id => t.cards[id].type === 'massage')), tip = dayAdvice(s.fb), two = log.length > 1, ch = two ? quickChanges(s.first, last) : [];
  const card = (body, st = '') => `<section class="card" style="display:flex;flex-direction:column;gap:12px;${st}">${body}</section>`, eye = x => `<div class="eyebrow">${x}</div>`;
  const hard = s.fbToday && s.fbToday.pain === 'Сильный';
  // 1. сегодня: повторный тест, сделанное занятие или занятие
  const today = s.due ? card(`${eye('Сегодня')}<b style="font-size:22px;line-height:1.2">Пора повторить тест</b><p class="sub" style="font-size:16px;line-height:1.45">С прошлого теста прошло 4 недели, занятий за это время: ${s.sessions}. Снимите те же 4 фото, и вы увидите, что изменилось.</p><button class="btn" data-act="test">${ic('camera', 's')}Пройти тест · 5 минут</button>${a ? `<button class="btn line" data-act="go">Сначала занятие · ${min} мин</button>` : ''}`, 'border:1.5px solid var(--brand)')
    : s.doneToday ? card(`${eye('Сегодня')}<div class="row" style="gap:12px"><span style="flex:none;width:44px;height:44px;border-radius:50%;background:var(--ok-s);color:var(--ok-t);display:grid;place-items:center">${ic('check', 's')}</span><div><b style="font-size:20px;line-height:1.25">Занятие сделано</b><div class="sub" style="font-size:15px;line-height:1.4;margin-top:2px">Следующее: ${wday(s.next)}, ${fmtD(s.next)}${plan[1] ? '. ' + esc(plan[1].zone.title) : ''}</div></div></div>
      ${hard ? `<p style="font-size:15px;line-height:1.45;background:#FEF2F2;color:#991B1B;border-radius:12px;padding:10px 12px"><b>Вы отметили сильный дискомфорт.</b> Это упражнение больше не делайте, пока его не посмотрит специалист.</p>` : ''}${plan[1] && !hard ? `<button class="link" data-act="second" style="font-size:15px;min-height:44px;text-align:left">Хочу ещё, начать следующее сейчас · ${minutes(plan[1], t)} мин</button>` : ''}`)
    : a ? card(`${eye('Сегодня')}<b style="font-size:22px;line-height:1.2">${s.allDays ? 'Занятие' : 'Первое занятие'} · ${min} мин</b>
      <p class="sub" style="font-size:16px;line-height:1.45">${esc(a.zone.title)}. ${esc(a.zone.plan)}${a.side ? ` Слабее ${a.side === 'RIGHT' ? 'справа' : 'слева'}, там делаем больше.` : ''}</p>${s.gap > 7 ? '<p style="font-size:15px;line-height:1.45">Был перерыв, это нормально. Продолжайте с этого занятия, догонять ничего не нужно.</p>' : ''}
      ${tip && s.gap <= 7 ? `<p style="font-size:15px;line-height:1.45;background:var(--surface-2);border-radius:12px;padding:10px 12px">${tip}</p>` : ''}<div style="display:flex;flex-direction:column;gap:12px">${planRows(a, t)}</div>
      ${hasBall ? `<label class="row" style="gap:12px;min-height:44px;font-size:15px;cursor:pointer"><input type="checkbox" class="check" id="noball"${noBall() ? ' checked' : ''}><span>Нет теннисного мяча, заниматься без него</span></label>` : ''}
      <button class="btn" data-act="go">${ic('play', 's')}Начать занятие</button>`, 'border:1.5px solid var(--brand)') : '';
  // 2. первые шаги: пока человек не закрепился
  const saved = !!LS.get('bp_cab_saved') || platform() === 'installed', rem = !!LS.get('bp_cab_rem');
  const steps = [['Тест осанки', 1], ['Первое занятие', s.allDays > 0], ['Прислать себе ссылку', saved, 'save', 'В WhatsApp или Telegram, чтобы не потерять программу'], ['Поставить в календарь', rem, 'rem', '3 раза в неделю. Рекламы и рассылок нет']], nd = steps.filter(x => x[1]).length;
  const stepRow = ([h, ok, act, sub], i) => `<div class="row" style="gap:12px;align-items:center;min-height:44px"><span style="flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:14px;background:${ok ? 'var(--ok-s)' : 'var(--surface-2)'};color:${ok ? 'var(--ok-t)' : 'inherit'}">${ok ? ic('check', 's') : i + 1}</span><span style="flex:1;font-size:16px;${ok ? 'opacity:.6' : ''}">${h}${sub && !ok ? `<small class="sub" style="display:block;font-size:14px;line-height:1.35">${sub}</small>` : ''}</span>${act && !ok ? `<button class="pill" data-act="${act}">${act === 'save' ? 'Прислать' : 'Поставить'}</button>` : ''}</div>`;
  const first = nd < steps.length ? card(`<div class="row"><b style="flex:1;font-size:18px">Первые шаги</b><span class="sub num" style="font-size:14px">${nd} из ${steps.length}</span></div>${steps.map(stepRow).join('')}`) : '';
  // 3. фигура, 4. путь до повторного теста, 5. все упражнения, 6. разбор
  const nz = r => (r.zones || []).length, col = { better: 'var(--ok-t)', worse: 'var(--over-t)', same: 'var(--text)' };
  const path = two ? card(`${eye('Что изменилось')}<div class="sub" style="font-size:14px">${fmtD(s.first.t)} → ${fmtD(last.t)}, тестов: ${log.length}</div><div class="row" style="font-size:16px"><span style="flex:1">Зоны, где нужна работа</span><b class="num" style="color:${nz(last) < nz(s.first) ? col.better : nz(last) > nz(s.first) ? col.worse : col.same}">${nz(s.first)} → ${nz(last)}</b></div>
      ${ch.map(r => `<div class="row" style="font-size:16px"><span style="flex:1">${r.n}</span><span class="num sub">${r.from}</span><span style="margin:0 8px;color:var(--faint)">→</span><b class="num" style="color:${col[r.trend]}">${r.to}</b></div>`).join('')}<p class="sub" style="font-size:14px;line-height:1.4">Зелёным то, что стало ближе к норме больше чем на погрешность камеры.</p>`) : '';
  const list = all.length ? `<details class="card" id="pall"><summary style="font-size:18px;font-weight:700;cursor:pointer;min-height:44px;display:flex;align-items:center">Все мои упражнения</summary><div id="pallb"></div></details>` : '';
  const book = card(`<div class="row" style="gap:12px;align-items:flex-start"><img src="img/rifat.jpg" alt="Рифат Аюпов" width="56" height="56" style="width:56px;height:56px;border-radius:50%;object-fit:cover;flex:none"><div style="flex:1;min-width:0"><b style="font-size:18px;line-height:1.25">Разбор с Рифатом</b><p class="sub" style="font-size:15px;line-height:1.45;margin-top:4px">${hard ? 'Покажу, чем заменить упражнение, которое дало дискомфорт. ' : ''}По желанию. За 30 минут онлайн проверю точки вручную, объясню, как эти места связаны, и составлю план под вас.</p></div></div>
    <a class="btn line" data-consult="cabinet" href="${bookLink('cabinet')}" target="_blank" rel="noopener" style="${btnLink}">Выбрать день и час · $9</a>`);
  document.body.classList.add('person');
  go(`<div class="scr fade" style="padding-bottom:40px"><div class="pad row" style="padding-top:calc(env(safe-area-inset-top) + 14px)"><h1 style="flex:1">${PROGRAM}</h1><button class="round" id="pset" aria-label="Настройки">${ic('settings')}</button></div>
    <div class="pad" style="display:flex;flex-direction:column;gap:var(--s3);margin-top:var(--s3)">${programMap(s)}${mapNote(s)}${today}${hard ? book : ''}${first}<div id="pfig" style="display:contents"></div>${path}${list}${hard ? '' : book}
    <button class="btn ghost" data-act="share" style="border:0">${ic('share', 's')}Отправить тест другу</button>${s.due ? '' : '<button class="btn ghost" data-act="test" style="border:0">Пройти тест раньше</button>'}<p class="sub" style="font-size:14px;line-height:1.4;text-align:center">Это общие упражнения по снимкам, а не лечение и не диагноз.</p></div></div>`);
  mountFigure($('#pfig'), log);
  $('#pset').onclick = settings; if ($('#noball')) $('#noball').onchange = e => { LS.set('bp_noball', e.target.checked ? '1' : ''); track('cab_noball', { c: e.target.checked ? 'on' : 'off' }, false); const y = scrollY; personHome().then(() => scrollTo(0, y)); };
  const det = $('#pall'); if (det) det.addEventListener('toggle', () => { const b = $('#pallb'); if (!det.open || b.dataset.on) return; b.dataset.on = 1; b.innerHTML = all.map(p => pairHtml(p, 0, t)).join(''); b.querySelectorAll('[data-timer],[data-done]').forEach(x => x.remove()); wireVideos(b); });
  const act = { go: () => startSession(plan, personHome), second: () => startSession([plan[1]], personHome), test: () => publicTest(), save: saveSheet, rem: remindSheet, share: shareTest };
  document.querySelectorAll('[data-act]').forEach(b => b.onclick = () => act[b.dataset.act]());
}
function shareTest() { const url = location.origin + '/test', text = 'Осанка: 4 недели. Бесплатная домашняя программа: тест по 4 фото, занятия до 10 минут и повторный тест через месяц.'; track('share_result', { c: 'cabinet' }, false);
  if (navigator.share) navigator.share({ title: 'Тест осанки BodyPassport', text, url }).catch(() => {}); else navigator.clipboard.writeText(text + ' ' + url).then(() => toast('Ссылка скопирована'), () => prompt('Скопируйте ссылку', url)); }

// ---------- сохранить кабинет ----------
export async function cabinetLink() { return location.origin + '/#me=' + await packCabinet({ v: 1, q: quickLog(), d: doneLog(), f: pairsFeedback(), g: goal() }); }
export async function openCabinetLink(code) { const o = await unpackCabinet(code); mergeCabinet(o); if (o.g && !goal()) setGoal(o.g); LS.set('bp_cab_saved', String(Date.now())); track('cab_restore', null, false); }
async function saveSheet() {
  const url = await cabinetLink().catch(() => ''), pf = platform(), ios = pf.startsWith('ios');
  const d = sheet(`<h2 style="font-size:24px;line-height:1.2">Сохраните программу</h2><p style="font-size:16px;line-height:1.45;margin-top:8px">Результаты хранятся только на этом телефоне, в браузере.${ios ? ' Safari может стереть их, если неделю не заходить на сайт.' : ' Если очистить браузер, они пропадут.'}</p>
    ${url ? `<button class="btn" id="svl" style="margin-top:16px">${ic('share', 's')}Отправить ссылку себе</button><p class="sub" style="font-size:14px;line-height:1.4;margin-top:8px">Например, в «Избранное» Telegram. Откроете её на любом телефоне, и программа вернётся. В ссылке ваши замеры, чужим её не отправляйте.</p>` : ''}
    ${canInstall() ? `<button class="btn line" id="svi" style="margin-top:14px">${ic('download', 's')}Поставить иконку на экран</button>` : ''}<button class="btn ghost" data-close style="border:0;margin-top:6px">Закрыть</button>`);
  const ok = c => { LS.set('bp_cab_saved', String(Date.now())); track('cab_save', { c }, false); };
  if (url) d.querySelector('#svl').onclick = async () => { try { if (navigator.share) await navigator.share({ title: 'Моя программа BodyPassport', url }); else { await navigator.clipboard.writeText(url); toast('Ссылка скопирована. Вставьте её в «Избранное»'); } ok('link'); d.remove(); personHome(); }
    catch (e) { if (e && e.name === 'AbortError') return; prompt('Скопируйте ссылку', url); ok('link'); } };
  if (d.querySelector('#svi')) d.querySelector('#svi').onclick = () => { d.remove(); track('cab_save', { c: 'icon' }, false); installGuide({ link: url || location.origin, client: true, person: true }); };
}
// ---------- напоминания ----------
function remindSheet() {
  let hour = 19; const s = state(), android = /Android/i.test(navigator.userAgent);
  const d = sheet(`<h2 style="font-size:24px;line-height:1.2">Когда вам удобно заниматься?</h2><p class="sub" style="font-size:16px;line-height:1.45;margin-top:8px">Три раза в неделю до 10 минут. Это события в вашем календаре: удалить их можно в любой момент.</p>
    <div class="row" role="group" aria-label="Время" style="gap:8px;margin-top:14px;flex-wrap:wrap">${[[8, 'Утром, 8:00'], [13, 'Днём, 13:00'], [19, 'Вечером, 19:00'], [21, 'Поздно, 21:00']].map(([h, x]) => `<button class="pill" data-h="${h}" aria-pressed="${h === hour}" style="flex:1 1 44%;min-height:48px;font-size:16px">${x}</button>`).join('')}</div>
    <button class="btn" id="rmok" style="margin-top:16px">${ic('calendar', 's')}Добавить в календарь</button><button class="btn ghost" data-close style="border:0;margin-top:4px">Не сейчас</button>`);
  const paint = () => d.querySelectorAll('[data-h]').forEach(b => { const on = +b.dataset.h === hour; b.setAttribute('aria-pressed', on); b.style.background = on ? 'var(--brand)' : ''; b.style.color = on ? '#fff' : ''; }); paint();
  d.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { hour = +b.dataset.h; paint(); });
  d.querySelector('#rmok').onclick = () => { const p = reminderPlan({ hour, doneToday: s.doneToday, retestAt: s.retestAt }), url = location.origin + '/';
    if (android) window.open(googleCal(p, url, Intl.DateTimeFormat().resolvedOptions().timeZone), '_blank', 'noopener');
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([reminderIcs(p, url)], { type: 'text/calendar' })); a.download = 'bodypassport.ics'; a.click(); }
    LS.set('bp_cab_rem', String(Date.now())); track('cab_remind', { n: hour }, false); d.remove(); toast(android ? 'Нажмите «Сохранить» в календаре' : 'Откройте файл и добавьте события'); personHome(); };
}
