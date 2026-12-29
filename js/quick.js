// «Быстрый тест» (ТЗ v4): клиент → согласие → 4 фото → точки с правкой → замер → отчет.
// Фото, точки, выводы и имя клиента хранятся на телефоне специалиста (IndexedDB кабинета). Наружу только отчет по ссылке, зашифрованный на телефоне.
import { _pro, proHome, clientCard, homeworkLink, programLink, progUrl, pullResults } from './pro.js';
import { go, esc, ic, toast, spots, topOf, asClient, clientHome, setBack, specBar } from './app.js';
import { SELF_SAY, selfSay } from './shoot-say.js';
import { LANG, T, HOME_URL } from './i18n.js';
import { C, voice, cam, startCamera, stopCamera, detectStill, initPose, startMotion, phone, cameraBlocked, openInBrowserSheet, prefetchPose, device, posedFigure, body3D, seal } from './core.js';
import { poseOf } from './pose-figure.js';
import { VIEWS as REQ, ALL_VIEWS as VIEWS, EDIT_POINTS, POINT_NAMES, quickMetrics, summaryOf, ALGO, viewMetrics, observations, frameIssue, turnIssue, mirrored, ERR as QERR, isOut, LIMIT } from './quick-metrics.js';
import { P, analyze, levelled } from './analysis.js';
import { track, bookLink, RIFAT_TG } from './track.js';
import { noteTest } from './auth.js';
import { matte } from './ds.js';
import qrcode from './qr.js';
import { releaseFor } from './biomechanics-engine.js';
import { PZ, PZN, MID, mergeComplaints, painSpots, painLabel, painCompat, painPlan } from './complaints.js';
import { PHASES, RULES, PER_WEEK, planState } from './homeplan.js';
import { loadPairs, pickPairs, pairsSection, wireVideos, quickChanges, zoneIds, cardSec, posterSrc } from './pairs.js';
import { coachSec, REST_NEXT } from './coach.js';
import { exMove, exThumbBtn, wireEx3d, drawEx } from './exmove.js';
import { goal, setGoal, areaName } from './person.js';
import { GOALS, PROGRAM, personPairs } from './personplan.js';
import { langBar, langLinks } from './lang.js';
import { laterIcs } from './cabinetdata.js';
import { quickLog, doneLog, dropQuick, saveQuick, markPair, savePairsFeedback, pairsFeedback } from './quicklog.js';

const $ = s => document.querySelector(s);
const CONSENT_VER = '2026-10-v4-draft';
const LEGAL = 'Отчет не является медицинским заключением и не заменяет консультацию врача.';
const MAX_SIDE = 1600;
let Q = null;
// get кабинета для отсутствующей записи возвращает сам запрос IndexedDB, а не undefined
const row = async (st, k) => { const r = await _pro.get(st, k); return r && !(typeof IDBRequest !== 'undefined' && r instanceof IDBRequest) ? r : null; };

// ---------- 1. клиент ----------
export async function quickTest(clientId = null) {
  if (!_pro.needPro()) return;
  if (cameraBlocked()) return openInBrowserSheet();
  const clients = (await _pro.all('clients')).filter(c => !c.demo && !c.nocard), asses = await _pro.all('assessments');
  const last = id => Math.max(0, ...asses.filter(a => a.clientId === id).map(a => a.date));
  const recent = clients.sort((x, y) => (last(y.id) || y.created) - (last(x.id) || x.created)).slice(0, 6);
  Q = { client: clientId ? clients.find(c => c.id === clientId) || null : null, views: {}, date: Date.now() };
  if (Q.client) return consent();
  const num = (v, lo, hi) => { const n = +String(v || '').replace(',', '.'); return n >= lo && n <= hi ? n : 0; };
  // рост задает масштаб замеров в сантиметрах (без него 170 см), вес только для истории клиента; первый тест нового клиента проверяет пробный PRO
  const next = c => { const h = num($('#qhgt').value, 100, 230), kg = num($('#qkg').value, 25, 300);
    Q.client = { ...c, ...(h ? { height: String(Math.round(h)) } : {}), ...(kg ? { weight: String(Math.round(kg * 10) / 10) } : {}) }; _pro.trialGate(Q.client.id, consent); };
  go(`<div class="scr fade"><div class="top-bar"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div class="t"><b>Быстрый тест</b></div></div>
   <div class="pad" style="display:flex;flex-direction:column;gap:var(--s3);margin-top:var(--s2)">
    <p class="sub" style="font-size:15px;line-height:1.45">4 фото клиента в полный рост: спереди, справа, сзади, слева. Точки приложение поставит само.</p>
    <input id="nm" class="field" placeholder="Имя или метка клиента" autocomplete="off" aria-label="Имя или метка клиента">
    <div class="row" style="gap:10px"><input id="qhgt" class="field" type="text" inputmode="numeric" maxlength="3" placeholder="Рост, см" aria-label="Рост, см" style="flex:1;min-width:0"><input id="qkg" class="field" type="text" inputmode="decimal" maxlength="5" placeholder="Вес, кг" aria-label="Вес, кг" style="flex:1;min-width:0"></div>
    <p class="sub" style="font-size:12px;margin-top:-6px">Рост нужен для замеров в сантиметрах, без него считаем 170 см. Вес по желанию, для истории клиента.</p>
    ${recent.length ? `<div class="row" style="flex-wrap:wrap;gap:8px">${recent.map(c => `<button class="pill" data-c="${c.id}">${esc(c.name)}</button>`).join('')}</div>` : ''}
    <button class="btn" id="qnext">Дальше</button>
    <button class="btn ghost" id="qnocard" style="border:0">Без карточки</button>
   </div></div>`);
  $('#back').onclick = () => proHome();
  let pick = null;
  document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { pick = clients.find(c => c.id === b.dataset.c); $('#nm').value = pick.name; $('#qhgt').value = pick.height || ''; $('#qkg').value = pick.weight || '';
    if (pick.height) return next(pick); document.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b)); $('#qhgt').focus(); });
  $('#qnext').onclick = async () => { const n = $('#nm').value.trim(); if (!n) { $('#nm').focus(); $('#nm').placeholder = 'Введите имя или метку'; return; }
    next(clients.find(c => c.name.toLowerCase() === n.toLowerCase()) || { id: _pro.uid(), created: Date.now(), name: n.slice(0, 60), first: n.slice(0, 60), last: '', quick: true }); };
  $('#qnocard').onclick = () => { const d = new Date(); next({ id: _pro.uid(), created: Date.now(), name: 'Без карточки · ' + d.toLocaleDateString('ru', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }), first: 'Клиент', last: '', nocard: true, quick: true }); };
}

// ---------- 2. согласие клиента (ТЗ v4, п. 6; текст утверждает юрист) ----------
function consent() {
  const c = Q.client;
  if (c.consent && c.consent.ver === CONSENT_VER) { Q.consent = { ...c.consent, reused: true }; return startShooting(); }
  const li = (t, s) => `<div style="padding:12px 0;border-top:1px solid var(--line-2)"><b style="font-size:15px">${t}</b><div class="sub" style="font-size:14px;margin-top:3px;line-height:1.4">${s}</div></div>`;
  go(`<div class="scr fade"><div class="top-bar"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div class="t"><b>Согласие клиента</b></div></div>
   <div class="pad" style="margin-top:var(--s2)">
    <p style="font-size:16px;line-height:1.45">Покажите этот экран клиенту${c.nocard ? '' : ': <b>' + esc(c.name) + '</b>'}.</p>
    <div class="card" style="margin-top:12px;padding:4px 16px">
     ${li('Что снимаем', '4 фото в полный рост (спереди, с двух боков, сзади) и значения, измеренные по ним: углы и смещения.')}
     ${li('Зачем', 'Показать вам результат и сравнить его при следующем замере.')}
     ${li('Где хранится', 'На телефоне специалиста. Если специалист отправит вам отчет и домашнее задание ссылкой, они уходят зашифрованными: прочитать их можно только по этой ссылке.')}
     ${li('Сколько хранится', 'Пока специалист работает с вами, но не дольше 3 лет.')}
     ${li('Ваши права', 'Вы можете в любой момент отозвать согласие: специалист удалит фото и замеры.')}
    </div>
    <p class="sub" style="font-size:12px;margin-top:8px">Это не медицинское обследование и не диагноз. Текст согласия на утверждении у юриста.</p>
    <label class="row" style="gap:12px;margin-top:16px;font-size:16px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="qok" style="width:24px;height:24px;flex:none;accent-color:var(--ink)"><span>Клиент прочитал и согласен</span></label>
    <button class="btn" id="qgo" style="margin-top:16px" disabled>${ic('camera', 's')}Начать съемку</button>
   </div></div>`);
  $('#back').onclick = () => quickTest();
  $('#qok').onchange = e => { $('#qgo').disabled = !e.target.checked; };
  $('#qgo').onclick = () => { Q.consent = { at: Date.now(), ver: CONSENT_VER, who: c.nocard ? 'без карточки' : c.name }; c.consent = Q.consent; startShooting(); };
}

// ---------- 3. съемка 4 фото ----------
const SIL = {
  front: '<ellipse cx="50" cy="11" rx="7" ry="8.5"/><path d="M50 20c-9 0-16 3-17 9l-3 26c0 3 4 3 4 0l3-20v27l-2 47c0 3 5 3 5 0l7-42h6l7 42c0 3 5 3 5 0l-2-47V35l3 20c0 3 4 3 4 0l-3-26c-1-6-8-9-17-9z"/>',
  side: '<ellipse cx="50" cy="11" rx="7" ry="8.5"/><path d="M48 20c-6 0-9 4-9 9l1 33-3 50c0 3 5 3 5 0l5-42 3 42c0 3 5 3 5 0l-2-50 2-33c0-5-3-9-7-9z"/>',
};
async function startShooting() {
  Q.wasBack = cam.back; cam.back = true; startMotion(); if (!localStorage.getItem('bp_first_test')) { localStorage.setItem('bp_first_test', String(Date.now())); track('first_test', null, false); }
  track('assess_start', { n: 4, c: 'quick' }, false); shoot(0);
}
// камера в стиле Matte: инклинометр сверху, шаги ракурсов и одна кнопка снизу; id элементов те же, логика общая
const CAM_CSS = `.mt-cam #qhint:empty{display:none}.mt-cam .mt-glass{background:rgba(22,22,23,.72);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.1)}
.mt-inc{display:flex;flex-direction:column;align-items:center;gap:5px;padding:7px 14px 8px;border-radius:18px;min-width:150px}.mt-inc span{font:500 11px Inter,system-ui;color:#98989D;letter-spacing:.02em}
.mt-inc b{font:600 17px 'JetBrains Mono',ui-monospace,monospace;color:#fff}.mt-inc i{position:relative;display:block;width:110px;height:6px;border-radius:3px;background:rgba(255,255,255,.14)}
.mt-inc i:after{content:'';position:absolute;left:50%;top:-2px;width:1px;height:10px;background:rgba(255,255,255,.5)}.mt-inc em{position:absolute;top:-1px;left:50%;width:14px;height:8px;margin-left:-7px;border-radius:4px;background:#30D158;transition:transform .12s}
.mt-chip{font:500 11.5px 'JetBrains Mono',ui-monospace,monospace;color:#E5E5EA;padding:6px 10px;border-radius:12px;line-height:1.35}
.mt-steps{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}.mt-steps div.opt{border:1px dashed rgba(255,255,255,.22)}.mt-steps div.opt.on{border-style:solid}.mt-steps div{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 0;border-radius:16px;font:500 12px Inter,system-ui;color:#98989D;border:1px solid transparent}
.mt-steps div.on{color:#0EA5E9;border-color:rgba(14,165,233,.6);background:rgba(14,165,233,.12)}.mt-steps div.ok{color:#E5E5EA}.mt-steps svg{width:22px;height:22px}
.mt-shot{flex:1;height:56px;border:0;border-radius:9999px;background:#0EA5E9;color:#00131D;font:600 17px Inter,system-ui;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 10px 30px rgba(14,165,233,.35);cursor:pointer}`;
const STEP_IC = { front: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2.6"/><path d="M8.5 9h7l-.8 6.5H13l-.5 6.5h-1L11 15.5H9.3z"/></svg>', back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="5" r="2.4"/><path d="M8.5 9h7l-.8 6.5H13l-.5 6.5h-1L11 15.5H9.3z"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 12h12M12 7l5 5-5 5M20 5v14"/></svg>',
  squat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4.5" r="2.2"/><path d="M12 7.5v5.5M6 10h12M12 13l-4 2 1 6M12 13l4 2-1 6"/></svg>', left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M20 12H8M12 7l-5 5 5 5M4 5v14"/></svg>' };
const OPT_NOTE = '<div style="font:400 13px Inter,system-ui;line-height:1.35;color:#C7C7CC;margin-top:6px">Для точности: видно, как колени и таз ведут себя под нагрузкой. Можно пропустить.</div>';
function camMatte(i, v) {
  return `<div class="cam qcam mt-cam" style="display:flex;flex-direction:column"><style>${CAM_CSS}</style>
    <video id="qv" playsinline muted style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000"></video>
    <svg viewBox="0 0 100 120" preserveAspectRatio="xMidYMid meet" style="position:absolute;left:50%;top:8%;height:84%;transform:translateX(-50%);fill:none;stroke:rgba(14,165,233,.75);stroke-width:.6;stroke-dasharray:2 1.6;pointer-events:none;filter:drop-shadow(0 0 2px rgba(14,165,233,.6))" aria-hidden="true">${v.id === 'front' || v.id === 'back' ? SIL.front : SIL.side}</svg>
    <div style="position:relative;padding:calc(env(safe-area-inset-top) + 10px) 14px 0;display:flex;align-items:flex-start;gap:10px">
      <button class="cam-btn mt-glass" id="qx" aria-label="Закрыть" style="width:44px;height:44px;padding:0;border-radius:50%">${ic('x', 's')}</button>
      <div style="flex:1;display:flex;justify-content:center"><div class="mt-inc mt-glass"><span>${Q.pub ? 'Наклон телефона' : 'Инклинометр'}</span><b id="qinc">0,0°</b><i><em id="qbub"></em></i></div></div>
      <div class="mt-chip mt-glass" id="qlight" style="min-width:44px">Свет<br>…</div></div>
    <div id="qlevel" style="position:absolute;left:50%;top:50%;width:120px;height:3px;margin-left:-60px;border-radius:2px;background:rgba(255,255,255,.7);transition:transform .1s;pointer-events:none"></div>
    ${Q.self ? '<div style="margin:auto 10px 8px;position:relative;text-align:center"><span id="qhint" aria-live="polite" style="display:inline-block;font:700 24px/1.2 Inter,system-ui;padding:10px 16px;border-radius:18px;background:rgba(0,0,0,.72)"></span></div>' : ''}
    <div class="mt-glass" style="margin:${Q.self ? '0' : 'auto'} 10px calc(env(safe-area-inset-bottom) + 10px);position:relative;border-radius:30px;padding:12px">
      <!-- инструкция внизу, а не поверх головы человека в кадре -->
      <div style="padding:2px 6px 12px"><div class="row" style="gap:8px;justify-content:space-between"><span style="font:600 12px 'JetBrains Mono',monospace;color:#0EA5E9;letter-spacing:.04em">${v.opt ? 'ДОП. СНИМОК · НЕОБЯЗАТЕЛЬНО' : `${i + 1} / 4 · ${v.name.toUpperCase()}`}</span>${Q.self ? '' : '<span id="qhint" style="font:600 12px Inter,system-ui;padding:4px 10px;border-radius:9999px;background:rgba(255,255,255,.08)"></span>'}</div>
        <div style="font:700 19px Inter,system-ui;line-height:1.25;margin-top:6px;letter-spacing:-.02em">«${sayOf(v)}»</div>${v.opt ? OPT_NOTE : ''}</div>
      ${Q.pub ? '' : `<div class="mt-steps">${VIEWS.map((w, k) => `<div class="${k === i ? 'on' : Q.views[w.id] ? 'ok' : ''}${w.opt ? ' opt' : ''}">${Q.views[w.id] && k !== i ? '<svg viewBox="0 0 24 24" fill="none" stroke="#30D158" stroke-width="2.4" stroke-linecap="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : STEP_IC[w.id]}${w.short || w.name}${w.opt ? '<span style="font-size:9.5px;margin-top:-3px;opacity:.8">доп.</span>' : ''}</div>`).join('')}</div>`}
      <div style="display:flex;align-items:center;gap:10px;margin-top:12px">${Q.self && !Q.pub ? '' : `<label class="mt-glass" style="height:56px;padding:0 16px;border-radius:9999px;display:grid;place-items:center;font:500 15px Inter,system-ui;cursor:pointer">Загрузить<input type="file" id="qfile" accept="image/*" style="display:none"></label>`}
        <button id="qshot" class="mt-shot" aria-label="Сделать снимок">${ic('camera', 's')}${Q.self ? 'Снять через 5 секунд' : 'Сделать снимок'}</button></div>${Q.self ? '<div style="text-align:center;font:500 13px Inter,system-ui;color:#C7C7CC;margin-top:8px">Встаньте в контур: снимок сделается сам через 3 секунды</div>' : ''}${v.opt ? '<button id="qskip" class="mt-glass" style="width:100%;height:48px;margin-top:8px;border-radius:9999px;color:#fff;font:600 15px Inter,system-ui;cursor:pointer">Пропустить и проверить точки</button>' : ''}
      ${Q.pub ? '' : '<div style="text-align:center;font:400 11.5px Inter,system-ui;color:#98989D;margin-top:8px">Снимок с поправкой на крен телефона</div>'}</div>
    <div id="qflash" style="position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .25s"></div></div>`;
}
/** Съемка для человека, который снимает себя сам и впервые (29.12.2026): человек в кадре целиком над панелью, одна крупная подсказка, без инклинометра и «Свет». */
function camPub(i, v) {
  return `<div class="cam qcam mt-cam" style="display:flex;flex-direction:column"><style>${CAM_CSS}</style>
    <div style="position:relative;flex:1;min-height:0"><video id="qv" playsinline muted style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000"></video>
      <svg viewBox="0 0 100 120" preserveAspectRatio="xMidYMid meet" style="position:absolute;left:50%;top:3%;height:94%;transform:translateX(-50%);fill:none;stroke:rgba(14,165,233,.75);stroke-width:.6;stroke-dasharray:2 1.6;pointer-events:none" aria-hidden="true">${v.id === 'front' || v.id === 'back' ? SIL.front : SIL.side}</svg>
      <div id="qlevel" style="position:absolute;left:50%;top:50%;width:120px;height:3px;margin-left:-60px;border-radius:2px;background:rgba(255,255,255,.7);transition:transform .1s;pointer-events:none"></div>
      <button class="cam-btn mt-glass" id="qx" aria-label="Закрыть" style="position:absolute;left:14px;top:calc(env(safe-area-inset-top) + 10px);width:44px;height:44px;padding:0;border-radius:50%">${ic('x', 's')}</button></div>
    <div style="padding:12px 16px calc(env(safe-area-inset-bottom) + 12px);background:#161617">
      <div style="font-size:15px;font-weight:600;color:#C7C7CC">${v.opt ? 'Необязательный снимок' : `Фото ${i + 1} из 4`}</div>
      <div style="font-weight:700;font-size:20px;line-height:1.25;margin-top:2px">${sayOf(v)}</div>
      <div id="qhint" aria-live="polite" style="font-weight:700;font-size:20px;line-height:1.25;min-height:50px;margin-top:6px;color:#FDE68A">Включаю камеру</div>
      <div style="display:flex;align-items:center;gap:10px;margin-top:8px"><label class="mt-glass" style="height:52px;padding:0 16px;border-radius:9999px;display:grid;place-items:center;font-weight:500;font-size:16px;cursor:pointer">Загрузить<input type="file" id="qfile" accept="image/*" style="display:none"></label>
        <button id="qshot" class="mt-shot" aria-label="Сделать снимок" style="height:52px">${ic('camera', 's')}Снять через 5 секунд</button></div>
      ${v.opt ? '<button id="qskip" class="mt-glass" style="width:100%;height:48px;margin-top:8px;border-radius:9999px;color:#fff;font-weight:600;font-size:16px;cursor:pointer">Пропустить</button>' : ''}</div>
    <div id="qflash" style="position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .25s"></div></div>`;
}
/** Камера не включилась. Раньше тут была одна строка поверх черного экрана; теперь что нажать и куда идти без камеры. */
function camHelp(name) {
  const d = document.createElement('div'), no = name === 'NotAllowedError'; d.className = 'cam-confirm'; d.id = 'camhelp'; d.setAttribute('role', 'alert');
  d.innerHTML = `<div style="width:100%"><h2 style="font-size:24px;line-height:1.2">${no ? 'Нужен доступ к камере' : 'Камера не включилась'}</h2>
    <p style="font-size:17px;line-height:1.45;margin-top:10px">${no ? 'Нажмите «Попробовать снова» и выберите «Разрешить». Фото останутся на вашем телефоне.' : 'Закройте другие приложения с камерой и попробуйте снова.'}</p>
    ${no ? `<p style="font-size:15px;line-height:1.45;margin-top:8px;color:#C7C7CC">${device.ios ? 'Вопрос не появился? Откройте меню страницы у адреса сайта, «Настройки веб-сайта», «Камера», «Разрешить».' : 'Вопрос не появился? Нажмите значок слева от адреса сайта, «Разрешения», «Камера».'}</p>` : ''}
    <button class="btn white" id="chagain" style="margin-top:16px">Попробовать снова</button><button class="cam-btn" id="chup" style="width:100%;margin-top:8px">Загрузить готовые фото</button><button class="cam-btn" id="chtry" style="width:100%;margin-top:8px">Начать занятие без камеры</button></div>`;
  ($('.qcam') || document.body).appendChild(d);
  // Safari после отказа спрашивает снова только на перезагруженной странице, поэтому перезагружаем и сразу открываем подготовку
  d.querySelector('#chagain').onclick = () => { try { sessionStorage.setItem('bp_again', '1'); } catch (e) {} location.href = HOME_URL + '?for=me'; };
  d.querySelector('#chup').onclick = () => d.remove(); d.querySelector('#chtry').onclick = () => { finish(); tryFirst(); };
}
// ---------- 3а. по ссылке: клиент снимает себя сам (онлайн-работа) ----------
// Фронтальная камера, телефон стоит на полке; кадр в контуре 1,2 с, и снимок делается сам после отсчета. Точки ставит модель,
// клиент их не правит и замеров не видит: фото и точки шифруются на его телефоне и уходят специалисту, тот проверяет точки в кабинете.
const sayOf = v => Q && Q.self ? SELF_SAY[v.id] || v.say : v.say;
const selfText = t => !Q || !Q.self || !t ? t : selfSay(t);
let actx = null;
function beep(f) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; g.gain.value = .15; o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + .12); } catch (e) {} }
function sayIt(t) { const m = voice.muted; voice.muted = false; if (voice.has(t)) voice.say(t); else try { if (window.speechSynthesis) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(T(t)); u.lang = { ru: 'ru-RU', en: 'en-US', ja: 'ja-JP' }[LANG]; speechSynthesis.speak(u); } } catch (e) {} voice.muted = m; }
export async function selfTest(inv) {
  if (cameraBlocked()) return openInBrowserSheet();
  Q = { self: inv, client: { id: 'self', name: inv.n || '', height: inv.h ? String(inv.h) : '' }, views: {}, date: Date.now() };
  track('self_quick_open', null, false); selfIntro();
}
function selfIntro() {
  const inv = Q.self, li = (t, x) => `<div style="padding:12px 0;border-top:1px solid var(--line-2)"><b style="font-size:15px">${t}</b><div class="sub" style="font-size:14px;margin-top:3px;line-height:1.4">${x}</div></div>`;
  const tip = (t) => `<div class="row" style="gap:10px;align-items:flex-start"><span style="color:var(--brand);font-weight:800">•</span><span style="font-size:15px;line-height:1.4">${t}</span></div>`;
  go(`<div class="scr fade" style="padding-bottom:40px"><div class="pad" style="padding-top:calc(env(safe-area-inset-top) + 16px)"><div class="eyebrow">Тест осанки от специалиста</div>
    <h1 style="margin-top:8px">${inv.n ? esc(inv.n) + ', з' : 'З'}дравствуйте!</h1>
    <p class="sub" style="margin-top:8px;font-size:15px;line-height:1.45">${esc(inv.s)} просит вас сделать 4 фото в полный рост: спереди, справа, сзади и слева. Это около 5 минут. Снимки сделаются сами, кнопку нажимать не нужно.</p>
    <div class="card" style="margin-top:14px;display:flex;flex-direction:column;gap:10px"><b style="font-size:17px">Как подготовиться</b>
     ${tip('Одежда по фигуре: шорты или леггинсы и футболка, лучше босиком. Волосы соберите.')}
     ${tip('Поставьте телефон вертикально, экраном к себе: на полку или стул на уровне пояса, отойдите на 2,5–3 метра.')}
     ${tip('Можно на пол: прислоните телефон стоймя к стене, коробке или ножке стула и отойдите дальше, на 3–3,5 метра. Сильно назад не наклоняйте: приложение подскажет.')}
     ${tip('В кадре вы целиком, от макушки до стоп.')}
     ${tip('Встаньте у ровной стены, свет спереди или сбоку, не со спины.')}
     ${tip('Стойте как обычно, не выпрямляйтесь специально.')}</div>
    ${inv.h ? '' : `<input id="shgt" class="field" type="text" inputmode="numeric" maxlength="3" placeholder="Ваш рост, см (по желанию)" aria-label="Рост, см" style="margin-top:14px">`}
    <div class="card" style="margin-top:14px;padding:4px 16px">
     ${li('Что снимаем', '4 фото в полный рост и точки на них: уши, плечи, таз, колени, стопы.')}
     ${li('Кому уходит', `Только специалисту: ${esc(inv.s)}. Фото шифруются на вашем телефоне. На сервере они лежат в зашифрованном виде, пока специалист их не заберет, но не дольше 30 дней. Прочитать их можно только ключом из ссылки.`)}
     ${li('Зачем', 'Специалист проверит точки, посчитает замеры и сравнит их при следующем тесте.')}
     ${li('Ваши права', 'Вы можете в любой момент отозвать согласие: специалист удалит фото и замеры.')}</div>
    <p class="sub" style="font-size:12px;margin-top:8px">Это не медицинское обследование и не диагноз. Текст согласия на утверждении у юриста.</p>
    <label class="row" style="gap:12px;margin-top:16px;font-size:16px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="sok" style="width:24px;height:24px;flex:none;accent-color:var(--ink)"><span>Я прочитал(а) и согласен(на) отправить фото специалисту</span></label>
    <button class="btn" id="sgo" style="margin-top:16px" disabled>${ic('camera', 's')}Начать съемку</button></div></div>`);
  $('#sok').onchange = e => { $('#sgo').disabled = !e.target.checked; };
  $('#sgo').onclick = () => { const h = $('#shgt') ? +String($('#shgt').value).replace(',', '.') : 0; if (h >= 100 && h <= 230) Q.client.height = String(Math.round(h));
    Q.consent = { at: Date.now(), ver: CONSENT_VER, remote: 1 }; Q.wasBack = cam.back; cam.back = false; startMotion(); track('self_quick_start', null, false); beep(660); shoot(REQ.findIndex(w => !Q.views[w.id]) < 0 ? 0 : REQ.findIndex(w => !Q.views[w.id])); };
}
function selfCheck() {
  go(`<div class="scr fade" style="padding-bottom:140px"><div class="pad" style="padding-top:calc(env(safe-area-inset-top) + 16px)"><h1>Проверьте фото</h1>
    <p class="sub" style="margin-top:6px;font-size:15px">Вы целиком в кадре, от макушки до стоп? Если нет, переснимите этот ракурс.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px">${REQ.map((v, i) => { const x = Q.views[v.id];
      return `<div class="card" style="padding:8px;display:flex;flex-direction:column;gap:8px"><div style="aspect-ratio:3/4;border-radius:12px;overflow:hidden;background:var(--surface-2);display:grid;place-items:center">${x ? `<img src="${x.photo}" alt="${v.name}" style="width:100%;height:100%;object-fit:cover">` : `<span class="sub">нет фото</span>`}</div>
       <div class="row" style="justify-content:space-between;gap:6px"><b style="font-size:14px">${v.name}</b><button class="pill" data-re="${i}">${x ? 'Переснять' : 'Снять'}</button></div>${x && x.issue ? `<div style="font-size:12px;color:#FF9F0A;line-height:1.3">${esc(x.issue)}</div>` : ''}</div>`; }).join('')}</div></div>
    <div class="dock"><button class="btn" id="ssend"${REQ.every(v => Q.views[v.id]) ? '' : ' disabled'}>${ic('mail', 's')}Отправить специалисту</button><p class="sub" id="snote" style="font-size:12px;text-align:center;margin-top:6px">Фото зашифруются и уйдут только специалисту: ${esc(Q.self.s)}</p></div></div>`);
  document.querySelectorAll('[data-re]').forEach(b => b.onclick = () => { Q.wasBack = cam.back; cam.back = false; startMotion(); shoot(+b.dataset.re, true); });
  $('#ssend').onclick = selfSend;
}
async function selfSend() {
  const btn = $('#ssend'); btn.disabled = true; btn.textContent = 'Отправляем…';
  const pack = q => ({ type: 'quick', v: 1, date: Q.date, h: +Q.client.height || 0, consent: Q.consent,
    views: Object.fromEntries(REQ.filter(v => Q.views[v.id]).map(v => { const x = Q.views[v.id]; return [v.id, { photo: x.photo, w: x.w, h: x.h, pts: x.pts, roll: x.roll, rollSrc: x.rollSrc || null, ...(Number.isFinite(x.pitch) ? { pitch: x.pitch } : {}) }]; })) });
  try { let body = await seal.encrypt(Q.self.k, pack());
    // запас до лимита ящика 3,5 МБ: темное или пестрое фото весит больше, тогда пересжимаем
    if (body.length > 3.3 * 1024 * 1024) { for (const v of REQ) { const x = Q.views[v.id]; if (!x) continue; const im = await imgOf(x.photo); const cv = document.createElement('canvas'); cv.width = x.w; cv.height = x.h; cv.getContext('2d').drawImage(im, 0, 0); x.photo = cv.toDataURL('image/jpeg', .6); } body = await seal.encrypt(Q.self.k, pack()); }
    const r = await fetch('/api/relay?id=' + encodeURIComponent(Q.self.i), { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body });
    if (!r.ok) throw new Error(r.status === 413 ? 'фото слишком большие' : r.status === 429 ? 'по этой ссылке уже много отправок' : 'ошибка ' + r.status);
    track('self_quick_sent', null, false); const who = Q.self.s; Q = null;
    go(`<div class="scr fade"><div class="pad" style="padding-top:calc(env(safe-area-inset-top) + 40px);text-align:center"><div style="font-size:64px">✓</div><h1 style="margin-top:8px">Готово!</h1>
      <p class="sub" style="margin-top:10px;font-size:16px;line-height:1.45">Фото ушли специалисту: ${esc(who)}. Он проверит точки и пришлет вам отчет.</p></div></div>`);
  } catch (e) { track('self_quick_fail', { c: String(e.message || e).slice(0, 40) }, false); btn.disabled = false; btn.innerHTML = `${ic('mail', 's')}Отправить еще раз`; toast('Не отправилось: ' + (e.message || e) + '. Проверьте интернет'); }
}

// ---------- 3б. публичный быстрый тест: человек с сайта автора снимает себя сам и сразу получает краткий отчет ----------
// Тот же тест, что специалист отправляет клиентам: 4 фото в полный рост и необязательный полуприсед. Фото и точки остаются на телефоне, никуда не уходят.
// Точки ставит камера (специалист их не проверял), поэтому отчет предварительный; проверка вручную и план на 4 недели идут на приеме.
export async function publicTest(now = false) { HOME = null; pubInit();
  let again = ''; try { again = sessionStorage.getItem('bp_again'); sessionStorage.removeItem('bp_again'); } catch (e) {}
  const prev = quickLog().at(-1); prev || now || again ? pubPrep() : doneLog().some(r => String(r.id).startsWith('pair:')) ? pubTried() : pubIntro();
  // встроенный браузер Telegram или Instagram не дает камеру: подсказку показываем поверх описания теста, а не вместо него
  if (cameraBlocked()) { track('pub_inapp'); openInBrowserSheet(); }
}
let HOME = null; // человек начал с главной страницы: «назад» возвращает туда, а не на экран /test
/** Старт с главной: тест или занятие без камеры. area: область уже выбрана на странице. */
export function publicStart({ first = false, area = '', home }) { HOME = home; pubInit(); if (area) setGoal(area);
  if (first && area) return tryFirst(home); pubGoal(first);
  if (!first && cameraBlocked()) { track('pub_inapp'); openInBrowserSheet(); } }
function pubInit() {
  // рост с прошлого теста подставляем: иначе сантиметры «было → сейчас» считались бы по-разному
  const prev = quickLog().at(-1);
  Q = { self: { pub: 1, s: '' }, pub: 1, client: { id: 'self', name: '', height: prev && prev.h ? String(prev.h) : '' }, views: {}, date: Date.now() }; document.body.classList.add('person');
  track('pub_quick_open', null, false); }
/** Первый экран после ролика (упрощен 29.12.2026): что получу, что делать, одна главная кнопка. Язык внизу, подробности на следующих экранах. */
function pubIntro() {
  const step = (n, x) => `<li style="display:flex;gap:12px;align-items:center"><b style="flex:none;width:30px;height:30px;border-radius:50%;background:var(--brand);color:#fff;display:grid;place-items:center;font-size:16px">${n}</b><span style="flex:1;font-size:17px;line-height:1.3">${x}</span></li>`;
  go(`<div class="scr fade"><div class="pad" style="padding-top:calc(env(safe-area-inset-top) + 10px)"><div class="row" style="gap:8px;min-height:44px"><img src="icons/bp7-64.png" alt="" width="26" height="26" style="border-radius:7px"><b style="font-size:15px;flex:1">${PROGRAM}</b><button class="link" id="plogin" style="min-height:44px;font-size:15px" hidden>Войти</button></div>
    <h1 style="font-size:30px;line-height:1.12;margin-top:8px">Узнайте, как вы стоите, за 5 минут</h1><p style="margin-top:8px;font-size:17px;line-height:1.4">4 фото на телефон, и сразу первое занятие под вас.</p>
    <div style="display:flex;gap:16px;align-items:center;margin-top:16px"><ol style="list-style:none;margin:0;padding:0;flex:1;display:grid;gap:14px">${step(1, 'Поставьте телефон на полку')}${step(2, 'Голос скажет, как повернуться')}${step(3, 'Получите свои упражнения')}</ol><img src="img/lp/try-right${LANG === 'ru' ? '' : '-' + LANG}.webp" alt="Пример результата: снимок справа с линиями" width="128" height="160" style="flex:none;width:34%;max-width:150px;height:auto;aspect-ratio:4/5;object-fit:cover;border-radius:16px"></div>
    <p style="margin-top:16px;font-size:16px;line-height:1.4"><b>Бесплатно, без регистрации.</b> Фото не уходят с телефона.</p>
    <p class="sub" style="margin-top:6px;font-size:15px;line-height:1.4">Автор: Рифат Аюпов, кинезиотерапевт, 12 лет практики.</p></div>
    <div class="dock"><button class="btn" id="pnext">Начать тест</button><button class="btn ghost" id="pfirst" style="border:0;margin-top:2px">Сейчас неудобно, занятие без камеры</button></div></div>`);
  const scr = document.querySelector('.scr'); langBar(scr); const ln = langLinks(scr, '?for=me'); if (ln) { ln.style.justifyContent = 'center'; ln.style.padding = '0 12px calc(env(safe-area-inset-bottom) + 8px)'; scr.append(ln); }
  specBar(scr); $('#pnext').onclick = () => pubGoal(); $('#pfirst').onclick = () => pubGoal(true);
  import('./person.js').then(p => p.meOpen().then(ok => { const b = $('#plogin'); if (ok && b) { b.hidden = false; b.onclick = () => p.mailLogin(pubIntro); } })).catch(() => {});
}
const stepBar = n => `<div role="img" aria-label="Шаг ${n} из 3" style="display:flex;gap:6px;flex:1">${[1, 2, 3].map(i => `<i style="flex:1;height:4px;border-radius:2px;background:${i <= n ? 'var(--brand)' : 'var(--line)'}"></i>`).join('')}</div>`;
/** Один вопрос на экран: ответ сразу ведет дальше. Выбор ставит область первой в программе, остальное решает тест. */
function pubGoal(first = false) {
  const g = goal();
  go(`<div class="scr fade" style="padding-bottom:40px"><div class="pad" style="padding-top:calc(env(safe-area-inset-top) + 12px)"><div class="row" style="gap:14px"><button class="round" id="pback" aria-label="Назад">${ic('chevron-left')}</button>${first ? '' : stepBar(1)}</div>
    <h1 style="margin-top:16px">Чему уделить больше внимания?</h1><p class="sub" style="margin-top:8px;font-size:16px;line-height:1.45">${first ? 'По этой области будет первое занятие.' : 'С этого начнём. Остальное подберём по фото.'}</p>
    <div style="display:flex;flex-direction:column;gap:10px;margin-top:18px">${GOALS.map(([k, x]) => `<button class="card" data-g="${k}" aria-pressed="${k === g}" style="display:flex;align-items:center;min-height:60px;padding:0 18px;border:1.5px solid ${k === g ? 'var(--brand)' : 'transparent'};font:600 18px/1.25 var(--font);color:inherit;text-align:left;cursor:pointer"><span style="flex:1">${x}</span>${ic('chevron-right', 's')}</button>`).join('')}</div>
    <button class="btn ghost" id="pskip" style="border:0;margin-top:10px">${first ? 'Не знаю, выберите за меня' : 'Не знаю, пусть решит тест'}</button></div></div>`);
  const nx = () => first ? tryFirst(() => pubGoal(true)) : pubPrep();
  document.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { setGoal(b.dataset.g); nx(); }); $('#pskip').onclick = () => { setGoal(''); nx(); }; $('#pback').onclick = HOME || pubIntro;
}
/** Человек смотрел ролик в метро или на диване: одно напоминание на вечер, чтобы он вернулся к тесту. */
const SITE = 'https://bodypassport.app';
function laterTest() {
  const d = new Date(); d.setHours(20, 0, 0, 0); if (+d < Date.now() + 30 * 6e4) d.setDate(d.getDate() + 1);
  const p = n => String(n).padStart(2, '0'), st = x => `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}T${p(x.getHours())}${p(x.getMinutes())}00`, a = st(d), b = st(new Date(+d + 6e5)), url = SITE + (LANG === 'ru' ? '/test' : HOME_URL), name = T('Тест осанки BodyPassport, 5 минут'); track('pub_later', null, false);
  if (/Android/i.test(navigator.userAgent)) window.open('https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: name, details: url, dates: a + '/' + b }), '_blank', 'noopener');
  // Safari на iPhone не открывает файл, собранный на странице: событие отдает сервер, как и напоминания программы
  else if (device.ios) location.href = '/api/cabinet?' + new URLSearchParams({ a: 'later', l: LANG, s: a, e: b });
  else { const x = document.createElement('a'); x.href = URL.createObjectURL(new Blob([laterIcs(a, b, LANG)], { type: 'text/calendar' })); x.download = 'test-osanki.ics'; x.click(); }
  toast(T('Сохраните событие в календаре. Адрес:') + ' ' + url.slice(8));
}
const PREP_PIC = `<svg viewBox="0 0 320 128" role="img" aria-label="Телефон стоит на уровне пояса, вы в двух-трёх метрах от него" style="width:100%;height:auto;max-height:124px;display:block"><rect width="320" height="128" rx="14" fill="#E9EDF5"/><path d="M14 112H306" stroke="#B4BECF" stroke-width="2"/><path d="M44 66H78V112M50 66V112" stroke="#8793AB" stroke-width="4" fill="none"/><rect x="58" y="36" width="8" height="30" rx="2.5" fill="#0B1B3B"/><path d="M68 51 252 13M68 51 252 111" stroke="#4273C0" stroke-width="1.6" stroke-dasharray="5 5"/><g fill="none" stroke="#0B1B3B" stroke-width="7" stroke-linecap="round"><path d="M262 42V72M262 72 256 108M262 72 268 108M262 46 254 70M262 46 270 70"/></g><circle cx="262" cy="26" r="9" fill="#0B1B3B"/><text x="128" y="105" text-anchor="middle" font-family="inherit" font-size="17" font-weight="700" fill="#0B1B3B">2–3 метра</text></svg>`;
/** Камера сейчас неудобна: сначала занятие по выбранной области, потом тест. Программа под человека все равно начинается с теста. */
async function tryFirst(back) { track('pub_try', null, false);
  try { const m = await import('./person.js'), t = await loadPairs(); m.startSession(m.todayPlan({ by: {}, zones: [] }, t).slice(0, 1), done => done ? pubTried() : doneLog().some(r => String(r.id).startsWith('pair:')) ? (m.startNoTest(), clientHome()) : typeof back === 'function' ? back() : pubPrep()); } catch (e) { toast('Занятие не открылось: проверьте интернет'); } }
function pubTried() { import('./person.js').then(m => m.startNoTest());
  const fb = pairsFeedback().at(-1); if (fb && fb.pain === 'Сильный' && new Date(fb.t).toDateString() === new Date().toDateString()) {
    go(`<div class="scr fade"><div class="pad" style="padding-top:calc(env(safe-area-inset-top) + 40px)"><h1>На сегодня хватит</h1><p style="margin-top:10px;font-size:17px;line-height:1.45">Вы отметили сильный дискомфорт. Сегодня больше не занимайтесь. Если боль сильная, не проходит или отдаёт в руку или ногу, обратитесь к врачу.</p><p style="margin-top:10px;font-size:17px;line-height:1.45">Когда всё пройдёт, возвращайтесь: начнём с теста по фото и подберём другое.</p><button class="btn line" id="tbk" style="margin-top:20px">Понятно</button></div></div>`);
    $('#tbk').onclick = HOME || pubIntro; setBack(HOME || pubIntro); return; }
  go(`<div class="scr fade" style="padding-bottom:40px"><div class="pad" style="padding-top:calc(env(safe-area-inset-top) + 40px)"><span style="width:56px;height:56px;border-radius:50%;background:var(--ok-s);color:var(--ok-t);display:grid;place-items:center">${ic('check')}</span>
    <h1 style="margin-top:16px">Первое занятие сделано</h1><p style="margin-top:10px;font-size:17px;line-height:1.45">Теперь можно подобрать упражнения под вас: 4 фото, 5 минут. Через месяц повторите тест и сравните себя с сегодняшним днём.</p>
    <button class="btn" id="tgo" style="margin-top:20px">Пройти тест</button><button class="btn line" id="tcab" style="margin-top:8px">Продолжить без теста</button><button class="btn ghost" id="plater" style="border:0;margin-top:2px">Напомнить о тесте вечером</button></div></div>`);
  $('#tgo').onclick = pubPrep; $('#tcab').onclick = () => { track('pub_open_cab', { c: 'notest' }, false); clientHome(); }; $('#plater').onclick = laterTest; setBack(HOME || pubIntro);
}
/** Ноутбук без тач-экрана: в полный рост с него не снять, даем код для телефона. */
function phoneCard() { if (matchMedia('(pointer:coarse)').matches || innerWidth < 900) return ''; const c = qrcode(0, 'M'); c.addData(SITE + (LANG === 'ru' ? '/test' : HOME_URL), 'Byte'); c.make();
  return `<div class="card row" style="margin-top:14px;gap:16px;align-items:center"><div style="flex:none;width:128px;height:128px;background:#fff">${c.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div><p style="flex:1;font-size:16px;line-height:1.45"><b>Удобнее с телефона.</b> Наведите на код камеру телефона или откройте на нём ${LANG === 'ru' ? 'bodypassport.app/test' : 'bodypassport.app' + HOME_URL}. Здесь можно загрузить 4 готовых фото.</p></div>`; }
function pubPrep() {
  const tip = (i, t) => `<div class="row" style="gap:12px;align-items:flex-start">${ic(i, 's')}<span style="flex:1;font-size:16px;line-height:1.4">${t}</span></div>`, back = quickLog().filter(r => r.t !== Q.replace).length;
  // главное на одном экране, кнопка всегда видна; все запасные пути в одном списке «Другие варианты»
  go(`<div class="scr fade"><div class="pad" style="padding-top:calc(env(safe-area-inset-top) + 12px)"><div class="row" style="gap:14px"><button class="round" id="pback" aria-label="Назад">${ic('chevron-left')}</button>${back ? '' : stepBar(2)}</div>
    <h1 style="margin-top:12px;font-size:28px;line-height:1.15">${back ? 'Повторный тест' : 'Поставьте телефон'}</h1>${back ? '<p class="sub" style="margin-top:8px;font-size:16px;line-height:1.45">Встаньте так же, как в прошлый раз: та же одежда, то же место. Так сравнение будет точнее.</p>' : ''}
    ${phoneCard()}<div class="card" style="margin-top:12px;display:flex;flex-direction:column;gap:12px">${PREP_PIC}
     ${tip('smartphone', '<b>Телефон на полку или стул,</b> на уровне пояса, экраном к себе.')}
     ${tip('user', '<b>Раздеваться не нужно.</b> Подойдёт одежда, которая не висит мешком.')}
     ${tip('play', '<b>Включите звук.</b> Голос скажет, когда повернуться, снимки сделаются сами.')}
     ${device.ios ? tip('check', '<b>iPhone спросит про движение и камеру.</b> Оба раза нажмите «Разрешить».') : ''}</div>
    <details style="margin-top:8px"${Q.client.height ? ' open' : ''}><summary style="font-size:16px;min-height:44px;display:flex;align-items:center;cursor:pointer">Другие варианты</summary>
     <p style="font-size:16px;line-height:1.45"><b>Мало места.</b> Отойдите насколько можете: на экране должны быть видны и голова, и стопы. Или попросите близкого снять вас спереди, справа, сзади и слева, а здесь нажмите «Загрузить».</p>
     <label for="shgt" style="display:block;font-size:16px;margin-top:14px"><b>Рост, см.</b> По желанию, если нужны сантиметры.</label><input id="shgt" class="field" type="text" inputmode="numeric" maxlength="3" value="${esc(Q.client.height || '')}" placeholder="170" style="margin-top:8px">
     <button class="btn line" id="ptry" style="margin-top:14px"${back ? ' hidden' : ''}>Начать с занятия без камеры</button><button class="btn ghost" id="plater" style="border:0;margin-top:2px">Напомнить вечером в календаре</button></details></div>
    <div class="dock"><button class="btn" id="sgo">${ic('camera', 's')}Включить камеру</button><p class="sub" style="font-size:14px;line-height:1.35;margin-top:8px;text-align:center">Нажимая, вы подтверждаете: вам есть 18 лет, и вы понимаете, что это не диагноз и не замена врачу.</p></div></div>`);
  if (!cameraBlocked()) prefetchPose(); // модель качается, пока человек читает и ставит телефон, а не когда он уже стоит перед камерой
  $('#plater').onclick = laterTest; $('#ptry').onclick = tryFirst;
  track('pub_prep', null, false);
  $('#pback').onclick = () => quickLog().length || +localStorage.getItem('bp_nt') ? clientHome() : pubGoal();
  $('#sgo').onclick = () => { if (cameraBlocked()) return openInBrowserSheet(); const h = +String($('#shgt').value).replace(',', '.'); Q.client.height = h >= 100 && h <= 230 ? String(Math.round(h)) : '';
    Q.consent = { at: Date.now(), ver: CONSENT_VER, local: 1 }; Q.wasBack = cam.back; cam.back = false; startMotion(); voice.unlock(); track('pub_quick_start', null, false); beep(660);
    const nx = REQ.findIndex(w => !Q.views[w.id]); shoot(nx < 0 ? 0 : nx); };
}
function pubCheck() {
  const sq = Q.views.squat, done = REQ.every(v => Q.views[v.id] && Q.views[v.id].pts); // без человека в кадре отчёта нет
  go(`<div class="scr fade" style="padding-bottom:150px"><div class="pad" style="padding-top:calc(env(safe-area-inset-top) + 16px)"><h1>Проверьте фото</h1>
    <p class="sub" style="margin-top:6px;font-size:15px">Вы целиком в кадре, от макушки до стоп? Если нет, переснимите этот ракурс.</p>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px">${REQ.map((v, i) => { const x = Q.views[v.id];
      return `<div class="card" style="padding:8px;display:flex;flex-direction:column;gap:8px"><div style="aspect-ratio:3/4;border-radius:12px;overflow:hidden;background:var(--surface-2);display:grid;place-items:center">${x ? `<img src="${x.photo}" alt="${v.name}" style="width:100%;height:100%;object-fit:cover">` : '<span class="sub">нет фото</span>'}</div>
       <div class="row" style="justify-content:space-between;gap:6px;flex-wrap:wrap"><b style="font-size:14px">${v.name}</b><button class="pill" data-re="${i}">${x ? 'Переснять' : 'Снять'}</button></div>${x && x.issue ? `<div style="font-size:12px;color:#FF9F0A;line-height:1.3">${esc(x.issue)}</div>` : ''}</div>`; }).join('')}</div>
    <div class="card" style="margin-top:12px;display:flex;align-items:center;gap:12px"><div style="flex:1"><b style="font-size:15px">Полуприсед${sq ? ' · снят' : ''}</b><div class="sub" style="font-size:13px;margin-top:2px;line-height:1.35">Необязательно. Уточняет, как ведут себя колени и таз под нагрузкой.</div></div><button class="pill" id="sqb">${sq ? 'Переснять' : 'Снять'}</button></div></div>
    <div class="dock"><button class="btn" id="pgo"${done ? '' : ' disabled'}>${ic('check', 's')}Показать мой отчёт</button>${done ? '' : '<p class="sub" style="font-size:15px;text-align:center;margin-top:8px">Нужны все 4 фото, где вас видно целиком</p>'}</div></div>`);
  document.querySelectorAll('[data-re]').forEach(b => b.onclick = () => { Q.wasBack = cam.back; cam.back = false; startMotion(); shoot(+b.dataset.re, true); });
  $('#sqb').onclick = () => { Q.wasBack = cam.back; cam.back = false; startMotion(); shoot(REQ.length, true); };
  $('#pgo').onclick = pubResult; setBack(pubPrep);
}
/** Отчет сразу после теста: что увидела камера, фигура, занятие под результат. Главное действие одно: начать занятие. Разбор с автором ниже и ссылкой в доке. */
function pubResult() {
  const h = heightCm(), q = quickMetrics(Q.views, h), zones = zonesOf(q), obs = plainObs(q.by, 3), rec = { t: Q.date, by: q.by, zones, h };
  track('pub_quick_result', null, false);
  // кабинет на этом телефоне: замеры и зоны без фото, чтобы видеть фигуру, делать упражнения и сравнить со следующим тестом
  // «Переснять»: прошлый результат заменяем только теперь, когда новый готов. Бросил на полпути, старый остается
  if (Q.replace) { dropQuick(Q.replace); Q.replace = 0; }
  const saved = saveQuick(rec), again = saved.length > 1;
  go(`<div class="scr fade" style="padding-bottom:200px"><div class="pad" style="padding-top:calc(env(safe-area-inset-top) + 18px)"><h1>${obs.length ? 'Вот что увидела камера' : 'Заметных перекосов камера не нашла'}</h1>
    ${obs.length ? `<div style="display:flex;flex-direction:column;gap:12px;margin-top:14px">${obs.map(t => `<div class="row" style="align-items:flex-start;gap:12px"><span style="flex:none;width:10px;height:10px;border-radius:50%;background:var(--brand);margin-top:8px"></span><b style="font-size:18px;line-height:1.35;flex:1">${t}</b></div>`).join('')}</div><p style="font-size:17px;line-height:1.45;margin-top:12px">Это не болезнь и не диагноз, а то, как вы стояли на фото. Под это мы и подобрали упражнения.</p>`
      : '<p class="sub" style="margin-top:8px;font-size:16px;line-height:1.45">Ниже короткое занятие, для всего тела.</p>'}
    <div id="pfig" style="margin-top:18px"></div>
    <h2 id="pprogh" style="font-size:24px;line-height:1.2;margin-top:26px">${again ? 'Следующие 4 недели' : 'Под это собрана ваша программа'}</h2><div id="pprog" style="margin-top:12px"></div>
    <section class="card" id="pplan" style="margin-top:var(--s3);display:flex;flex-direction:column;gap:12px"><div class="skel" style="height:160px;border-radius:16px"></div></section>
    <p class="sub" style="font-size:14px;margin-top:14px;line-height:1.4">${LEGAL} Это наблюдение положения тела по фото, не диагноз.</p>
    <button class="btn ghost" id="pagain" style="margin-top:8px;border:0">Проверить фото или переснять</button></div>
    <div class="dock"><button class="btn" id="pstart">${ic('play', 's')}${again ? 'Начать занятие' : 'Начать первое занятие'}</button><button class="btn ghost" id="pcab" style="border:0;margin-top:4px">${again ? 'Сравнить с прошлым тестом' : 'Позже, открыть мою программу'}</button></div></div>`);
  mountFigure($('#pfig'), [rec]); setBack(() => clientHome());
  const home = c => { track('pub_open_cab', { c }, false); clientHome(); };
  import('./person.js').then(async m => { const t = await loadPairs(), host = $('#pplan'); if (!host) return; const plan = m.todayPlan(rec, t), a = plan[0]; if (!a) { host.remove(); $('#pprogh').remove(); $('#pprog').remove(); $('#pstart').remove(); return; } $('#pprog').innerHTML = m.programCard(rec, t); const gz = goal(), f = gz && a.zone.id === gz ? `Начинаем с области, которую вы выбрали.${a.extra ? ' В следующий раз займёмся тем, что показали фото.' : ''} ` : a.fact && a.fact.n ? `У вас ${esc(a.fact.text)}. ` : '';
    host.innerHTML = `<div class="eyebrow">${again ? 'Следующее' : 'Первое'} занятие · ${m.planMinutes(a, t)} мин</div><b style="font-size:20px;line-height:1.25">${esc(m.areaName(a.zone))}</b><p class="sub" style="font-size:16px;line-height:1.45">${f}${esc(a.zone.plan)}</p><div style="display:flex;flex-direction:column;gap:12px">${m.planRows(a, t)}</div>`;
    track('pub_pairs', null, false); $('#pstart').onclick = () => m.startSession(plan, () => home('session')); }).catch(() => { const x = $('#pplan'), st = $('#pstart'); if (x) x.innerHTML = '<p class="sub">Упражнения не загрузились. Проверьте интернет и нажмите «Начать первое занятие» ещё раз.</p>'; if (st) st.onclick = () => home('retry'); });
  $('#pcab').onclick = () => home('result');
  // снимки еще в памяти: показываем их и даем переснять один ракурс; после перезагрузки снимаем заново
  $('#pagain').onclick = () => { if (Q && Q.pub && REQ.every(v => Q.views[v.id])) { Q.replace = rec.t; return pubCheck(); } Q = { replace: rec.t, self: { pub: 1, s: '' }, pub: 1, client: { id: 'self', name: '', height: Q.client.height || '' }, views: {}, date: Date.now() }; pubPrep(); };
}
/** Отметки «Сделано» и ответы после тренировки идут в журнал кабинета (js/quicklog.js), а не только в состояние дня. */
function pairsStore(host, where) {
  host.addEventListener('bp-pairs-done', e => markPair(e.detail.id, e.detail.on));
  host.addEventListener('bp-pairs-feedback', e => savePairsFeedback(e.detail));
}
const plural3 = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? b : c;
/** Карточка «Моя фигура» для кабинета человека (js/person.js): один тест спереди и сбоку, несколько тестов было → сейчас. */
export function mountFigure(host, log = quickLog()) {
  if (!host || !log.length) return; const last = log.at(-1), first = log[0], two = log.length > 1, w = 'flex:1;max-width:160px;text-align:center', d = t => new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'long' }), groups = clientGroups(last.zones), TX = { WEAK: '#0759B4', HYPER: '#0759B4', SHORT: '#B91C1C' };
  host.innerHTML = `<section class="card" style="display:flex;flex-direction:column;gap:12px"><div class="row"><span class="eyebrow" style="flex:1">Моя фигура · ${d(last.t)}</span><span style="font-size:13px;font-weight:600;padding:4px 9px;border-radius:999px;background:var(--surface-2)">отклонения увеличены ×${REPORT_GAIN}</span></div>
    <button type="button" id="pf3d" aria-label="Покрутить мою фигуру в 3D" style="border:0;background:none;padding:0;font:inherit;color:inherit;cursor:pointer"><span class="row" id="qfig" style="gap:10px;justify-content:center;align-items:flex-end;min-height:220px"><span data-f="0" style="${w}"></span><span data-f="1" style="${w}"></span></span>
      <span class="row sub" style="gap:10px;justify-content:center;font-size:14px;margin-top:6px"><span style="${w}">${two ? 'Было, ' + d(first.t) : 'Спереди'}</span><span style="${w}">${two ? 'Сейчас' : 'Сбоку'}</span></span></button>
    ${groups.length ? groups.map(g => `<div style="font-size:16px;line-height:1.4"><b style="color:${TX[g.k]}">${g.t}:</b> ${esc(g.list.slice(0, 4).join(', '))}</div>`).join('') : '<p style="font-size:16px;line-height:1.45">Заметных перекосов камера не нашла. Занятия помогут это сохранить.</p>'}
    <button class="btn line" id="q3dbtn">${ic('maximize', 's')}Покрутить фигуру в 3D</button><p class="sub" style="font-size:14px;line-height:1.4">Цвет показывает, что делать с мышцей, а не где болит. Фигура условная, поза ваша. На самом деле отклонения вдвое меньше, чем на картинке.</p></section>`;
  const open = () => { track('cab_3d', null, false); openFigure(last); }; host.querySelector('#q3dbtn').onclick = open; host.querySelector('#pf3d').onclick = open;
  drawFigures(host, two ? [[first, 'right'], [last, 'right']] : [[last, 'front'], [last, 'right']]);
}
export const openFigure = r => showClient({ by: r.by, zones: r.zones, gain: REPORT_GAIN, h: r.h || 170, noEx: true }, '');
async function drawFigures(host, figs) { let any = false; for (const [i, [r, view]] of figs.entries()) { const slot = host.querySelector(`[data-f="${i}"]`); if (!slot || !slot.isConnected) return;
    const im = await asClient(() => posedFigure(zSpots(r.zones), poseOf({ by: r.by, h: r.h || 170 }, REPORT_GAIN), view, 320, 700)).catch(() => null); if (!im) continue;
    im.style.cssText = 'width:100%;height:auto;display:block;border-radius:16px;background:var(--surface-2)'; im.setAttribute('role', 'img'); im.setAttribute('aria-label', 'Фигура в вашей позе'); slot.appendChild(im); any = true; }
  // без WebGL фигуры нет: убираем пустое место
  if (!any) { const f = host.querySelector('#pf3d') || host.querySelector('#qfig'); if (f) f.remove(); } }
/** Блоки кабинета по тестам осанки: фигура (было → стало), что изменилось, упражнения на сегодня, как шли занятия. */
export function mountQuickCab(host, log = quickLog()) {
  if (!host || !log.length) return;
  const last = log.at(-1), first = log[0], two = log.length > 1, fmtD = t => new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'long' });
  const groups = clientGroups(last.zones), obs = plainObs(last.by, 3), ch = two ? quickChanges(first, last) : [];
  const nz = r => (r.zones || []).length, retest = last.t + 28 * 864e5, due = Date.now() >= retest;
  const fb = pairsFeedback().filter(r => r.t > Date.now() - 14 * 864e5), hard = fb.filter(r => r.pain === 'Сильный').at(-1);
  const col = { better: 'var(--ok-t)', worse: 'var(--over-t)', same: 'var(--text)' }, w = 'flex:1;max-width:160px;text-align:center';
  const card = (h, body) => `<div class="card" style="display:flex;flex-direction:column;gap:12px"><div class="eyebrow">${h}</div>${body}</div>`;
  host.innerHTML = card(`Моя фигура · ${fmtD(last.t)}`, `
      <div class="row" id="qfig" style="gap:10px;justify-content:center;align-items:flex-end;min-height:220px"><div data-f="0" style="${w}"></div><div data-f="1" style="${w}"></div></div>
      <div class="row sub" style="gap:10px;justify-content:center;font-size:13px">${two ? `<span style="${w}">Было, ${fmtD(first.t)}</span><span style="${w}"><b style="color:var(--text)">Сейчас</b></span>` : `<span style="${w}">Спереди</span><span style="${w}">Сбоку</span>`}</div>
      ${groups.length ? `<div style="display:flex;flex-direction:column;gap:8px">${groups.map(g => `<div style="font-size:15px;line-height:1.4"><b style="color:${TCOL[g.k]}">${g.t}:</b> ${esc(g.list.join(', '))}</div>`).join('')}</div>`
        : obs.length ? obs.map(t => `<div style="font-size:15px;line-height:1.4">• ${t}</div>`).join('') : '<p class="sub" style="font-size:15px">Заметных перекосов камера не нашла.</p>'}
      <button class="btn line" id="q3dbtn">${ic('maximize', 's')}Покрутить фигуру в 3D</button>
      <p class="sub" style="font-size:12px;line-height:1.4">Типовая фигура в вашей позе по фото, перекосы усилены ×${REPORT_GAIN}. Не диагноз.</p>`)
    + (two ? card('Что изменилось', `<div class="sub" style="font-size:13px">${fmtD(first.t)} → ${fmtD(last.t)} · тестов: ${log.length}</div>
      <div class="row" style="font-size:15px"><span style="flex:1">Зоны, где нужна работа</span><b class="num" style="color:${nz(last) < nz(first) ? col.better : nz(last) > nz(first) ? col.worse : col.same}">${nz(first)} → ${nz(last)}</b></div>
      ${ch.map(r => `<div class="row" style="font-size:15px"><span style="flex:1">${r.n}</span><span class="num sub">${r.from}</span><span style="margin:0 8px;color:var(--faint)">→</span><b class="num" style="color:${col[r.trend]}">${r.to}</b></div>`).join('')}
      <p class="sub" style="font-size:12px;line-height:1.4">Зелёным то, что стало ближе к норме больше чем на погрешность камеры.</p>`)
      : card('Повторный тест', `<div class="row" style="gap:10px;font-size:15px">${ic('calendar', 's')}<span style="flex:1">${due ? 'Пора пройти тест снова' : 'Через 3–4 недели занятий'}</span><b>${fmtD(retest)}</b></div>
      <p class="sub" style="font-size:14px;line-height:1.4">Здесь появится фигура «было → стало» и цифры по каждой зоне.</p>`))
    + card('Упражнения на сегодня', '<div id="qcp"><div class="skel" style="height:120px;border-radius:16px"></div></div>')
    + (fb.length ? card('Как шли занятия · 2 недели', `<div class="row" style="font-size:15px;gap:16px;flex-wrap:wrap"><span><b class="num">${fb.length}</b> <span class="sub">${plural3(fb.length, 'тренировка', 'тренировки', 'тренировок')}</span></span><span><span class="sub">тяжело</span> <b class="num">${fb.filter(r => r.load === 'Тяжело').length}</b></span><span><span class="sub">с дискомфортом</span> <b class="num">${fb.filter(r => r.pain && r.pain !== 'Нет').length}</b></span></div>
      ${hard ? `<p style="font-size:15px;line-height:1.45;background:var(--surface-2);border-radius:12px;padding:10px 12px"><b>${fmtD(hard.t)} была сильная боль.</b> Пропускайте упражнение, которое её дало, и покажите результаты специалисту.</p><a class="btn" href="${RIFAT_TG}" target="_blank" rel="noopener" style="text-decoration:none;display:flex;align-items:center;justify-content:center;color:#fff!important">Разбор с Рифатом: написать в Telegram</a>` : ''}`) : '');
  // фигуры: первый и последний тест спереди, или один тест спереди и сбоку
  const figs = two ? [[first, 'front'], [last, 'front']] : [[last, 'front'], [last, 'right']];
  (async () => { let any = false; for (const [i, [r, view]] of figs.entries()) { const slot = host.querySelector(`[data-f="${i}"]`); if (!slot || !slot.isConnected) return;
      const im = await asClient(() => posedFigure(zSpots(r.zones), poseOf({ by: r.by, h: r.h || 170 }, REPORT_GAIN), view, 320, 700)).catch(() => null); if (!im) continue;
      im.style.cssText = 'width:100%;height:auto;display:block;border-radius:16px;background:var(--surface-2)'; im.setAttribute('role', 'img'); im.setAttribute('aria-label', 'Фигура в вашей позе'); slot.appendChild(im); any = true; }
    // без WebGL фигуры нет: убираем пустое место, остаются зоны и 3D-кнопка
    if (!any) { const f = host.querySelector('#qfig'); if (f) { f.nextElementSibling.remove(); f.remove(); } } })();
  host.querySelector('#q3dbtn').onclick = () => { track('cab_3d', null, false); showClient({ by: last.by, zones: last.zones, gain: REPORT_GAIN, h: last.h || 170, noEx: true }, ''); };
  loadPairs().then(t => { const box = host.querySelector('#qcp'); if (!box) return; const list = pickPairs(last.zones, last.by, t);
    box.innerHTML = pairsSection(list, { t }); wireVideos(box); pairsStore(box, 'cab'); track('cab_pairs', { n: list.length }, false); })
    .catch(() => { const box = host.querySelector('#qcp'); if (box) box.innerHTML = '<p class="sub">Упражнения не загрузились. Проверьте интернет.</p>'; });
}
/** Результат теста по ссылке пришел в кабинет: только ожидаемые поля и типы, иначе отказ (данные с чужого телефона). */
export function cleanSelfQuick(r) {
  if (!r || r.type !== 'quick' || !r.views || typeof r.views !== 'object') throw new Error('bad quick');
  const num = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
  const views = {};
  for (const v of REQ) { const x = r.views[v.id]; if (!x || typeof x !== 'object') continue;
    if (typeof x.photo !== 'string' || x.photo.length > 2e6 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.photo)) throw new Error('bad photo');
    if (!num(x.w, 64, 4000) || !num(x.h, 64, 4000) || !Number.isInteger(x.w) || !Number.isInteger(x.h)) throw new Error('bad size');
    const pts = Array.isArray(x.pts) && x.pts.length === 33 && x.pts.every(p => p && num(p.x, -x.w, 2 * x.w) && num(p.y, -x.h, 2 * x.h)) ? x.pts.map(p => ({ x: p.x, y: p.y, visibility: num(p.visibility, 0, 1) ? p.visibility : 1 })) : null;
    views[v.id] = { photo: x.photo, w: x.w, h: x.h, pts, auto: pts ? pts.map(p => ({ ...p })) : null, roll: num(x.roll, -15, 15) ? x.roll : 0, rollSrc: ['sensor', 'image', 'none'].includes(x.rollSrc) ? x.rollSrc : null, ...(num(x.pitch, -90, 90) ? { pitch: x.pitch } : {}) }; }
  if (!Object.keys(views).length) throw new Error('no views');
  const date = num(r.date, Date.now() - 31 * 864e5, Date.now() + 864e5) ? Math.min(r.date, Date.now()) : Date.now();
  return { views, date, h: num(r.h, 100, 230) ? Math.round(r.h) : 0, consent: r.consent && num(r.consent.at, 1.7e12, 4e12) ? { at: r.consent.at, ver: typeof r.consent.ver === 'string' ? r.consent.ver.slice(0, 40) : '', remote: 1 } : { at: date, ver: '', remote: 1 } };
}
export async function addRemoteQuick(c, r) {
  const x = cleanSelfQuick(r);
  if (!+c.height && x.h) { c.height = String(x.h); await _pro.put('clients', c); }
  const h = +c.height || 0, q = quickMetrics(x.views, h), zones = zonesOf(q), id = _pro.uid();
  const prev = (await _pro.all('assessments')).filter(a => a.clientId === c.id).sort((a, b) => b.date - a.date)[0];
  const a = { id, clientId: c.id, date: x.date, template: 'quick', templateName: 'Быстрый тест · клиент снял себя', quick: { by: q.by, obs: observations(q.by), zones: zones.map(({ id, side, k, key, c, p, d }) => ({ id, side, k, key, ...(c ? { c: 1 } : {}), ...(p ? { p } : {}), ...(d ? { d } : {}) })),
      confirmed: false, algo: ALGO, zEdit: false, gain: REPORT_GAIN, gainOff: false, h: h || 170, hSet: !!h, kg: +c.weight || null, views: REQ.filter(v => x.views[v.id]).map(v => v.id), edited: [] },
    snapshot: q.snapshot, side: q.side, consent: x.consent, note: '', plan: { ex: [], text: '' }, protocol: [], moves: {}, quality: {}, limits: {}, setup: {}, pain: {}, hyp: {}, check: {},
    draft: true, remote: 1, source: 'home', prevId: prev ? prev.id : null, savedAt: null };
  await _pro.put('assessments', a);
  await _pro.put('poses', { assessmentId: id, photos: x.views });
  track('remote_quick_got', { n: a.quick.views.length }, false);
  return id;
}

function shoot(i, single = false) {
  const v = VIEWS[i];
  if (Q.pub) go(camPub(i, v)); else if (matte()) go(camMatte(i, v)); else go(`<div class="cam qcam" style="display:flex;flex-direction:column">
    <video id="qv" playsinline muted style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000"></video>
    <svg viewBox="0 0 100 120" preserveAspectRatio="xMidYMid meet" style="position:absolute;left:50%;top:8%;height:84%;transform:translateX(-50%);fill:none;stroke:rgba(255,255,255,.55);stroke-width:.7;stroke-dasharray:2 1.6;pointer-events:none" aria-hidden="true">${v.id === 'front' || v.id === 'back' ? SIL.front : SIL.side}</svg>
    <div style="position:relative;padding:calc(env(safe-area-inset-top) + 12px) 16px 0;display:flex;align-items:flex-start;gap:12px">
      <div style="flex:1"><div class="cam-status">${v.opt ? 'ДОП. СНИМОК · НЕОБЯЗАТЕЛЬНО' : `${i + 1} / 4 · ${v.name.toUpperCase()}`}</div><div style="font-size:22px;font-weight:700;line-height:1.2;margin-top:4px;text-shadow:0 1px 6px #000">«${sayOf(v)}»</div>${v.opt ? OPT_NOTE : ''}
        <div id="qhint" style="margin-top:8px;font-size:15px;font-weight:600;min-height:22px;text-shadow:0 1px 6px #000"></div></div>
      <button class="cam-btn" id="qx" aria-label="Закрыть" style="width:48px;padding:0">${ic('x', 's')}</button></div>
    <div id="qlevel" style="position:absolute;left:50%;top:50%;width:120px;height:4px;margin-left:-60px;border-radius:2px;background:rgba(255,255,255,.7);transition:transform .1s;pointer-events:none"></div>
    <div style="margin-top:auto;position:relative;padding:0 16px calc(env(safe-area-inset-bottom) + 18px);display:flex;align-items:center;justify-content:space-between">
      ${Q.self && !Q.pub ? '<span style="width:96px"></span>' : '<label class="cam-btn" style="display:grid;place-items:center;cursor:pointer">Загрузить<input type="file" id="qfile" accept="image/*" style="display:none"></label>'}
      <button id="qshot" aria-label="Сделать фото" style="width:78px;height:78px;border-radius:50%;border:5px solid #fff;background:rgba(255,255,255,.25);cursor:pointer"></button>
      ${v.opt ? '<button class="cam-btn" id="qskip">Пропустить</button>' : '<span style="width:96px"></span>'}</div>
    <div id="qflash" style="position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .25s"></div>
   </div>`);
  const video = $('#qv'); let lum = 255, lumT = 0, busy = false;
  const lumCv = document.createElement('canvas'); lumCv.width = lumCv.height = 24;
  cam.onFrame = f => {
    const lv = $('#qlevel'); if (!lv) return; const roll = phone.ok ? phone.roll : 0;
    lv.style.transform = `rotate(${-roll}deg)`; lv.style.background = Math.abs(roll) <= 2 ? '#34D399' : 'rgba(255,255,255,.7)';
    const now = performance.now(); if (now - lumT > 900) { lumT = now; try { const x = lumCv.getContext('2d', { willReadFrequently: true }); x.drawImage(video, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; let s = 0; for (let k = 0; k < d.length; k += 4) s += d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11; lum = s / 576; } catch (e) {} }
    // телефон на полу клиент обычно откидывает назад: снизу под углом корпус в кадре искажается, поэтому просим поставить стоймя (до 15°)
    const h = selfText(Math.abs(roll) > 2.5 && phone.ok ? 'Выровняйте телефон: полоска станет зеленой' : Q.self && phone.ok && Math.abs(phone.pitch) > 15 ? 'Телефон наклонен назад. Поставьте его стоймя, прислоните к опоре' : lum < 45 ? 'Мало света: включите свет или повернитесь к окну' : f.pose ? frameIssue(v.id, f.pose, f.w, f.h) || (Q.self ? turnIssue(v.id, f.pose, Q.mir) : '') : 'Клиент целиком в контуре');
    $('#qhint').textContent = h; $('#qhint').style.color = h ? '#FDE68A' : '#86EFAC'; if (!h) $('#qhint').textContent = 'Можно снимать';
    // человек стоит в трех метрах и экрана не видит: причину, почему нет снимка, говорим вслух (держится 2,5 с, повтор не чаще 7 с)
    if (Q.self && !busy) { if (h !== why) { why = h; whyAt = now; } if (h && now - whyAt > 2500 && now - saidAt > 7000) { saidAt = now; sayIt(h); } }
    // клиент снимает себя сам: кадр в порядке 1,2 с подряд, и запускается отсчет 3 секунды; вышел из контура, отсчет сбрасывается
    if (Q.self && !busy) { if (h) { okSince = 0; if (count && count.auto) stopCount(); } else if (!count) { okSince = okSince || now; if (now - okSince > 1200) startCount(3, true); } }
    if ($('#qinc')) { const r = phone.ok ? roll : 0, ok = Math.abs(r) <= 2; $('#qinc').textContent = (r < 0 ? '−' : '') + Math.abs(r).toFixed(1).replace('.', ',') + '°'; $('#qinc').style.color = ok ? '#30D158' : '#FF9F0A';
      $('#qbub').style.transform = `translateX(${Math.max(-48, Math.min(48, r * 4))}px)`; $('#qbub').style.background = ok ? '#30D158' : '#FF9F0A';
      $('#qlight').innerHTML = `Свет<br>${lum < 45 ? '<span style="color:#FF9F0A">мало</span>' : 'норм'}`; }
  };
  let okSince = 0, count = null, why = '', whyAt = 0, saidAt = performance.now();
  const tick = () => { const el = $('#qcount'); if (!count || !el) return; const left = Math.ceil((count.end - performance.now()) / 1000);
    if (left <= 0) { stopCount(); if (video.readyState >= 2) done(video, video.videoWidth, video.videoHeight, (cam.back ? -1 : 1) * (phone.ok ? phone.roll : 0)); return; }
    if (left !== count.shown) { count.shown = left; el.textContent = left; beep(left === 1 ? 880 : 660); } count.raf = requestAnimationFrame(tick); };
  const startCount = (sec, auto) => { stopCount(); count = { end: performance.now() + sec * 1000, auto, shown: 0 };
    const el = document.createElement('div'); el.id = 'qcount'; el.setAttribute('aria-live', 'assertive');
    el.style.cssText = 'position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);font:800 150px Inter,system-ui;color:#fff;text-shadow:0 4px 30px rgba(0,0,0,.6);pointer-events:none';
    ($('.qcam') || document.body).appendChild(el); tick(); };
  const stopCount = () => { if (count) cancelAnimationFrame(count.raf); count = null; const el = $('#qcount'); if (el) el.remove(); };
  if (Q.self) sayIt(sayOf(v));
  const done = async (src, w, h, roll) => {
    if (busy) return; busy = true; $('#qflash').style.opacity = '.8'; setTimeout(() => { const f = $('#qflash'); if (f) f.style.opacity = '0'; }, 120);
    // по ссылке фото уходят специалисту через сервер: 1280 px по длинной стороне хватает точкам и держит отправку в пределах 3,5 МБ
    const k = Math.min(1, (Q.self ? 1280 : MAX_SIDE) / Math.max(w, h)), cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
    // точки ставятся до нескольких секунд: видно, что приложение работает, а не зависло
    const wait = document.createElement('div'); wait.className = 'cam-confirm'; wait.setAttribute('role', 'status'); wait.innerHTML = '<div style="width:100%;text-align:center;font-size:18px;font-weight:700;padding:10px 0">Ставлю точки…</div>'; ($('.qcam') || document.body).appendChild(wait); await new Promise(r => setTimeout(r, 60));
    let pts = null; try { pts = await detectStill(cv); } catch (e) {} wait.remove();
    if (!video.isConnected) return; // человек закрыл съёмку, пока ставились точки
    if (Q.self && v.id === 'front' && pts) Q.mir = mirrored(pts);
    const issue = selfText(frameIssue(v.id, pts, cv.width, cv.height) || (Q.self ? turnIssue(v.id, pts, Q.mir) : ''));
    // крена с датчика нет (фото из галереи, датчик не разрешен): выравниваем по линиям фона
    let rollSrc = roll ? 'sensor' : null; if (!roll) { try { roll = estimateRoll(cv, cv.width, cv.height, pts); } catch (e) { roll = 0; } rollSrc = roll ? 'image' : 'none'; }
    Q.views[v.id] = { photo: cv.toDataURL('image/jpeg', Q.self ? .8 : .85), w: cv.width, h: cv.height, pts, auto: pts ? pts.map(p => ({ ...p })) : null, roll, rollSrc, ok: false, issue, ...(phone.ok ? { pitch: Math.round(phone.pitch * 10) / 10 } : {}) };
    if (issue) return review(i, single);
    next(i, single);
  };
  $('#qshot').onclick = () => { if (video.readyState < 2) return; if (Q.self) return startCount(5, false); done(video, video.videoWidth, video.videoHeight, (cam.back ? -1 : 1) * (phone.ok ? phone.roll : 0)); };
  if ($('#qfile')) $('#qfile').onchange = e => { const f = e.target.files[0]; if (!f) return; const img = new Image(); img.onload = () => { done(img, img.naturalWidth, img.naturalHeight, 0); URL.revokeObjectURL(img.src); }; img.onerror = () => { URL.revokeObjectURL(img.src); toast('Это фото не открылось. Выберите JPG или PNG'); }; img.src = URL.createObjectURL(f); e.target.value = ''; };
  if ($('#qskip')) $('#qskip').onclick = () => { if (Q.pub) { finish(); return pubCheck(); } finish(); if (!single) track('test_done', { c: 'quick' }, false); editor(single ? firstOpen() : 0); };
  $('#qx').onclick = () => { stopCount(); finish(); if (Q.pub) return Object.keys(Q.views).length ? pubCheck() : pubPrep(); if (Q.self) return Object.keys(Q.views).length ? selfCheck() : selfIntro(); if (Object.keys(Q.views).length) editor(firstOpen()); else proHome(); };
  (async () => { const camP = startCamera(video); if (Q.pub) camP.then(() => { const h = $('#qhint'); if (h && h.textContent === T('Включаю камеру')) h.textContent = 'Готовлю тест, несколько секунд'; }).catch(() => {});
    const [c, p] = await Promise.allSettled([camP, initPose()]), hint = $('#qhint'); if (!hint || !video.isConnected) return;
    // камера и модель позы ломаются по разным причинам: человеку говорим, что делать, а не «недоступно»
    const n = c.status === 'rejected' && c.reason && c.reason.name;
    const t = p.status === 'rejected' ? 'Не загрузился модуль теста. Проверьте интернет и обновите страницу' : c.status === 'fulfilled' ? '' : n === 'NotAllowedError' ? 'Камера запрещена. Разрешите её в настройках браузера или загрузите готовое фото' : 'Камера недоступна. Загрузите фото кнопкой «Загрузить»';
    if (t) { hint.textContent = t; hint.style.color = '#FDE68A'; if (Q && Q.pub && c.status === 'rejected' && $('#qshot')) $('#qshot').hidden = true, $('#qshot').style.display = 'none'; if (Q && Q.pub) track('cam_err', { c: p.status === 'rejected' ? 'model' : n || 'camera' }, false);
      if (Q && Q.pub && c.status === 'rejected') { if (device.iosWeb) openInBrowserSheet(); else if (n !== 'InAppBrowser') camHelp(n); } } })();
}
function next(i, single) { if (Q.self) { const nx = REQ.findIndex(w => !Q.views[w.id]); if (!single && nx >= 0) return shoot(nx); finish();
  // все четыре снимка без замечаний: сразу отчет, проверка фото доступна из него
  return Q.pub ? !single && REQ.every(w => Q.views[w.id] && Q.views[w.id].pts && !Q.views[w.id].issue) ? pubResult() : pubCheck() : selfCheck(); }
  if (single) { finish(); return editor(i); } if (i < VIEWS.length - 1 && !Q.views[VIEWS[i + 1].id]) return shoot(i + 1); finish(); track('test_done', { c: 'quick' }, false); editor(0); }
function finish() { cam.onFrame = null; stopCamera(); voice.release(); if (Q && Q.wasBack != null) { cam.back = Q.wasBack; } }
const firstOpen = () => Math.max(0, VIEWS.findIndex(v => Q.views[v.id] && !Q.views[v.id].ok));
// плохой кадр: показываем фото и причину, специалист решает переснять или оставить
function review(i, single) {
  const v = VIEWS[i], x = Q.views[v.id];
  const d = document.createElement('div'); d.className = 'cam-confirm';
  d.innerHTML = `<div style="width:100%"><img src="${x.photo}" alt="" style="display:block;max-height:46vh;margin:0 auto 12px;border-radius:12px"><div style="font-size:18px;font-weight:700;line-height:1.3">${esc(x.issue)}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px"><button class="btn white" id="qre">Переснять</button>${Q.pub && !x.pts ? '' : '<button class="cam-btn" id="qkeep">Оставить</button>'}</div></div>`;
  ($('.qcam') || document.body).appendChild(d);
  d.querySelector('#qre').onclick = () => { d.remove(); shoot(i, single); };
  if (d.querySelector('#qkeep')) d.querySelector('#qkeep').onclick = () => { d.remove(); next(i, single); };
}

// ---------- 4. точки: правка касанием с лупой, сетка, отвес ----------
const LINES = { front: [[P.L_EAR, P.R_EAR], [P.L_SHOULDER, P.R_SHOULDER], [P.L_HIP, P.R_HIP], [P.L_HIP, P.L_KNEE], [P.L_KNEE, P.L_ANKLE], [P.R_HIP, P.R_KNEE], [P.R_KNEE, P.R_ANKLE]],
  right: [[P.R_EAR, P.R_SHOULDER], [P.R_SHOULDER, P.R_HIP], [P.R_HIP, P.R_KNEE], [P.R_KNEE, P.R_ANKLE]], left: [[P.L_EAR, P.L_SHOULDER], [P.L_SHOULDER, P.L_HIP], [P.L_HIP, P.L_KNEE], [P.L_KNEE, P.L_ANKLE]] };
LINES.back = LINES.front; LINES.squat = LINES.front.slice(1);
let showGrid = localStorage.getItem('bp_q_grid') === '1', showNums = localStorage.getItem('bp_q_nums') !== '0', showPlumb = localStorage.getItem('bp_q_plumb') !== '0';
function editor(i) {
  const v = VIEWS[i], x = Q.views[v.id];
  if (!x) { if (Q.editId) return; return shoot(i, true); }
  // следующий снятый ракурс по кругу (доп. снимок, если его нет, пропускаем)
  const nx = [1, 2, 3, 4, 5].map(d => (i + d) % VIEWS.length).find(k => Q.views[VIEWS[k].id]);
  go(`<div class="scr fade" style="padding-bottom:110px"><div class="top-bar"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div class="t"><b>Точки · ${v.name}</b>${Q.editId ? `<br><span class="sub" style="font-size:12px">${Q.until ? 'Правка до ' + new Date(Q.until).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }) : 'Клиент снял себя сам: проверьте точки'}</span>` : ''}</div></div>
   <div class="pad" style="margin-top:8px"><div class="row" style="gap:6px">${VIEWS.map((w, k) => { const y = Q.views[w.id];
     return `<button data-v="${k}"${!y && Q.editId ? ' disabled' : ''} style="flex:1;height:58px;border-radius:12px;border:2px ${!y && w.opt ? 'dashed' : 'solid'} ${k === i ? 'var(--ink)' : 'var(--line)'};background:${y ? `center/cover url(${y.photo})` : 'var(--surface-2)'};position:relative;cursor:pointer" aria-label="${w.name}">${y && y.ok ? `<span style="position:absolute;right:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#16A34A;color:#fff;display:grid;place-items:center">${ic('check', 's')}</span>` : ''}${!y ? `<span style="font-size:11px;color:var(--sub);line-height:1.2">${w.opt ? `+ ${w.short}<br>необяз.` : w.name}</span>` : ''}</button>`; }).join('')}</div>
    ${x.issue ? `<p style="font-size:13px;color:var(--over-t);margin-top:8px">${esc(x.issue)}</p>` : ''}
    <div id="qbox" style="position:relative;margin-top:10px;touch-action:pan-y;user-select:none;-webkit-user-select:none"><canvas id="qcv" style="width:100%;display:block;border-radius:14px;background:#111"></canvas><canvas id="qloupe" width="240" height="240" style="position:absolute;top:8px;left:8px;width:120px;height:120px;border-radius:50%;border:3px solid #fff;box-shadow:0 4px 18px rgba(0,0,0,.4);display:none;pointer-events:none;z-index:3"></canvas>
      <button class="pill" id="qnextv" style="position:absolute;right:10px;top:10px;height:40px;font-weight:600;background:rgba(22,22,23,.78);color:#fff;border-color:rgba(255,255,255,.18);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)">${nx > i ? 'Следующий снимок' : 'К первому снимку'} ${ic('chevron-right', 's')}</button></div>
    <p class="sub" style="font-size:13px;margin-top:6px">Проверьте точки. Неточную перетащите пальцем: лупа покажет место. ${v.opt ? 'Дополнительный снимок: проверьте точки таза, коленей и лодыжек.' : v.id === 'front' || v.id === 'back' ? 'Две точки у головы: на ушах, у козелка (хрящ перед слуховым проходом); сзади там же, по краю головы.' : 'Точка у головы: на ухе, у козелка (хрящ перед слуховым проходом).'}</p>
    <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="pill tog${showGrid ? ' on' : ''}" id="qgrid" aria-pressed="${showGrid}">Сетка</button><button class="pill tog${showPlumb ? ' on' : ''}" id="qplumb" aria-pressed="${showPlumb}">Отвес</button><button class="pill" id="qauto">${ic('rotate-ccw', 's')} Найти точки заново</button>${Q.editId ? '' : `<button class="pill" id="qretake">${ic('camera', 's')} Переснять</button>${v.opt ? `<button class="pill" id="qdrop">${ic('x', 's')} Убрать снимок</button>` : ''}`}</div>
    <div id="qm" style="margin-top:12px"></div>
   </div>
   <div class="dock"><button class="btn" id="qok">${ic('check', 's')}Все точки верны · ${VIEWS.filter(w => Q.views[w.id]).length} фото</button></div></div>`);
  const cv = $('#qcv'), lp = $('#qloupe'), img = new Image(); let drag = -1, s = 1;
  const pts = () => x.pts || [];
  const draw = () => { if (!img.complete) return; const W = cv.clientWidth * devicePixelRatio; s = W / x.w; cv.width = W; cv.height = x.h * s; const g = cv.getContext('2d');
    g.drawImage(img, 0, 0, cv.width, cv.height);
    // сетка: квадратные клетки, светлая линия с темной подложкой видна и на светлой стене, и на темной одежде
    if (showGrid) { const cell = cv.width / 8, d = devicePixelRatio || 1; g.beginPath(); for (let gx = cell; gx < cv.width - 1; gx += cell) { g.moveTo(gx, 0); g.lineTo(gx, cv.height); } for (let gy = cell; gy < cv.height - 1; gy += cell) { g.moveTo(0, gy); g.lineTo(cv.width, gy); }
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.6 * d; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = .6 * d; g.stroke(); }
    const p = pts(); if (!p.length) return;
    if (showPlumb) { const ax = v.id === 'right' ? p[P.R_ANKLE].x : v.id === 'left' ? p[P.L_ANKLE].x : (p[P.L_ANKLE].x + p[P.R_ANKLE].x) / 2; g.strokeStyle = '#FBBF24'; g.lineWidth = 1 * devicePixelRatio; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(ax * s, 0); g.lineTo(ax * s, cv.height); g.stroke(); g.setLineDash([]); }
    g.strokeStyle = 'rgba(79,209,217,.95)'; g.lineWidth = 1.4 * devicePixelRatio;
    for (const [a, b] of LINES[v.id]) { g.beginPath(); g.moveTo(p[a].x * s, p[a].y * s); g.lineTo(p[b].x * s, p[b].y * s); g.stroke(); }
    for (const k of EDIT_POINTS[v.id]) { g.beginPath(); g.arc(p[k].x * s, p[k].y * s, (k === drag ? 8 : 5.5) * devicePixelRatio, 0, 7); g.fillStyle = k === drag ? '#FF7A45' : '#fff'; g.fill(); g.lineWidth = 1.5 * devicePixelRatio; g.strokeStyle = '#0E9AA7'; g.stroke(); }
    // подписи ушей: какие две точки у головы, видно сразу
    g.font = `600 ${11 * devicePixelRatio}px Inter, system-ui, sans-serif`; g.textBaseline = 'middle';
    const ears = EDIT_POINTS[v.id].filter(k => k === P.L_EAR || k === P.R_EAR), cx = v.id === 'right' ? 1e9 : v.id === 'left' ? -1e9 : ears.reduce((a, k) => a + p[k].x * s, 0) / ears.length;
    for (const k of ears) { const t = 'ухо', tw = g.measureText(t).width, out = p[k].x * s >= cx ? 1 : -1, d = devicePixelRatio, ex = p[k].x * s, ey = p[k].y * s;
      // подпись в стороне от лица: наружу от середины головы (сбоку — назад, к затылку)
      const tx = out > 0 ? ex + 34 * d : ex - 34 * d - tw, ty = ey - 18 * d;
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = .8 * d; g.beginPath(); g.moveTo(ex + out * 6 * d, ey - 3 * d); g.lineTo(out > 0 ? tx - 5 * d : tx + tw + 5 * d, ty); g.stroke();
      g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(tx - 5 * devicePixelRatio, ty - 9 * devicePixelRatio, tw + 10 * devicePixelRatio, 18 * devicePixelRatio, 9 * devicePixelRatio); g.fill(); g.fillStyle = '#fff'; g.fillText(t, tx, ty); }
    g.textBaseline = 'alphabetic';
  };
  const metrics = () => { const m = viewMetrics(v.id, x.pts, x.w, x.h, x.roll, heightCm()); $('#qm').innerHTML = m ? metricRows(m) : '<p class="sub">Точки не найдены: переснимите фото или загрузите другое.</p>'; };
  const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * x.w, y: (e.clientY - r.top) / r.height * x.h, cx: e.clientX - r.left, cy: e.clientY - r.top, rw: r.width }; };
  const loupe = (q) => { const g = lp.getContext('2d'), z = 3, half = 120 / z / (cv.clientWidth / x.w); g.clearRect(0, 0, 240, 240);
    g.drawImage(img, q.x - half, q.y - half, half * 2, half * 2, 0, 0, 240, 240); g.strokeStyle = '#FF7A45'; g.lineWidth = 2; g.beginPath(); g.moveTo(120, 96); g.lineTo(120, 144); g.moveTo(96, 120); g.lineTo(144, 120); g.stroke();
    lp.style.display = 'block'; lp.style.left = q.cx < q.rw / 2 ? 'auto' : '8px'; lp.style.right = q.cx < q.rw / 2 ? '8px' : 'auto'; };
  // страница листается пальцем по фото; если палец лег на точку, прокрутку гасим и тянем точку
  const hold = e => { if (drag >= 0 && e.cancelable) e.preventDefault(); };
  cv.addEventListener('touchstart', hold, { passive: false }); cv.addEventListener('touchmove', hold, { passive: false });
  cv.addEventListener('pointerdown', e => { if (!x.pts) return; const q = at(e), r = 30 / (cv.clientWidth / x.w); let best = -1, bd = r;
    for (const k of EDIT_POINTS[v.id]) { const d = Math.hypot(x.pts[k].x - q.x, x.pts[k].y - q.y); if (d < bd) { bd = d; best = k; } }
    if (best < 0) return; drag = best; cv.setPointerCapture(e.pointerId); loupe({ ...q, x: x.pts[best].x, y: x.pts[best].y }); draw(); });
  cv.addEventListener('pointermove', e => { if (drag < 0) return; const q = at(e); x.pts[drag] = { ...x.pts[drag], x: Math.max(0, Math.min(x.w, q.x)), y: Math.max(0, Math.min(x.h, q.y)), visibility: 1, edited: true }; x.edited = true; loupe(q); draw(); metrics(); });
  const up = () => { if (drag < 0) return; drag = -1; lp.style.display = 'none'; draw(); metrics(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  img.onload = () => { draw(); metrics(); }; img.src = x.photo;
  // при первом показе ширина холста еще 0: перерисовываем, когда экран разложен
  new ResizeObserver(() => { if (cv.isConnected && drag < 0) draw(); }).observe(cv);
  document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => editor(+b.dataset.v));
  $('#qgrid').onclick = () => { showGrid = !showGrid; localStorage.setItem('bp_q_grid', showGrid ? '1' : '0'); $('#qgrid').classList.toggle('on', showGrid); $('#qgrid').setAttribute('aria-pressed', showGrid); draw(); };
  $('#qplumb').onclick = () => { showPlumb = !showPlumb; localStorage.setItem('bp_q_plumb', showPlumb ? '1' : '0'); $('#qplumb').classList.toggle('on', showPlumb); $('#qplumb').setAttribute('aria-pressed', showPlumb); draw(); };
  // точки стоят мимо тела (такое было у загруженных фото до 25.12.2026): ставим заново по тому же снимку, переснимать не нужно
  $('#qauto').onclick = async () => { const b = $('#qauto'); if (x.edited && !confirm('Ваши правки точек на этом снимке заменятся. Продолжить?')) return; b.disabled = true; b.textContent = 'Ставлю точки…'; await new Promise(r => setTimeout(r, 60));
    let p = null; try { p = await detectStill(img); } catch (e) {} if (!b.isConnected) return; if (!p) { toast('Человека на снимке не видно. Поправьте точки или загрузите другое фото'); return editor(i); }
    x.pts = p; x.auto = p.map(o => ({ ...o })); x.edited = false; x.ok = false; x.issue = frameIssue(v.id, p, x.w, x.h) || ''; if (x.rollSrc !== 'sensor') { try { x.roll = estimateRoll(img, x.w, x.h, p); } catch (e) { x.roll = 0; } x.rollSrc = x.roll ? 'image' : 'none'; } toast('Точки поставлены заново'); editor(i); };
  if ($('#qretake')) $('#qretake').onclick = () => { Q.wasBack = cam.back; cam.back = true; shoot(i, true); };
  $('#back').onclick = () => { if (Q.editId) { if (confirm('Выйти без сохранения правок?')) { const id = Q.client.id; Q = null; clientCard(id); } return; }
    if (confirm('Выйти без сохранения? Фото этого теста удалятся.')) { Q = null; proHome(); } };
  // «Следующий снимок»: этот вид проверен, к следующему; «Все точки верны» подтверждает сразу все фото
  $('#qnextv').onclick = () => { if (x.pts) x.ok = true; editor(nx); };
  if ($('#qdrop')) $('#qdrop').onclick = () => { delete Q.views[v.id]; editor(0); };
  // обязательны 4 ракурса; доп. снимок без точек просто не считается
  $('#qok').onclick = () => { const miss = REQ.findIndex(w => !Q.views[w.id] || !Q.views[w.id].pts);
    if (miss >= 0) { toast(Q.views[REQ[miss].id] ? `${REQ[miss].name}: точек нет, переснимите` : `Нет фото: ${REQ[miss].name.toLowerCase()}`); return miss === i ? null : editor(miss); }
    VIEWS.forEach(w => { if (Q.views[w.id]) Q.views[w.id].ok = true; }); Q.metrics = null; results(); };
}
const heightCm = () => +((Q && Q.client && Q.client.height) || 0) || 0;
const num = v => LANG === 'ru' ? String(Math.abs(v)).replace('.', ',') : String(Math.abs(v));
const metricRows = m => `<div class="group">${m.map(r => `<div class="row" style="min-height:52px;gap:10px;align-items:flex-start;padding:10px 14px"><span style="font:700 10px var(--font);letter-spacing:.06em;color:var(--src-measured);border:1px solid var(--line);border-radius:6px;padding:2px 5px;flex:none;margin-top:2px">ЗАМЕР</span><span style="flex:1;font-size:14px;line-height:1.35">${r.name}<br><span class="sub" style="font-size:13px">${r.dir}</span></span><b class="mt-val" style="font-size:15px;white-space:nowrap">${num(r.v)}${r.unit.trim() === '°' ? '°' : r.unit}</b></div>`).join('')}</div>`;

// ---------- 5. результат: фигура в позе клиента с зонами → что видно → замеры → вывод специалиста ----------
// статусы зон для специалиста (ТЗ v4, п. 3.5); клиент видит не статус, а задачу тренировки
const ZST = { WEAK: 'слабая', SHORT: 'зажатая', HYPER: 'перерастянутая' }, ZNEXT = { WEAK: 'SHORT', SHORT: 'HYPER', HYPER: 'WEAK' };
const ZCOL = matte() ? { WEAK: '#0A84FF', SHORT: '#FF453A', HYPER: '#FF9F0A' } : { WEAK: '#2563EB', SHORT: '#DC2626', HYPER: '#D97706' }, TCOL = matte() ? { WEAK: '#0A84FF', HYPER: '#64B4FF', SHORT: '#FF453A' } : { WEAK: '#2563EB', HYPER: '#60A5FA', SHORT: '#EF4444' };
export const TASK = { WEAK: 'Укрепить', HYPER: 'Мягко укрепить', SHORT: 'Расслабить' };
const sideRu = s => s === 'RIGHT' ? 'справа' : s === 'LEFT' ? 'слева' : '';
const zoneName = z => (C.muscles[z.id] || {}).name || z.id;
const GAINS = [1, 1.5, 2, 3], VIEWS3 = [['front', 'Спереди'], ['right', 'Сбоку'], ['back', 'Сзади']];
/** Подсказки зон по существующим правилам проекта (bodymap, веса источников) для 4 фото.
 *  Пороги правил подобраны для теста по видео; на фото признак учитывается с 60% порога, но не меньше погрешности замера.
 *  Наклон головы вперед почти всегда выше порога и раньше забирал все места шеей: теперь из одного отдела тела
 *  (шея, плечевой пояс, корпус, таз, ноги) не больше 3 мышц, всего до 8 мышц (с двух сторон считается одной). Самые выраженные идут первыми. */
const RELAX = .6, FERR = { valgus_max: 5, pelvic_tilt: 1.5, shoulder_tilt: 1.5, head_tilt: 2, trunk_lateral: 1.5, lumbar_lateral: 2.1, head_forward: 4, knee_hyper: 3, shoulder_shift: .015, hip_shift: .015 };
const relax = (t, e) => t == null ? t : Math.sign(t) * Math.max(Math.abs(t) * RELAX, e);
// степень 1–3 из того, во сколько раз признак превышает порог правила: 1 до 1,5 раза, 2 до 2,5, 3 больше
const DEG = r => !(r > 0) ? 2 : r >= 2.5 ? 3 : r >= 1.5 ? 2 : 1;
// погрешность показателя в его единицах (см или % роста без роста клиента) и расхождение боков больше двух погрешностей
const mErr = (B, k) => { for (const id of ['right', 'left', 'front', 'back']) { const m = ((B || {})[id] || []).find(x => x.key === k); if (m && m.err) return m.err; } return QERR[k]; };
const split = (B, k) => { const f = id => ((B || {})[id] || []).find(x => x.key === k && !x.suspect), r = f('right'), l = f('left'); return !!(r && l && Math.abs(r.v - l.v) > 2 * r.err); };
const REGION = y => y < .23 ? 0 : y < .38 ? 1 : y < .52 ? 2 : y < .63 ? 3 : 4;
export function zonesOf(q) {
  try { const rules = C.bodymap.rules.map(r => FERR[r.feature] == null ? r : { ...r, absGreater: relax(r.absGreater, FERR[r.feature]), greater: relax(r.greater, FERR[r.feature]), less: relax(r.less, FERR[r.feature]) });
    const a = analyze({ snapshot: q.snapshot, side: q.side, moves: q.moves || {}, protocol: [] }, { ...C, bodymap: { ...C.bodymap, rules } });
    // мышца с двух сторон занимает одно место: иначе симметричная шея от наклона головы вперед вытесняла перекос таза и корпуса
    // (квадратная поясницы, косые). Одностороннее (перекос) идет раньше двустороннего при равной выраженности
    const seen = new Set(), mus = new Set(), per = [0, 0, 0, 0, 0], out = [], sp = topOf(spots(a)), two = id => sp.filter(x => x.id === id).length > 1;
    for (const s of sp.map((x, i) => [x, i + (two(x.id) ? 2 : 0)]).sort((x, y) => x[1] - y[1]).map(x => x[0])) { const k = s.id + ':' + s.side, r = REGION(s.y);
      if (seen.has(k)) continue; if (!mus.has(s.id)) { if (per[r] >= 3 || mus.size >= 8) continue; mus.add(s.id); per[r]++; } seen.add(k); out.push(s); }
    // перекос виден на фото, значит его главные мышцы в списке всегда: у слабых правил (корпус вбок) вес мал, и косые с квадратной не набирали порог
    const sn = q.snapshot || {}, f = { pelvic_tilt: sn.pelvicTilt, trunk_lateral: sn.trunkLateral, lumbar_lateral: sn.trunkLateral - sn.pelvicTilt, shoulder_tilt: sn.shoulderTilt, head_tilt: sn.headTilt }, lat = [];
    for (const r of rules) { const v = f[r.feature]; if (r.source !== 'camera' || r.absGreater == null || r.sideFrom !== r.feature || !Number.isFinite(v) || Math.abs(v) <= Math.abs(r.absGreater)) continue;
      const sg = Math.sign(v) * (r.sideNegate ? -1 : 1), side = sg > 0 ? 'RIGHT' : 'LEFT', opp = side === 'RIGHT' ? 'LEFT' : 'RIGHT';
      for (const m of r.muscles) { if (m.w < .4 || m.side === 'both' || !C.muscles[m.id]) continue; const sd = m.side === 'opposite' ? opp : side, key = m.id + ':' + sd;
        if (!seen.has(key)) { seen.add(key); lat.push({ id: m.id, side: sd, k: m.state === 'OVERLOAD' ? 'HYPER' : m.state, key, d: DEG(Math.abs(v) / Math.abs(r.absGreater)) }); } } }
    // ноги: ось колена в стойке (спереди и сзади) и в полуприседе в правила не попадала, поэтому ноги не показывались.
    // Колено внутрь: мышцы правила knee_valgus той же стороны; наружу: напряжены наружные, слабее приводящие
    const kv = (k, sq) => { const B = q.by || {}, ok = m => m && !m.suspect ? m.v : NaN, v = [(B.front || []), (B.back || [])].map(l => ok(l.find(m => m.key === k))).filter(Number.isFinite), st = v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0;
      const sv = ok((B.squat || []).find(m => m.key === sq)); return { st, sq: Number.isFinite(sv) ? sv : 0 }; };
    const valg = (rules.find(r => r.id === 'knee_valgus') || { muscles: [] }).muscles.filter(m => m.w >= .4), VAR = [['tfl', 'HYPER'], ['piriformis', 'SHORT'], ['adductors', 'WEAK']];
    const addM = (id, sd, k, d) => { const key = id + ':' + sd; if (C.muscles[id] && !seen.has(key)) { seen.add(key); lat.push({ id, side: sd, k, key, d }); } };
    for (const [k, sq, sd] of [['kneeR', 'squatKneeR', 'RIGHT'], ['kneeL', 'squatKneeL', 'LEFT']]) { const v = kv(k, sq);
      const dk = DEG(Math.max(v.st, v.sq) / 6); if (v.st > 6 || v.sq > 6) valg.forEach(m => addM(m.id, sd, m.state === 'OVERLOAD' ? 'HYPER' : m.state, dk));
      else if (v.st < -6) VAR.forEach(([id, st]) => addM(id, sd, st, DEG(-v.st / 6))); }
    // база коррекции специалиста важнее общих правил: ее мышцы ставятся первыми, тот же мускул с той же стороны из правил не дублируется
    const pat = patternZones(q, kv), pk = new Set(pat.map(z => z.id + ':' + z.side));
    const base = [...pat, ...[...lat, ...out].filter(s => !pk.has(s.id + ':' + s.side)).map(s => ({ id: s.id, side: s.side, k: s.k, key: s.key, d: s.d || (Math.abs(s.tone) >= .7 ? 3 : Math.abs(s.tone) >= .45 ? 2 : 1) }))];
    const all = [...base, ...chainZones(q, new Set(base.map(z => z.id + ':' + z.side)), new Set(base.map(z => z.id)), base)];
    // степень выше, если ту же мышцу с той же задачей отметили несколько независимых источников: база, общие правила, перекос, цепочка
    const votes = new Map(), vote = l => { for (const z of new Map(l.map(z => [z.id + ':' + z.side + ':' + z.k, z])).keys()) votes.set(z, (votes.get(z) || 0) + 1); };
    vote(pat); vote(lat); vote(out); // цепочка не голосует: она срабатывает на те же числа, что и база
    return all.map(z => ({ ...z, d: Math.min(3, (z.d || 2) + Math.max(0, (votes.get(z.id + ':' + z.side + ':' + z.k) || 1) - 1)) })); }
  catch (e) { return []; } }
/** Шаблоны базы коррекции (data/patterns.json), которые включаются сами по замеру: зажатые → «зажатая», слабые → «слабая».
 *  Поясница (наклон таза) и плечо (ротаторы) по 4 фото не измеряются: только вручную кнопкой «Шаблон». */
export function patternZones(q, kv) {
  const P = Object.fromEntries((C.patterns || []).map(p => [p.id, p])), B = q.by || {}, out = [], seen = new Set(), E = QERR;
  const avg = (views, k) => { const v = views.map(id => ((B[id] || []).find(m => m.key === k && !m.suspect) || {}).v).filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN; };
  const put = (pid, tight, weak, c, d) => { const p = P[pid]; if (!p) return;
    for (const [ids, k, sides] of [[p.tight, 'SHORT', tight], [p.hyper || [], 'HYPER', tight], [p.weak, 'WEAK', weak]]) for (const id of ids) for (const sd of sides) { const key = id + ':' + sd;
      if (!C.muscles[id] || seen.has(key)) continue; seen.add(key); out.push({ id, side: sd, k, key, p: pid, d: c ? 1 : d || 2, ...(c ? { c: 1 } : {}) }); } };
  const both = ['RIGHT', 'LEFT'], hf = avg(['right', 'left'], 'headForward'), sh = avg(['right', 'left'], 'shoulderShift'), hp = avg(['right', 'left'], 'hipShift'), pt = avg(['front', 'back'], 'pelvicTilt');
  if (hf > 12) put('neck', both, both, false, split(B, 'headForward') ? 1 : hf > 22 ? 3 : hf > 16 ? 2 : 1);
  // sway back: таз впереди лодыжки И плечи позади таза, оба больше погрешности (раньше хватало плеч позади на миллиметр).
  // Бока расходятся (снимок не в профиль): степень 1
  const eH = mErr(B, 'hipShift'), eS = mErr(B, 'shoulderShift');
  if (hp > eH && sh < -eS) { const r = hp / eH; put('sway', both, both, false, split(B, 'hipShift') ? 1 : r > 5 ? 3 : r > 3 ? 2 : 1); }
  // квадратная и косые: сторона по наклону корпуса относительно таза (lum = корпус − таз, плюс = вправо), а не по одному тазу.
  // Kendall, высокое бедро при ровном корпусе: lum = −таз, вогнута (короче) высокая сторона, как раньше. Если корпус ушел вслед за тазом,
  // lum около нуля, бока по длине равны, и прежнее правило ставило «зажатую» наугад (аудит сторон 03.11.2026)
  const tl = avg(['front', 'back'], 'trunkLateral'), lum = (Number.isFinite(tl) ? tl : 0) - pt, eL = Number.isFinite(tl) ? Math.hypot(E.trunkLateral, E.pelvicTilt) : E.pelvicTilt;
  if (Math.abs(pt) > E.pelvicTilt && Math.abs(lum) > eL) { const cc = lum > 0 ? 'RIGHT' : 'LEFT'; put('pelvis_rot', [cc], [cc === 'RIGHT' ? 'LEFT' : 'RIGHT'], false, Math.abs(lum) >= 5 ? 3 : Math.abs(lum) >= 3.5 ? 2 : 1); }
  if (kv) for (const [k, sq, sd] of [['kneeR', 'squatKneeR', 'RIGHT'], ['kneeL', 'squatKneeL', 'LEFT']]) { const v = kv(k, sq);
    if (v.st > 6 || v.sq > 6) put('knee', [sd], [sd], false, Math.max(v.st, v.sq) >= 15 ? 3 : Math.max(v.st, v.sq) >= 10 ? 2 : 1); if (v.st > 6) put('flat_foot', [sd], [sd], true); }
  return out;
}
/** Зоны «по цепочке»: не видны на фото напрямую, но следуют из измеренного положения по механике стойки.
 *  Отдельный лимит (до 5 мышц, ноги первыми), чтобы шея и плечи не вытесняли ноги. Помечены c:1, специалист проверяет руками.
 *  Основания (docs/clinical/chain_rules.md):
 *  - тело впереди лодыжек: икроножная и камбаловидная держат стойку, их активность растет с наклоном вперед (Fitzpatrick 1994, Loram 2005);
 *  - колени согнуты в стойке: нагрузка на четырехглавую растет ~4 % веса тела на градус сгибания (Hsu, Perry 1993);
 *  - таз впереди лодыжек, плечи позади таза (sway back по Kendall): задняя группа бедра укорочена, сгибатели бедра и наружная косая длинные;
 *  - корпус впереди таза: разгибатели спины держат наклон, передняя цепь (сгибатели бедра, прямая бедра) укорочена;
 *  - таз выше с одной стороны (Kendall): на высокой стороне бедро приведено (средняя и малая ягодичные длинные, приводящие короткие), на низкой напряжена напрягатель фасции. */
export function chainZones(q, seenKeys = new Set(), have = new Set(), base = []) {
  const B = q.by || {}, sv = k => { const v = ['right', 'left'].map(id => ((B[id] || []).find(m => m.key === k && !m.suspect) || {}).v).filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN; };
  const fv = k => { const v = ['front', 'back'].map(id => ((B[id] || []).find(m => m.key === k && !m.suspect) || {}).v).filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN; };
  const sh = sv('shoulderShift'), hp = sv('hipShift'), kn = sv('kneeHyper'), hf = sv('headForward'), pt = fv('pelvicTilt'), tl = fv('trunkLateral'), E = { ...QERR, shoulderShift: mErr(B, 'shoulderShift'), hipShift: mErr(B, 'hipShift') }, out = [];
  // одна функция, противоположные задачи: сгибатели бедра не бывают одновременно «слабые» (sway back) и «зажатые» (колено согнуто)
  const SYN = { iliopsoas: 'hipflex', rectus_fem: 'hipflex' }, pol = k => k === 'SHORT' ? 1 : k === 'WEAK' ? -1 : 0;
  const clash = (id, k) => SYN[id] && [...base, ...out].some(z => SYN[z.id] === SYN[id] && pol(z.k) * pol(k) < 0);
  const add = (id, k, sides = ['RIGHT', 'LEFT']) => { if (!C.muscles[id] || clash(id, k)) return; for (const sd of sides) { const key = id + ':' + sd; if (seenKeys.has(key)) continue; seenKeys.add(key); out.push({ id, side: sd, k, key, c: 1, d: 1 }); } };
  const fwd = (Number.isFinite(sh) ? sh : 0) + (Number.isFinite(hp) ? hp : 0); // плечо относительно лодыжки, см
  // порядок = сила оснований: нагрузка на икры и бедро (измерения ЭМГ и сил), затем позы по Kendall
  // правила 16.11.2026 (кейс «Владимир», решение Рифата, docs/clinical/chain_rules.md): таз впереди лодыжки — тоже тело впереди стоп,
  // камбаловидная и стопа тормозят падение вперед; согнутое колено учитываем от двух погрешностей (4° у Владимира был шум)
  const ahead = hp > E.hipShift, sway = ahead && sh < -E.shoulderShift, bent = kn < -2 * E.kneeHyper;
  if (fwd > 2 * E.shoulderShift || (hf > 2 * E.headForward && sh > E.shoulderShift) || ahead) { add('soleus', 'SHORT'); add('calf', 'SHORT'); }
  // sway back: задняя поверхность бедра удлинена и держит таз от падения вперед — мягко укрепить, не растягивать; работу с нее снимают ягодицы
  if (sway) { add('hamstrings', 'HYPER'); add('glute_max', 'WEAK'); add('transversus', 'WEAK'); }
  // таз впереди лодыжки без sway (плечи не позади таза): сгибатели бедра держат таз впереди и тормозят ягодицы (нижний перекрестный, Janda) —
  // подвздошно-поясничная «зажатая», большая ягодичная «слабая» (кейс 16.11.2026: после порога колена 6° подвздошная пропала)
  if (ahead && !sway) { add('iliopsoas', 'SHORT'); add('glute_max', 'WEAK'); }
  if (bent) add('rectus_fem', 'SHORT');
  if (Math.abs(pt) > E.pelvicTilt) { const low = pt > 0 ? 'RIGHT' : 'LEFT', high = low === 'RIGHT' ? 'LEFT' : 'RIGHT'; add('glute_min', 'WEAK', [high]); add('adductors', 'SHORT', [high]); add('tfl', 'SHORT', [low]); }
  // перекос таза и корпус ушел в ту же сторону (изгиба поясницы нет, правило pelvis_rot молчит): квадратная на низкой стороне
  // держит корпус и перегружена — расслабить, и сразу укрепить среднюю ягодичную той же стороны
  if (Math.abs(pt) > E.pelvicTilt && Number.isFinite(tl) && Math.abs(tl) > E.trunkLateral && Math.sign(tl) === Math.sign(pt) && Math.abs(tl - pt) <= Math.hypot(E.trunkLateral, E.pelvicTilt)) {
    const low = pt > 0 ? 'RIGHT' : 'LEFT'; add('ql', 'SHORT', [low]); add('glute_med', 'WEAK', [low]); }
  if (bent) { add('iliopsoas', 'SHORT'); if (!ahead) add('hamstrings', 'SHORT'); }
  if (sh > E.shoulderShift) { add('iliopsoas', 'SHORT'); add('rectus_fem', 'SHORT'); add('erector', 'HYPER'); add('multifidus', 'WEAK'); add('glute_max', 'WEAK'); }
  // до 7 мест; икроножная с камбаловидной и две мышцы бедра занимают по одному; мышцы из основного списка не дублируем
  const slot = id => ({ soleus: 'calf' })[id] || id, mus = new Set(), ok = new Set();
  for (const z of out) { if (have.has(z.id)) continue; if (!mus.has(slot(z.id)) && mus.size >= 7) continue; mus.add(slot(z.id)); ok.add(z.id); }
  return out.filter(z => ok.has(z.id));
}
const sameZones = (x, y) => { const k = l => (l || []).map(z => z.id + ':' + z.side + ':' + z.k).sort().join(); return k(x) === k(y); };
/** Пересчет сохраненного теста по его точкам после обновления формул (ALGO): замеры, «что видно», фигура и отчет.
 *  Зоны: не правленные специалистом заменяются новой подсказкой; правленные остаются; у старых тестов (до учета правок)
 *  новые подсказки добавляются к имеющимся один раз. */
export async function refreshQuick(a) {
  if (!a || a.template !== 'quick' || !a.quick || a.quick.algo === ALGO || !C.bodymap) return false;
  const pose = await row('poses', a.id), ph = (pose || {}).photos || {}, views = {};
  // старые снимки без крена: оценка по фону один раз, сохраняется в снимок (фото и замеры станут ровными)
  let lv = false; for (const v of VIEWS) { const x = ph[v.id]; if (!x || !x.photo || x.roll || x.rollSrc) continue;
    try { const im = await imgOf(x.photo); x.roll = im ? estimateRoll(im, x.w, x.h, x.pts) : 0; } catch (e) { x.roll = 0; } x.rollSrc = x.roll ? 'image' : 'none'; lv = true; }
  if (lv) await _pro.put('poses', pose);
  for (const v of VIEWS) if (ph[v.id] && ph[v.id].pts) views[v.id] = ph[v.id];
  if (!Object.keys(views).length) { a.quick = { ...a.quick, algo: ALGO }; await _pro.put('assessments', a); return false; }
  const q = quickMetrics(views, a.quick.hSet ? a.quick.h : 0), auto = zonesOf(q), cur = a.quick.zones || [];
  let zones = cur, zEdit = a.quick.zEdit;
  if (zEdit === false || !cur.length) { zones = auto; zEdit = false; }
  else if (zEdit == null) { const have = new Set(cur.map(z => z.id + ':' + z.side)); zones = [...cur, ...auto.filter(z => !have.has(z.id + ':' + z.side))]; zEdit = true; }
  a.quick = { ...a.quick, by: q.by, obs: observations(q.by), zones: zones.map(({ id, side, k, key, c, p, d }) => ({ id, side, k, key, ...(c ? { c: 1 } : {}), ...(p ? { p } : {}), ...(d ? { d } : {}) })), zEdit, algo: ALGO };
  a.snapshot = q.snapshot; a.side = q.side; await _pro.put('assessments', a); return true;
}
/** Фоном при открытии кабинета: все быстрые тесты старой версии расчета. */
export async function refreshAll() { let n = 0; for (const a of await _pro.all('assessments')) if (a.template === 'quick' && a.quick && a.quick.algo !== ALGO) { try { if (await refreshQuick(a)) n++; } catch (e) {} } return n; }
const zSpots = zones => zones.map(z => ({ ...z, key: z.key || z.id + ':' + z.side, tone: (z.k === 'WEAK' ? -1 : 1) * [.35, .57, .77][(z.d || (z.c ? 1 : 2)) - 1], fl: .45, back: (C.muscles[z.id] || {}).view === 'back' }));
// ---------- домашнее задание: по умолчанию из карточек подтвержденных зон, специалист правит список ----------
// Подбор по парам мышц: у каждой зоны свое упражнение и упражнение для ее антагониста.
// Зажата или перегружена: расслабить ее и укрепить антагониста (грудные → ромбовидные).
// Слабая: укрепить ее и расслабить того, кто ее перегружает (ягодицы → сгибатели бедра), затем в движении.
// Круги: сначала главное для каждой зоны, потом пары, потом движение; одна мышца с двух сторон идет парой упражнений.
const NEUTRAL = new Set(['ex_9090_hip_lift', 'ex_lateral_breath', 'ex_tva_breath', 'ex_posterior_tilt']);
/** Запреты по замеру: таз впереди лодыжки — не растягивать заднюю поверхность бедра (она удлинена и держит таз). */
export function bansOf(by) { const v = ['right', 'left'].map(id => (((by || {})[id] || []).find(m => m.key === 'hipShift' && !m.suspect) || {}).v).filter(Number.isFinite);
  return v.length && v.reduce((a, b) => a + b, 0) / v.length > mErr(by || {}, 'hipShift') ? new Set(['ex_hamstring_stretch']) : null; }
/** Колени смотрят наружу больше 6° (вид спереди или сзади): подсказка про разворот стоп. */
export function kneeOutNote(by) { const v = k => ['front', 'back'].map(id => (((by || {})[id] || []).find(m => m.key === k && !m.suspect) || {}).v).filter(Number.isFinite);
  const out = ['kneeR', 'kneeL'].some(k => { const a = v(k); return a.length && a.reduce((x, y) => x + y, 0) / a.length < -6; });
  return out ? 'Колени смотрят наружу: разрешите стопам естественный разворот на 10–15°, не ставьте их параллельно силой, пока не вернутся внутренняя ротация бедра и подвижность голеностопа.' : ''; }
export function chainEx(zones, max = 8, pains = null, { add = true, ban = null } = {}) {
  const ex = id => C.exercises[id], out = [], why = {}, rank = {}, groups = new Map(), ORD = { SHORT: 0, WEAK: 1, HYPER: 2 };
  for (const z of zones || []) { const k = z.id + ':' + z.k; if (!groups.has(k)) groups.set(k, { id: z.id, k: z.k, sides: new Set() }); groups.get(k).sides.add(z.side === 'RIGHT' ? 'right' : 'left'); }
  const nm = id => ((C.muscles[id] || {}).name || id).toLowerCase(), rounds = [[], [], []];
  // зажатые и слабые по очереди: в домашку попадают и расслабление, и активация, даже когда зон много (протокол базы коррекции)
  const gs = [...groups.values()].sort((a, b) => ORD[a.k] - ORD[b.k]), sw = gs.filter(g => g.k !== 'WEAK'), wk = gs.filter(g => g.k === 'WEAK'), mixed = [];
  for (let i = 0; i < Math.max(sw.length, wk.length); i++) { if (sw[i]) mixed.push(sw[i]); if (wk[i]) mixed.push(wk[i]); }
  for (const g of mixed) { const m = C.muscles[g.id]; if (!m) continue;
    const p = m.plan || {}, ant = m.antagonist && C.muscles[m.antagonist];
    if (g.k === 'WEAK') { rounds[0].push([g, [...(p.isolate || []), ...(m.activate || [])], `${nm(g.id)}: укрепить`]);
      const subs = (p.subs || []).filter(x => C.muscles[x]).slice(0, 1).map(nm); rounds[1].push([g, p.release || [], subs.length ? `${subs.join(', ')}: расслабить, работает вместо «${nm(g.id)}»` : `${nm(g.id)}: снять перегруз`]); rounds[2].push([g, p.integrate || [], `${nm(g.id)}: в движении`]); }
    else { rounds[0].push([g, releaseFor(m, g.k, ex), `${nm(g.id)}: ${g.k === 'HYPER' ? 'мягко укрепить' : 'расслабить'}`]);
      // зажатую без антагониста в базе не укрепляем; перегруженную можно мягко
      if (ant) rounds[1].push([g, [...((ant.plan && ant.plan.isolate) || []), ...(ant.activate || [])], `${nm(m.antagonist)}: укрепить, пара к «${nm(g.id)}»`]);
      else if (g.k === 'HYPER') rounds[1].push([g, m.activate || [], `${nm(g.id)}: мягко укрепить`]); } }
  // не растягиваем то, что в плане слабое или перерастянутое: выпад для сгибателей бедра при sway back, где они слабые (аудит 31.10.2026)
  const long = new Set((zones || []).filter(z => z.k !== 'SHORT').map(z => z.id)), base = x => x.replace(/_(left|right|\{s\})$/, '');
  const hits = x => Object.entries(C.muscles).some(([id, m]) => long.has(id) && (m.relax || []).some(r => base(r) === base(x)));
  // лимит считается по упражнениям, а не по сторонам: «МФР стопы» левой и правой — одно упражнение в плане
  const nB = l => new Set(l.map(base)).size;
  // протокол коррекции первым (16.11.2026, Рифат): стопа и голень → квадратная с дыханием в бок → таз в нейтраль 90/90 →
  // средняя ягодичная той же стороны → большая ягодичная → межлопаточная зона. Остальные пары мышц добирают оставшиеся места
  const G = (id, k) => gs.find(g => g.id === id && g.k === k), sd = g => [...g.sides];
  const proto = [];
  { const f = G('soleus', 'SHORT') || G('calf', 'SHORT'); if (f) proto.push([sd(f), ['ex_plantar_mfr_{s}', 'ex_knee_to_wall_{s}'], 'стопа и голень: снять тормоз перед работой с тазом']); }
  { const q = G('ql', 'SHORT'); if (q) proto.push([sd(q), ['ex_lateral_breath_{s}'], 'квадратная поясницы: расслабить, раскрыть бок'], [sd(q), ['ex_side_plank_knees_{s}'], 'средняя ягодичная: укрепить сразу после квадратной']); }
  { const h = G('iliopsoas', 'SHORT'); if (h) proto.push([sd(h), ['ex_hip_flexor_stretch_{s}'], 'подвздошно-поясничная: расслабить, чтобы включились ягодицы']); }
  if (G('hamstrings', 'HYPER')) proto.push([['left'], ['ex_9090_hip_lift'], 'задняя поверхность бедра: мягко укрепить, таз в нейтраль']);
  { const m = G('glute_med', 'WEAK'); if (m && !G('ql', 'SHORT')) proto.push([sd(m), ['ex_glute_med_wall_{s}'], 'средняя ягодичная: укрепить']); }
  { const m = G('glute_max', 'WEAK'); if (m) proto.push([['left'], ['ex_band_glute_bridge'], 'большая ягодичная: укрепить']); }
  { const m = G('rhomboid', 'WEAK') || G('lower_trap', 'WEAK') || G('thoracic_ext', 'WEAK'); if (m) proto.push([['left'], ['ex_y_raise'], 'межлопаточная зона: укрепить']); }
  for (const [sides, list, reason] of proto) for (const x of list) { if (ban && ban.has(base(x))) continue;
    const ids = sides.map(s2 => x.replace('{s}', s2)).filter((id, i, l) => ex(id) && l.indexOf(id) === i && !out.includes(id));
    if (ids.length && nB([...out, ...ids]) <= max) { out.push(...ids); ids.forEach(id => { why[id] = reason; rank[id] = 1; }); } }
  for (const r of rounds) for (const [g, list, reason] of r) for (const x of list) {
    if (/расслабить|снять/.test(reason) && hits(x)) continue;
    if (ban && ban.has(base(x))) continue;
    const ids = [...g.sides].map(sd => x.replace('{s}', sd)).filter((id, i, l) => ex(id) && l.indexOf(id) === i); if (!ids.length) continue;
    const add = ids.filter(id => !out.includes(id)); if (add.length && nB([...out, ...add]) <= max) { out.push(...add); add.forEach(id => { why[id] = reason; rank[id] = r === rounds[2] ? 2 : /расслабить|снять/.test(reason) ? 0 : 1; }); } break; }
  // порядок занятия (16.11.2026): МФР и подвижность → растяжка → нейтраль таза (дыхание, 90/90) → активация → движение
  const stage = id => { const e = ex(id) || {}, b = base(id);
    if (rank[id] === 2) return 4; if (/_mfr$/.test(b) || e.category === 'подвижность' || b === 'ex_cat_cow') return 0;
    if (e.category === 'растяжка') return 1; if (NEUTRAL.has(b)) return 2; return 3; };
  const ids = out.map((id, i) => [id, i]).sort((x, y) => (stage(x[0]) - stage(y[0])) || x[1] - y[1]).map(x => x[0]);
  // жалобы: убрать нагрузку на больную зону, добавить упражнение по жалобе (js/complaints.js)
  if (!pains || !pains.length) return { ids, why };
  const pp = painPlan(ids, pains, { has: id => !!ex(id), max, add }); pp.added.forEach(a => { why[a.id] = 'по жалобе: ' + painLabel(a.e); });
  return { ids: pp.ids, why, pain: pp };
}
const autoEx = a => chainEx((a.quick || {}).zones || [], 8, a.complaints || null, { ban: bansOf((a.quick || {}).by) }).ids;
// сколько упражнений, решает специалист: потолка нет. Автоподбор по замеру по-прежнему дает до 8 разных
export const hwEx = a => [...new Set((a.plan && Array.isArray(a.plan.ex) && a.plan.ex.length ? a.plan.ex : autoEx(a)).filter(id => C.exercises[id]))];
const exBase = id => id.replace(/_(left|right)$/, '');
const exLabel = id => C.exercises[id].title.split(' (')[0] + (id.endsWith('_right') ? ', правая' : id.endsWith('_left') ? ', левая' : '');
// левая и правая версии одного упражнения в отчете одной строкой
const exRows = ids => ids.map(id => C.exercises[id]).filter((e, i, l) => l.findIndex(x => x.title.split(' (')[0] === e.title.split(' (')[0]) === i);
// в одной строке обе стороны; если задана только одна, так и пишем
const rowName = (e, ids) => { const b = exBase(e.id), two = b !== e.id && ids.includes(b + '_left') && ids.includes(b + '_right'); return two ? e.title.split(' (')[0] : exLabel(e.id); };
const sameSet = (x, y) => x.length === y.length && x.every(id => y.includes(id));
const DAYMS = 864e5;
/** Блок в карточке клиента: что задано, дошло ли до клиента, как он занимается. */
let pulledAt = 0, progAt = 0;
async function hwBlock(host, aid) {
  const a = await row('assessments', aid), c = await row('clients', a.clientId), ids = hwEx(a), hw = c.hw || null;
  const since = hw ? hw.at : Date.now() - 14 * DAYMS, log = ((c.progress && c.progress.vas) || []).filter(r => r.t >= since - DAYMS);
  const days = new Set(log.filter(r => (r.n || 0) > 0).map(r => new Date(r.t).toDateString())).size, pp = log.filter(r => r.pre != null && r.post != null);
  const avg = k => (pp.reduce((x, r) => x + r[k], 0) / pp.length).toFixed(1).replace('.', ',');
  const diff = hw && !sameSet(ids, hw.ex || []), fresh = hw && hw.seen && (hw.seenUpd || 0) >= (hw.upd || 0);
  const when = t => `${_pro.fmtDate(t)}, ${new Date(t).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}`;
  const plural = n => n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'дня' : 'дней';
  // статус говорит только то, что известно: ссылку создали, клиент открыл, версия у него актуальная
  const status = !hw ? 'Не передана клиенту'
    : !hw.seen ? `<span class="mark WEAK"></span> Ссылка готова, клиент ещё не открывал`
    : `<span class="mark OK"></span> Клиент открыл ${when(hw.seen)}${fresh ? ', видит последнюю версию' : '. Новая версия появится у него, когда он откроет приложение'}.`;
  host.innerHTML = `<div class="eyebrow">Домашнее задание</div>
    <div class="card" style="display:flex;flex-direction:column;gap:10px">
      ${ids.length ? exRows(ids).map((e, n) => `<div class="row" style="font-size:15px;gap:12px">${exThumbBtn(e)}<span style="flex:1;min-width:0">${n + 1}. ${esc(rowName(e, ids))}<small class="sub" style="display:block;font-size:12px;line-height:1.35">${esc(e.dose || '')}</small></span></div>`).join('') : '<p class="sub" style="font-size:14px">Пока пусто: отметьте зоны или выберите упражнения сами.</p>'}
      ${c.demo ? '<p class="sub" style="font-size:12px">Это пример. Настоящему клиенту домашка передается ссылкой или QR-кодом.</p>' : c.nocard ? '<p class="sub" style="font-size:12px">Чтобы передать домашку, заведите карточку клиента.</p>' : `<p class="sub" style="font-size:13px;line-height:1.45">${status}${diff ? '<br><b style="color:var(--short-t)">Вы изменили список: нажмите «Обновить у клиента».</b>' : ''}${hw && hw.seen ? `<br>Занимался ${days} ${plural(days)} из ${Math.max(1, Math.ceil((Date.now() - hw.at) / DAYMS))}${pp.length ? ` · боль до ${avg('pre')}, после ${avg('post')}` : ''}` : ''}</p>`}
      <div style="display:flex;flex-direction:column;gap:8px">${c.nocard || c.demo ? '' : `<button class="btn" id="hwgo" ${ids.length ? '' : 'disabled'}>${ic(diff ? 'rotate-ccw' : 'share', 's')}${!hw ? 'Передать клиенту' : diff ? 'Обновить у клиента' : 'Передать ещё раз'}</button>`}<button class="btn line" id="hwed">${ic('pencil', 's')}Изменить список</button></div>
    </div>`;
  wireEx3d(host, id => C.exercises[id], { fail: toast });
  host.querySelector('#hwed').onclick = () => hwPicker(a, () => hwBlock(host, aid));
  const go = host.querySelector('#hwgo'); if (go) go.onclick = async () => { if (hw && !diff) return handSheet(c, hwUrl(hw), hw.seen ? 'again' : 'new');
    go.disabled = true; go.textContent = 'Готовлю ссылку…'; await sendHw(aid); hwBlock(host, aid); };
  // ждем подтверждение «открыл»: забираем ящики не чаще раза в 30 секунд, пока карточка открыта
  if (hw && !fresh && Date.now() - pulledAt > 30e3) { pulledAt = Date.now(); pullResults().then(() => row('clients', c.id)).then(c2 => { if (c2 && c2.hw && (c2.hw.seen !== hw.seen || c2.hw.seenUpd !== hw.seenUpd) && host.isConnected) hwBlock(host, aid); }).catch(() => {}); }
}
/** Вторая карточка: та же программа с 3D и голосом, что у людей с YouTube, но по замеру специалиста. Клиенту переснимать не нужно. */
async function progBlock(host, aid) {
  const a = await row('assessments', aid), c = await row('clients', a.clientId); if (!host.isConnected || c.demo || c.nocard || !(a.quick && a.quick.by)) return; const p = c.prog || null, log = (p && p.log) || [], d = t => new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'long' }), lastP = log.filter(x => x.p).at(-1), other = p && p.aid !== aid;
  const plural = n => n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'дня' : 'дней';
  // состав по телу клиента: пары из замера, специалист выбирает главную область и убирает упражнения (g и n кабинета клиента)
  const t = await loadPairs().catch(() => null), cfg = progCfg(c), list = t ? progList(a, cfg, t) : [], changed = p && !other && !sameCfg(cfg, p.cfg || {});
  const comp = list.length ? `<div style="display:flex;flex-direction:column;gap:6px">${list.map(x => `<div style="font-size:14px;line-height:1.4"><b>${esc(x.area)}</b><span class="sub">${x.side ? ', ' + x.side : ''}: ${x.ids.map(id => esc(t.cards[id].title)).join(', ')}</span></div>`).join('')}</div>` : '';
  const st = !p ? 'Для клиентов, которым вы уже сделали скрининг: 12 занятий по этому замеру, голос и 3D ведут сами. Переснимать не нужно, 4 недели начнутся сегодня.'
    : !p.seen ? `<span class="mark WEAK"></span> Ссылка готова ${d(p.at)}, клиент ещё не открывал` : `<span class="mark OK"></span> Клиент открыл ${d(p.seen)}. Занимался ${log.length} ${plural(log.length)}${log.length ? `, последний раз ${d(log.at(-1).t)}` : ''}${lastP ? `. Дискомфорт: ${lastP.p.toLowerCase()}` : ''}.`;
  host.innerHTML = `<div class="card" style="display:flex;flex-direction:column;gap:10px"><b style="font-size:17px">Программа «${PROGRAM}»</b><p class="sub" style="font-size:14px;line-height:1.45">${st}</p>${log.some(x => x.p === 'Сильный') ? '<p style="font-size:14px;line-height:1.45;color:var(--over-t)"><b>Был сильный дискомфорт.</b> Свяжитесь с клиентом. Упражнение, после которого он возник, программа уже убрала.</p>' : ''}
    ${comp ? `<div class="eyebrow" style="margin:2px 0 -4px">${modeOf(cfg, t) ? 'Особый случай: ' + modeName(modeOf(cfg, t)) : 'По телу клиента'}${cfg.g && !modeOf(cfg, t) ? ', главное: ' + esc((GOALS.find(g => g[0] === cfg.g) || [])[1]) : ''}</div>${comp}` : ''}${changed ? '<b style="font-size:14px;color:var(--short-t)">Вы изменили состав: отправьте клиенту новую ссылку.</b>' : ''}
    <div style="display:flex;flex-direction:column;gap:8px"><button class="btn${p && !other && !changed ? ' line' : ''}" id="pgo">${ic('share', 's')}${!p ? 'Отправить программу' : other ? 'Новая программа по этому замеру' : changed ? 'Отправить новую версию' : 'Отправить ссылку ещё раз'}</button>${list.length ? `<button class="btn line" id="pged">${ic('pencil', 's')}Изменить состав</button>` : ''}</div></div>`;
  const ed = host.querySelector('#pged'); if (ed) ed.onclick = () => progPicker(a, c, t, () => progBlock(host, aid));
  const b = host.querySelector('#pgo'); b.onclick = async () => { if (p && !other && !changed) return handSheet(c, progUrl(p), 'prog', progMin(list, t)); if (!(await _pro.canTrack(c))) return; b.disabled = true; b.textContent = 'Готовлю ссылку…';
    try { const url = await programLink(c, a, cfg, modeOf(cfg, t)); track('prog_sent', null, false); handSheet(c, url, 'prog', progMin(list, t)); } catch (e) { toast('Не удалось подготовить: ' + e.message); } progBlock(host, aid); };
}
const progCfg = c => ({ g: (c.progCfg && c.progCfg.g) || '', n: ((c.progCfg && c.progCfg.n) || []).slice(0, 20), m: (c.progCfg && c.progCfg.m) || '' });
/** Особый случай из data/pairs.json (modes): свой набор вместо подбора по замеру. */
const modeOf = (cfg, t) => (cfg && cfg.m && t && t.modes && t.modes[cfg.m]) || null, modeName = m => `${m.title}, ${m.sub}`;
/** Самое длинное занятие программы в минутах: в сообщении клиенту не обещаем «до 10 минут», если выходит больше. */
const progMin = (list, t) => Math.max(0, ...list.map(x => Math.round(x.ids.reduce((s, id) => s + cardSec(t.cards[id]), 0) / 60)));
const sameCfg = (x, y) => (x.g || '') === (y.g || '') && (x.m || '') === (y.m || '') && sameSet(x.n || [], y.n || []);
const SIDE = { RIGHT: 'справа', LEFT: 'слева' };
/** Что войдет в программу клиента: те же пары, что соберет его телефон (personPairs), без убранных специалистом упражнений. */
export function progList(a, cfg, t) {
  const rec = { t: a.date, by: a.quick.by, zones: a.quick.zones || [], m: cfg.m || '' };
  return personPairs(rec, cfg.g || '', t).map(pr => { const all = zoneIds(pr).filter(id => t.cards[id]), ids = all.filter(id => !(cfg.n || []).includes(id));
    return { area: areaName(pr.zone) + (pr.extra && pr.zone.of ? ', дополнительно' : ''), side: SIDE[pr.side] || '', all, ids: ids.length ? ids : all }; }).filter(x => x.all.length);
}
export function progPicker(a, c, t, done) {
  const cfg = progCfg(c), d = document.createElement('div'); d.className = 'sheet';
  const draw = () => { const list = progList(a, cfg, t);
    d.innerHTML = `<div style="max-height:86dvh;display:flex;flex-direction:column"><h2 style="font-size:20px">Состав программы</h2><p class="sub" style="font-size:13px;margin-top:4px;line-height:1.4">Упражнения подобраны по замеру клиента. Выберите, чему уделить главное внимание, и снимите лишнее. В каждой области остается хотя бы одно упражнение.</p>
      <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:10px">${[['', 'По замеру'], ...GOALS].map(([id, n]) => `<button data-g="${id}" style="padding:8px 12px;border-radius:999px;border:1px solid var(--line);background:${!cfg.m && cfg.g === id ? 'var(--ink)' : 'transparent'};color:${!cfg.m && cfg.g === id ? 'var(--bg)' : 'inherit'};font-size:14px">${esc(n)}</button>`).join('')}</div>
      ${t.modes ? `<div class="sub" style="font-size:13px;margin-top:10px">Особый случай: дайверы, фридайверы, вокалисты. Набор не зависит от замера.</div><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">${Object.entries(t.modes).map(([id, m]) => `<button data-m="${id}" aria-pressed="${cfg.m === id}" style="padding:8px 12px;border-radius:999px;border:1px solid var(--line);background:${cfg.m === id ? 'var(--ink)' : 'transparent'};color:${cfg.m === id ? 'var(--bg)' : 'inherit'};font-size:14px">${esc(modeName(m))}</button>`).join('')}</div>` : ''}
      <div style="overflow:auto;margin-top:10px;flex:1">${list.map(x => `<div style="margin-top:10px"><b style="font-size:15px">${esc(x.area)}</b>${x.side ? `<span class="sub" style="font-size:13px">, ${x.side}</span>` : ''}${x.all.map(id => `<label class="row" style="padding:7px 0;font-size:15px;gap:10px"><input type="checkbox" data-c="${id}" ${(cfg.n || []).includes(id) ? '' : 'checked'} style="width:20px;height:20px;accent-color:var(--ink)"><span style="flex:1">${esc(t.cards[id].title)}</span><span class="sub" style="font-size:12px">${esc(t.cards[id].dose || '')}</span></label>`).join('')}</div>`).join('')}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><button class="btn line" id="pgauto">Как по замеру</button><button class="btn" id="pgok">Готово</button></div></div>`;
    d.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { cfg.g = b.dataset.g; cfg.m = ''; draw(); });
    d.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { cfg.m = cfg.m === b.dataset.m ? '' : b.dataset.m; draw(); });
    d.querySelectorAll('[data-c]').forEach(b => b.onchange = () => { const id = b.dataset.c, x = list.find(r => r.all.includes(id));
      if (!b.checked && x.all.filter(y => !cfg.n.includes(y) && y !== id).length === 0) { b.checked = true; return toast('В области должно остаться хотя бы одно упражнение'); }
      cfg.n = b.checked ? cfg.n.filter(y => y !== id) : [...new Set([...cfg.n, id])].slice(0, 20); });
    d.querySelector('#pgauto').onclick = () => save({ g: '', n: [] }); d.querySelector('#pgok').onclick = () => save(cfg); };
  const save = async v => { c.progCfg = { g: v.g || '', n: (v.n || []).slice(0, 20), ...(v.m ? { m: v.m } : {}) }; await _pro.put('clients', c); d.remove(); done(); };
  document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); }; draw();
}
const hwUrl = hw => location.origin + '/#rep=' + hw.id + '.' + hw.key;
function hwPicker(a, done) {
  const cur = hwEx(a), sel = new Map(), d = document.createElement('div'); d.className = 'sheet';
  // одна строка на упражнение: левая и правая сторона это одно упражнение, сторона выбирается под названием
  const rows = new Map(); for (const e of Object.values(C.exercises)) { const b = exBase(e.id); if (!rows.has(b)) rows.set(b, []); rows.get(b).push(e); }
  for (const l of rows.values()) l.sort((x, y) => x.id.localeCompare(y.id)); // left раньше right
  for (const id of cur) { const b = exBase(id); if (!sel.has(b)) sel.set(b, new Set()); sel.get(b).add(id); }
  const name = l => l[0].title.split(' (')[0], order = [...sel.keys()], at = b => { const i = order.indexOf(b); return i < 0 ? 1e3 : i; };
  const list = [...rows].sort((x, y) => at(x[0]) - at(y[0]) || name(x[1]).localeCompare(name(y[1])));
  const ids = () => [...sel].flatMap(([b, st]) => rows.get(b).map(e => e.id).filter(id => st.has(id)));
  const sides = (b, l) => l.length < 2 ? '' : `<span class="seg" data-sides="${b}" style="display:${sel.has(b) ? 'flex' : 'none'};margin-top:6px">${[['both', 'Обе'], ['left', 'Левая'], ['right', 'Правая']].map(([k, t]) => `<button type="button" data-sd="${k}" style="min-height:44px;font-size:13px">${t}</button>`).join('')}</span>`;
  d.innerHTML = `<div style="max-height:86dvh;display:flex;flex-direction:column"><h2 style="font-size:20px">Домашнее задание</h2><p class="sub" id="hwn" aria-live="polite" style="font-size:13px;margin-top:4px"></p>
    <input id="hwq" class="field" type="search" placeholder="Найти упражнение" style="margin-top:10px;height:44px;flex:none" aria-label="Поиск упражнения">
    <div id="hwl" style="overflow:auto;margin-top:8px;flex:1">${list.map(([b, l]) => `<label class="row" data-q="${esc([l[0].title, l[0].goal, l[0].category].filter(Boolean).join(' ').toLowerCase())}" style="padding:8px 0;font-size:15px;gap:10px"><input type="checkbox" data-e="${b}" ${sel.has(b) ? 'checked' : ''} style="width:20px;height:20px;flex:none;accent-color:var(--ink)">${exThumbBtn(l[0], 'width:56px;height:42px')}<span style="flex:1;min-width:0">${esc(name(l))}<small class="sub" style="display:block;font-size:12px">${esc(l[0].dose || '')}</small>${sides(b, l)}</span></label>`).join('')}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><button class="btn line" id="hwauto">По замеру</button><button class="btn" id="hwok">Готово</button></div></div>`;
  document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); };
  const paint = () => { const l = ids(), n = sel.size, min = Math.round(l.reduce((s, id) => s + coachSec(C.exercises[id]) + REST_NEXT + 15, 0) / 60);
    d.querySelector('#hwn').textContent = n ? `Выбрано: ${n}, занятие около ${Math.max(1, min)} мин` : 'Ничего не выбрано: клиент получит подбор по замеру.';
    d.querySelectorAll('[data-sides]').forEach(g => { const st = sel.get(g.dataset.sides); g.style.display = st ? 'flex' : 'none'; if (!st) return;
      const k = st.size > 1 ? 'both' : [...st][0].endsWith('_left') ? 'left' : 'right'; g.querySelectorAll('[data-sd]').forEach(x => { x.classList.toggle('on', x.dataset.sd === k); x.setAttribute('aria-pressed', x.dataset.sd === k); }); }); };
  wireEx3d(d, id => C.exercises[id], { fail: toast });
  d.querySelector('#hwq').oninput = e => { const q = e.target.value.trim().toLowerCase(); d.querySelectorAll('[data-q]').forEach(l => { l.hidden = !!q && !l.dataset.q.includes(q); }); };
  d.querySelectorAll('[data-e]').forEach(b => b.onchange = () => { const k = b.dataset.e; b.checked ? sel.set(k, new Set(rows.get(k).map(e => e.id))) : sel.delete(k); paint(); });
  d.querySelectorAll('[data-sd]').forEach(x => x.onclick = ev => { ev.preventDefault(); const b = x.closest('[data-sides]').dataset.sides, k = x.dataset.sd; sel.set(b, new Set(rows.get(b).map(e => e.id).filter(id => k === 'both' || id.endsWith('_' + k)))); paint(); });
  paint();
  const save = async ex => { a.plan = { text: '', ...(a.plan || {}), ex }; await _pro.put('assessments', a); d.remove(); done(); };
  d.querySelector('#hwauto').onclick = () => save([]); d.querySelector('#hwok').onclick = () => save(ids());
}
/** Отчет и домашка одной ссылкой. Первый раз ссылку отправляет специалист, дальше содержимое меняется по ней само. */
async function sendHw(aid) {
  const a = await row('assessments', aid), c = await row('clients', a.clientId), ph = (await row('poses', aid)) || {};
  if (!(await _pro.canTrack(c))) return; // домашка по ссылке = ведение клиента
  try { const cv = await renderReport(a, c, ph.photos || {}), author = (await _pro.meta('profile')) || _pro.author(), contact = (await _pro.meta('contact')) || '';
    const info = { name: c.name, date: _pro.fmtDate(a.date), author, contact, at: a.date, ex: hwEx(a), next: +a.nextDate || 0, note: String((a.plan && a.plan.text) || '').slice(0, 600),
      focus: taskGroups((a.quick || {}).zones).map(g => `${g.t}: ${g.list.join(', ')}`).slice(0, 3) };
    const { url, fresh } = await homeworkLink(c, cv, info); track('hw_sent', { c: fresh ? 'new' : 'update', n: info.ex.length }, false);
    handSheet(c, url, fresh ? 'new' : 'update');
  } catch (e) { toast('Не удалось отправить: ' + e.message); }
}
/** Как отдать ссылку клиенту: QR при встрече, Telegram, WhatsApp, другое приложение, копия. Почта и телефон клиента не нужны. */
function handSheet(c, url, mode = 'new', min = 0) {
  const first = c.name.split(' ')[0], text = mode === 'prog' ? `${first}, здравствуйте! Ваша домашняя программа на 4 недели: 3 занятия в неделю ${min > 10 ? 'примерно по ' + min + ' минут' : 'до 10 минут'}, голос ведёт. Откройте ссылку:` : mode === 'update' ? `${first}, я обновил ваше домашнее задание. Откройте приложение BodyPassport или ссылку:` : `${first}, здравствуйте! Ваш замер и домашнее задание. Откройте ссылку и нажмите «Установить»: когда я поменяю упражнения, они обновятся сами.`;
  const q = qrcode(0, 'M'); q.addData(url, 'Byte'); q.make();
  const d = document.createElement('div'); d.className = 'sheet';
  const ch = (id, icon, t) => `<button class="btn line" id="${id}">${ic(icon, 's')}${t}</button>`;
  d.innerHTML = `<div><h2 style="font-size:20px">${mode === 'update' ? 'Сообщить клиенту' : 'Передать клиенту'}</h2>
    <p class="sub" style="font-size:13px;margin-top:4px">${mode === 'update' ? 'Новая версия сохранена. Клиент увидит её по прежней ссылке, когда откроет приложение. Можно написать ему, чтобы открыл сейчас.' : 'Клиент рядом: пусть наведёт камеру телефона на код. Иначе отправьте в мессенджер.'}</p>
    ${mode === 'update' ? '' : `<div style="background:#fff;border-radius:20px;padding:14px;margin:14px auto 0;width:min(240px,70vw)">${q.createSvgTag({ cellSize: 6, margin: 0, scalable: true })}</div>`}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px">${ch('hwtg', 'message-square', 'Telegram')}${ch('hwwa', 'message-square', 'WhatsApp')}${navigator.share ? ch('hwsh', 'share', 'Другое') : ''}${ch('hwcp', 'download', 'Копировать')}</div>
    <p class="sub" style="font-size:12px;margin-top:10px">${mode === 'update' ? 'Когда клиент откроет, в карточке появится «видит последнюю версию».' : 'Когда клиент откроет ссылку, в карточке появится «Клиент открыл».'}</p>
    <button class="btn ghost" id="hwx" style="margin-top:6px;border:0">Готово</button></div>`;
  document.body.appendChild(d); d.onclick = e => { if (e.target === d || e.target.id === 'hwx') d.remove(); };
  const used = via => track('hw_sent', { c: 'via_' + via }, false), enc = encodeURIComponent;
  d.querySelector('#hwtg').onclick = () => { used('tg'); open(`https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`, '_blank', 'noopener'); };
  d.querySelector('#hwwa').onclick = () => { used('wa'); open(`https://wa.me/?text=${enc(text + ' ' + url)}`, '_blank', 'noopener'); };
  if (d.querySelector('#hwsh')) d.querySelector('#hwsh').onclick = () => { used('share'); navigator.share({ text, url }).catch(() => {}); };
  d.querySelector('#hwcp').onclick = async () => { used('copy'); try { await navigator.clipboard.writeText(text + ' ' + url); toast('Скопировано: вставьте в переписку с клиентом'); } catch (e) { prompt('Скопируйте ссылку', url); } };
  if (mode !== 'update') track('hw_sent', { c: 'qr_shown' }, false);
}
// клиенту: одна короткая фраза на показатель, без чисел (числа у специалиста и в «Измерено»)
const PLAIN = { headForward: ['Голова выдвинута вперёд', 'Голова отведена назад'], headTilt: ['Голова наклонена к правому плечу', 'Голова наклонена к левому плечу'],
  shoulderTilt: ['Правое плечо ниже левого', 'Левое плечо ниже правого'], pelvicTilt: ['Таз: правая сторона ниже', 'Таз: левая сторона ниже'], trunkLateral: ['Корпус смещен вправо', 'Корпус смещен влево'],
  shoulderShift: ['Плечи впереди таза', 'Плечи позади таза'], hipShift: ['Таз смещён вперёд', 'Таз смещён назад'], kneeHyper: ['Колени уходят назад', 'Колени согнуты'],
  kneeR: ['Правое колено уходит внутрь', 'Правое колено уходит наружу'], kneeL: ['Левое колено уходит внутрь', 'Левое колено уходит наружу'],
  squatKneeR: ['В полуприседе правое колено уходит внутрь', 'В полуприседе правое колено уходит наружу'], squatKneeL: ['В полуприседе левое колено уходит внутрь', 'В полуприседе левое колено уходит наружу'],
  squatPelvis: ['В полуприседе таз перекошен: правая сторона ниже', 'В полуприседе таз перекошен: левая сторона ниже'] };
export function plainObs(by, max = 3) { const best = {};
  for (const v of VIEWS) for (const m of (by || {})[v.id] || []) { if (!isOut(m) || !PLAIN[m.key]) continue; const sc = Math.abs(m.v) / m.err; if (!best[m.key] || sc > best[m.key].sc) best[m.key] = { sc, t: PLAIN[m.key][m.v > 0 ? 0 : 1] }; }
  return Object.values(best).sort((a, b) => b.sc - a.sc).slice(0, max).map(x => x.t); }
/** Зоны языком задач, сгруппированные: «Укрепить: глубокие мышцы шеи, верх плеча справа». Одна зона с двух сторон пишется один раз. */
export function taskGroups(zones) { const g = new Map();
  for (const z of zones || []) { if (!g.has(z.k)) g.set(z.k, new Map()); const m = g.get(z.k), nm = ((C.muscles[z.id] || {}).zone || zoneName(z)).toLowerCase(); if (!m.has(nm)) m.set(nm, new Set()); m.get(nm).add(z.side); }
  return [...g].map(([k, m]) => ({ k, t: TASK[k], list: [...m].map(([nm, s]) => s.size > 1 ? nm : `${nm} ${sideRu([...s][0])}`.trim()) })); }
/** Клиенту два списка: красный «Расслабить» и синий «Укрепить» (мягко укрепить входит в «Укрепить»). */
export const clientGroups = zones => taskGroups((zones || []).map(z => ({ ...z, k: z.k === 'SHORT' ? 'SHORT' : 'WEAK' }))).sort((a, b) => (a.k === 'SHORT' ? 0 : 1) - (b.k === 'SHORT' ? 0 : 1));
const REPORT_GAIN = 2; // усиление фигуры в отчете клиенту по умолчанию
const gainPlate = g => g > 1 ? `<div style="font-size:13px;font-weight:700;color:#B45309;background:#FEF3C7;border-radius:10px;padding:6px 10px;margin-top:8px">Показано с увеличением ×${String(g).replace('.', ',')}, не реальный масштаб</div>` : '';
// ---------- замеры на фото: линии, отвес и подписи отклонений прямо у суставов (паспорт, было → стало) ----------
const MONO = "'JetBrains Mono', ui-monospace, monospace", SANS = "Inter, -apple-system, system-ui, sans-serif";
// у какого сустава подписать показатель и с какой стороны тела ставить подпись
const ANCHOR = { headTilt: [[P.L_EAR, P.R_EAR], 'Голова'], shoulderTilt: [[P.L_SHOULDER, P.R_SHOULDER], 'Плечи'], pelvicTilt: [[P.L_HIP, P.R_HIP], 'Таз'], trunkLateral: [[P.L_SHOULDER, P.R_SHOULDER, P.L_HIP, P.R_HIP], 'Корпус'],
  headForward: [[P.L_EAR, P.R_EAR], 'Голова'], shoulderShift: [[P.L_SHOULDER, P.R_SHOULDER], 'Плечо'], hipShift: [[P.L_HIP, P.R_HIP], 'Таз'], kneeHyper: [[P.L_KNEE, P.R_KNEE], 'Колено'],
  kneeR: [[P.R_KNEE], 'Колено'], kneeL: [[P.L_KNEE], 'Колено'], squatKneeR: [[P.R_KNEE], 'Колено'], squatKneeL: [[P.L_KNEE], 'Колено'], squatPelvis: [[P.L_HIP, P.R_HIP], 'Таз'] };
const SIDE_PT = { right: { [P.L_EAR]: P.R_EAR, [P.L_SHOULDER]: P.R_SHOULDER, [P.L_HIP]: P.R_HIP, [P.L_KNEE]: P.R_KNEE }, left: { [P.R_EAR]: P.L_EAR, [P.R_SHOULDER]: P.L_SHOULDER, [P.R_HIP]: P.L_HIP, [P.R_KNEE]: P.L_KNEE } };
const loadedImg = new Map();
const imgOf = src => { if (!loadedImg.has(src)) loadedImg.set(src, new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; })); return loadedImg.get(src); };
/** Крен кадра по фону: стены, углы, двери и пол дают вертикали и горизонтали. Человек исключен (полоса по его точкам).
 *  Возвращает поправку в градусах (как roll датчика: levelled(pts, w, h, roll) делает кадр ровным) или 0, если фон не дает уверенной оценки. */
export function estimateRoll(src, w, h, pts) {
  const k = Math.min(1, 640 / Math.max(w, h)), W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, W, H); const px = g.getImageData(0, 0, W, H).data, L = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) L[i] = px[i * 4] * .299 + px[i * 4 + 1] * .587 + px[i * 4 + 2] * .114;
  let x0 = -1, x1 = -1; if (pts) { const xs = pts.filter(Boolean).map(p => p.x * k), a = Math.min(...xs), b = Math.max(...xs), pad = (b - a) * .35 + W * .04; x0 = a - pad; x1 = b + pad; }
  // тензор структуры по окну 15×15: голосуют только четкие прямые края (высокая когерентность), шум и фактура отсеиваются
  const N = W * H, XX = new Float32Array(N), YY = new Float32Array(N), XY = new Float32Array(N);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x;
    const gx = L[i - W + 1] + 2 * L[i + 1] + L[i + W + 1] - L[i - W - 1] - 2 * L[i - 1] - L[i + W - 1], gy = L[i + W - 1] + 2 * L[i + W] + L[i + W + 1] - L[i - W - 1] - 2 * L[i - W] - L[i - W + 1];
    XX[i] = gx * gx; YY[i] = gy * gy; XY[i] = gx * gy; }
  const box = A => { const T = new Float32Array(N), O = new Float32Array(N), r = 7;
    for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x < W + r; x++) { if (x + r < W) s += A[y * W + x + r]; if (x - r - 1 >= 0) s -= A[y * W + x - r - 1]; if (x >= 0 && x < W) T[y * W + x] = s; } }
    for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y < H + r; y++) { if (y + r < H) s += T[(y + r) * W + x]; if (y - r - 1 >= 0) s -= T[(y - r - 1) * W + x]; if (y >= 0 && y < H) O[y * W + x] = s; } } return O; };
  const SX = box(XX), SY = box(YY), SXY = box(XY), BIN = .25, R = 10, NB = Math.round(2 * R / BIN) + 1, hist = new Float32Array(NB);
  const wrap = a => ((a + 90) % 180 + 180) % 180 - 90;
  for (let y = 8; y < H - 8; y++) for (let x = 8; x < W - 8; x++) { if (x > x0 && x < x1) continue; const i = y * W + x, tr = SX[i] + SY[i]; if (tr < 225 * 1600) continue;
    const coh = Math.hypot(SX[i] - SY[i], 2 * SXY[i]) / tr; if (coh < .85) continue;
    const th = .5 * Math.atan2(2 * SXY[i], SX[i] - SY[i]) * 180 / Math.PI, tv = wrap(th), t2 = wrap(th + 90), wgt = Math.sqrt(tr) * coh;
    // вертикали (углы стен, двери) надежнее горизонталей: линия пола искажена перспективой
    if (Math.abs(tv) <= R) hist[Math.round((tv + R) / BIN)] += wgt; else if (Math.abs(t2) <= R) hist[Math.round((t2 + R) / BIN)] += wgt * .25; }
  const tot = hist.reduce((a, b) => a + b, 0); if (tot < 2e5) return 0;
  let best = 0, bi = 0; for (let i = 2; i < NB - 2; i++) { const s = hist[i - 2] + hist[i - 1] + hist[i] + hist[i + 1] + hist[i + 2]; if (s > best) { best = s; bi = i; } }
  // второй пик дальше 2° почти такой же: фон противоречит сам себе (стул, перспектива), кадр не трогаем
  let second = 0; for (let i = 2; i < NB - 2; i++) if (Math.abs(i - bi) * BIN > 2) second = Math.max(second, hist[i - 2] + hist[i - 1] + hist[i] + hist[i + 1] + hist[i + 2]);
  let sw = 0, sa = 0; for (let i = Math.max(0, bi - 4); i <= Math.min(NB - 1, bi + 4); i++) { sw += hist[i]; sa += hist[i] * (i * BIN - R); }
  const t = sw ? sa / sw : bi * BIN - R; // наклон линий фона; поправка обратная. Меньше 0,5°, неуверенный или спорный пик не трогаем
  return best / tot < .15 || second > .6 * best || Math.abs(t) < .5 || Math.abs(t) > 8 ? 0 : Math.round(-t * 10) / 10;
}
/** Фото вида с замерами. x: { photo, w, h, pts }, ms: показатели этого вида (quick-metrics). Холст 4:5, тело по центру. */
async function drawMeasure(cv, x, view, ms, compact = false, nums = true) {
  const im = x && x.photo ? await imgOf(x.photo) : null; if (!im || !cv.isConnected) return false;
  try { await Promise.all([document.fonts.load(`600 20px ${MONO}`), document.fonts.load(`500 20px ${SANS}`)]); } catch (e) {}
  // компактно (два фото рядом): холст крупнее при тех же размерах подписей, поэтому подписи относительно мельче
  const d = Math.min(2, devicePixelRatio || 1), W = Math.round(cv.clientWidth * d * (compact ? 1.7 : 1)) || 600, H = Math.round(W * 1.25); cv.width = W; cv.height = H;
  // кадр выровнен по горизонту: фото и точки повернуты на крен телефона (датчик или оценка по фону), как и в расчете замеров
  const deg = x.roll || 0, g = cv.getContext('2d'), pts = x.pts && deg ? levelled(x.pts, x.w, x.h, deg) : x.pts, ids = EDIT_POINTS[view];
  // кадр по телу: от макушки до стоп с запасом, пропорция холста
  let bx = 0, by = 0, bw = x.w, bh = x.h;
  if (pts) { const ys = ids.map(i => pts[i].y), xs = ids.map(i => pts[i].x), top = Math.min(...ys), bot = Math.max(...ys), span = bot - top;
    bh = Math.min(x.h, span * 1.5); bw = Math.min(x.w, bh * W / H); if (bw === x.w) bh = Math.min(x.h, bw * H / W);
    by = Math.max(0, Math.min(x.h - bh, top - Math.max(0, bh - span) * .7)); bx = Math.max(0, Math.min(x.w - bw, (Math.min(...xs) + Math.max(...xs)) / 2 - bw / 2)); }
  const sc = Math.min(W / bw, H / bh), ox = (W - bw * sc) / 2, oy = (H - bh * sc) / 2;
  g.fillStyle = '#1C1C1E'; g.fillRect(0, 0, W, H);
  // углы после поворота закрыты размытой копией фото: тело целиком в кадре, пустых клиньев нет
  if (deg) { g.save(); g.filter = 'blur(12px)'; g.drawImage(im, ox - bw * sc * .15, oy - bh * sc * .15, bw * sc * 1.3, bh * sc * 1.3); g.restore();
    g.save(); g.beginPath(); g.rect(ox, oy, bw * sc, bh * sc); g.clip(); g.translate(ox - bx * sc, oy - by * sc); g.scale(sc, sc); g.translate(x.w / 2, x.h / 2); g.rotate(deg * Math.PI / 180); g.drawImage(im, -x.w / 2, -x.h / 2); g.restore(); }
  else g.drawImage(im, bx, by, bw, bh, ox, oy, bw * sc, bh * sc);
  g.fillStyle = 'rgba(10,10,12,.22)'; g.fillRect(0, 0, W, H);
  // сетка как в правке точек (переключатель «Сетка» общий): тонкие квадратные клетки
  if (showGrid) { const cell = W / 8; g.beginPath(); for (let gx = cell; gx < W - 1; gx += cell) { g.moveTo(gx, 0); g.lineTo(gx, H); } for (let gy = cell; gy < H - 1; gy += cell) { g.moveTo(0, gy); g.lineTo(W, gy); }
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1.6 * d; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = .6 * d; g.stroke(); }
  if (!pts) return true;
  const X = i => ox + (pts[i].x - bx) * sc, Y = i => oy + (pts[i].y - by) * sc, CY = '#0EA5E9', AM = '#FF9F0A';
  const out = new Set(ms.filter(isOut).map(m => m.key));
  // отвес от середины стоп и горизонтали через плечи и таз
  const ax = view === 'right' ? X(P.R_ANKLE) : view === 'left' ? X(P.L_ANKLE) : (X(P.L_ANKLE) + X(P.R_ANKLE)) / 2;
  g.save(); g.shadowColor = 'rgba(14,165,233,.8)'; g.shadowBlur = 8 * d; g.strokeStyle = 'rgba(14,165,233,.9)'; g.lineWidth = 1 * d; g.beginPath(); g.moveTo(ax, 0); g.lineTo(ax, H); g.stroke(); g.restore();
  // скелет: сегмент с показателем вне погрешности янтарный
  const hot = { front: { [P.L_SHOULDER + ':' + P.R_SHOULDER]: 'shoulderTilt', [P.L_HIP + ':' + P.R_HIP]: 'pelvicTilt', [P.L_EAR + ':' + P.R_EAR]: 'headTilt',
    [P.R_HIP + ':' + P.R_KNEE]: 'kneeR', [P.R_KNEE + ':' + P.R_ANKLE]: 'kneeR', [P.L_HIP + ':' + P.L_KNEE]: 'kneeL', [P.L_KNEE + ':' + P.L_ANKLE]: 'kneeL' } }; hot.back = hot.front;
  hot.squat = { [P.L_HIP + ':' + P.R_HIP]: 'squatPelvis', [P.R_HIP + ':' + P.R_KNEE]: 'squatKneeR', [P.R_KNEE + ':' + P.R_ANKLE]: 'squatKneeR', [P.L_HIP + ':' + P.L_KNEE]: 'squatKneeL', [P.L_KNEE + ':' + P.L_ANKLE]: 'squatKneeL' };
  for (const [a, b] of LINES[view]) { const k = (hot[view] || {})[a + ':' + b], on = k && out.has(k);
    g.save(); g.shadowColor = on ? 'rgba(255,159,10,.7)' : 'rgba(14,165,233,.7)'; g.shadowBlur = 6 * d; g.strokeStyle = on ? AM : CY; g.lineWidth = 1.5 * d; g.beginPath(); g.moveTo(X(a), Y(a)); g.lineTo(X(b), Y(b)); g.stroke(); g.restore(); }
  const dots = () => { for (const i of ids) { g.beginPath(); g.arc(X(i), Y(i), 5.5 * d, 0, 7); g.fillStyle = 'rgba(14,165,233,.25)'; g.fill(); g.beginPath(); g.arc(X(i), Y(i), 3 * d, 0, 7); g.fillStyle = '#E0F2FE'; g.fill(); g.lineWidth = 1.5 * d; g.strokeStyle = CY; g.stroke(); } };
  // подписи: значение моноширинным в пилюле, под ней что это; по очереди слева и справа от тела
  const placed = [], ptsXY = ids.map(i => [X(i), Y(i)]); let side = 0;
  // тело по ширине (точки плюс запас на руки): подписи стараемся класть в поля слева и справа от него
  const bxs = ptsXY.map(q => q[0]), bpad = (Math.max(...bxs) - Math.min(...bxs)) * .3 + 10 * d, body = { l: Math.min(...bxs) - bpad, r: Math.max(...bxs) + bpad }, margin = { l: body.l, r: W - body.r };
  // голова: подписи не кладем на лицо, а ставим над головой (или под подбородком, если сверху мало места)
  const hp = [P.NOSE, P.L_EAR, P.R_EAR].filter(i => pts[i]), span = Math.max(...ids.map(Y)) - Math.min(...ids.map(Y));
  const hx = hp.reduce((a, i) => a + X(i), 0) / hp.length, hy = hp.reduce((a, i) => a + Y(i), 0) / hp.length;
  const head = { l: hx - span * .08, r: hx + span * .08, t: hy - span * .09, b: hy + span * .08 };
  const label = (k, m) => { const [pp, name] = ANCHOR[k] || []; if (!pp) return; const pi = pp.map(i => (SIDE_PT[view] || {})[i] ?? i);
    const axp = pi.reduce((s, i) => s + X(i), 0) / pi.length; let ayp = pi.reduce((s, i) => s + Y(i), 0) / pi.length, isOut = out.has(k);
    const v = `${num(m.v)}${m.unit.trim() === '°' ? '°' : m.unit.includes('см') ? ' см' : '%'}`;
    // в пределах погрешности: короткая зеленая пилюля «Плечи 0,8°» без пояснения
    if (m.suspect || (!isOut && compact)) return; // невозможное значение не подписываем зеленым «в пределах» // «было → стало»: два узких фото, только отклонения
    const tv = isOut ? v : `${name} ${v}`; g.font = `600 ${(isOut ? 15 : 13) * d}px ${MONO}`; const vw = g.measureText(tv).width + 20 * d;
    g.font = `500 ${12 * d}px ${SANS}`; const sub = m.dir.replace(' (переразгибание)', '').replace(' (согнуто)', '').replace(' сторона', '');
    // текст под значением переносится по словам, чтобы подпись помещалась в поле сбоку от тела
    const room = Math.max(vw, 112 * d, Math.min(W * .42, Math.max(margin.l, margin.r) - 18 * d)), wrap = []; for (const w of sub.split(' ')) { const t = wrap.length ? wrap[wrap.length - 1] + ' ' + w : w;
      if (wrap.length && g.measureText(t).width + 18 * d > room) wrap.push(w); else if (wrap.length) wrap[wrap.length - 1] = t; else wrap.push(w); }
    const lines = isOut ? [name, ...wrap] : [];
    const sw = lines.length ? Math.max(...lines.map(t => g.measureText(t).width)) + 18 * d : 0, subH = (6 + lines.length * 16) * d;
    // колено: подпись со своей стороны, снаружи ноги
    const bwid = Math.max(vw, sw), want = /nee[RL]$/.test(k) ? axp < W / 2 : side++ % 2 === 0 ? axp > W / 2 : axp <= W / 2, hh = compact || !isOut ? 28 * d : 31 * d + subH;
    // место подписи: у края кадра, без наложения на точки, другие подписи и лицо; ближе к суставу по высоте
    let best = null; for (const left of [want, !want]) { const lx = left ? 12 * d : W - bwid - 12 * d;
      for (let st = -24; st <= 24; st++) { const ly = Math.max(8 * d, Math.min(H - hh - 4 * d, ayp - 20 * d + st * 7 * d)), r = { x: lx - 6 * d, y: ly - 6 * d, w: bwid + 12 * d, h: hh + 12 * d };
        const hit = (x, y) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
        const cost = ptsXY.filter(([x, y]) => hit(x, y)).length * 1000 + placed.filter(p => p.x < r.x + r.w && p.x + p.w > r.x && p.y < r.y + r.h && p.y + p.h > r.y).length * 800
          + (lx < head.r && lx + bwid > head.l && ly < head.b && ly + hh > head.t ? 600 : 0) + Math.max(0, Math.min(r.x + r.w, body.r) - Math.max(r.x, body.l)) / d * 3 + Math.abs(ly - (ayp - 20 * d)) / d + (left === want ? 0 : 40);
        if (!best || cost < best.cost) best = { cost, lx, ly, left }; } }
    const { lx, ly, left } = best, ly0 = ayp - 20 * d; placed.push({ x: lx, y: ly, w: bwid, h: hh });
    // подпись ушла с лица: выноска от макушки или подбородка, а не через лицо
    if (ly !== ly0 && axp > head.l && axp < head.r && ayp > head.t && ayp < head.b) ayp = ly < head.t ? head.t : head.b;
    g.strokeStyle = isOut ? 'rgba(255,159,10,.75)' : 'rgba(255,255,255,.35)'; g.lineWidth = 1 * d; g.beginPath(); g.moveTo(axp, ayp); g.lineTo(left ? lx + bwid : lx, ly + 14 * d); g.stroke();
    g.fillStyle = isOut ? 'rgba(58,36,6,.84)' : 'rgba(18,48,28,.84)'; g.beginPath(); g.roundRect(lx, ly, vw, 28 * d, 14 * d); g.fill();
    g.strokeStyle = isOut ? 'rgba(255,159,10,.55)' : 'rgba(48,209,88,.45)'; g.stroke(); g.fillStyle = isOut ? AM : '#30D158'; g.font = `600 ${(isOut ? 15 : 13) * d}px ${MONO}`; g.textBaseline = 'middle'; g.fillText(tv, lx + 10 * d, ly + 14.5 * d);
    if (!compact && isOut) { g.fillStyle = 'rgba(28,28,30,.8)'; g.beginPath(); g.roundRect(lx, ly + 31 * d, sw, subH, 11 * d); g.fill(); g.fillStyle = '#E5E5EA'; g.font = `500 ${12 * d}px ${SANS}`; lines.forEach((t, n) => g.fillText(t, lx + 9 * d, ly + (42.5 + n * 16) * d)); }
    g.textBaseline = 'alphabetic'; };
  // сначала вне погрешности (главное), потом остальные
  if (nums) for (const m of [...ms].sort((a, b) => (out.has(b.key) ? 1 : 0) - (out.has(a.key) ? 1 : 0))) label(m.key, m);
  dots(); // точки поверх подписей: специалист всегда видит, куда они поставлены
  return true;
}
/** «План»: одна строка на мышцу и задачу (стороны вместе): задача, мышца, цепочка упражнений.
 *  Касание раскрывает тест руками, технику, смену статуса и «Убрать». Заменяет прежние «Что делать», «Гипотезу» и список зон. */
const patName = id => ((C.patterns || []).find(p => p.id === id) || {}).name;
const zGroups = zones => { const g = new Map(); for (const z of zones) { const k = z.id + ':' + z.k; if (!g.has(k)) g.set(k, []); g.get(k).push(z); } return [...g]; };
/** Проверка руками для зоны плана: тест длины (признак гипертонуса) и тест силы (признак слабости), коротко «как» и «если».
 *  Для задачи «Укрепить» тест силы первым. «Руками» только для зажатой: перерастянутую и слабую не растягивают. */
const ptRows = (m, k) => { const t = m.pt; if (!t) return [m.proTest && `<b>Проверка:</b> ${esc(m.proTest)}`].filter(Boolean);
  const row = (h, how, res, txt) => `<b>${h}</b> ${esc(how)}<br><span style="color:var(--ink)">→ ${res}, если ${esc(txt)}</span>`;
  const len = t.len && row('Тест длины.', t.len[0], 'зажата (гипертонус)', t.len[1]), str = t.str && row('Тест силы.', t.str[0], 'слабая', t.str[1]);
  const hyper = t.len && t.str ? '<span style="color:var(--ink)">→ Перерастянута, если в тесте длины амплитуда больше другой стороны, а в тесте силы не держит.</span>' : '';
  return [...(k === 'WEAK' || k === 'HYPER' ? [str, len] : [len, str]), k === 'HYPER' && hyper, k === 'SHORT' && t.hands && `<b>Руками:</b> ${esc(t.hands)}`].filter(Boolean); };
// степень зоны 1–3: яркость цвета на 3D и точки у названия. Без степени: цепочка 1, остальные 2
const DEGN = ['лёгкая', 'средняя', 'выраженная'], degOf = z => z.d || (z.c ? 1 : 2);
const degDots = (z, c) => `<span aria-label="степень ${degOf(z)} из 3" style="margin-left:8px;letter-spacing:2px;font-size:11px;vertical-align:2px">${[1, 2, 3].map(n => `<span style="color:${c};opacity:${n <= degOf(z) ? 1 : .25}">●</span>`).join('')}</span>`;
function planBlock(zones, open = new Set(), pains = null, by = null) {
  const rows = zGroups(zones).map(([key, l]) => { const z = l[0], m = C.muscles[z.id] || {}, sd = l.length > 1 ? '' : ' ' + sideRu(z.side);
    const ex = m.name ? exRows(chainEx(l, 3, pains, { add: false, ban: bansOf(by) }).ids).map(e => esc(e.title.split(' (')[0])).join(' → ') : '', more = ptRows(m, z.k);
    return `<details data-pg="${key}" style="padding:9px 0;border-top:1px solid var(--line-2)"${open.has(key) ? ' open' : ''}><summary style="display:block;position:relative;padding-right:24px;list-style:none;cursor:pointer;font-size:15px;line-height:1.35"><span style="position:absolute;right:0;top:4px;color:var(--sub)">${ic('chevron-down', 's')}</span><span class="pill" style="font-size:12px;padding:2px 8px;margin-right:6px;color:${TCOL[z.k]};border-color:${TCOL[z.k]}">${TASK[z.k]}</span><b>${esc(zoneName(z))}</b><span class="sub">${sd}</span>${degDots(z, ZCOL[z.k])}${(() => { const tag = l[0].p && patName(l[0].p) ? `база: ${esc(patName(l[0].p))}` : l.every(x => x.c) ? 'по цепочке' : ''; return ex || tag ? `<div class="sub" style="font-size:13px;margin-top:3px">${tag ? `<span style="color:var(--ink);opacity:.8">${tag}</span>` + (ex ? ' · ' : '') : ''}${ex}</div>` : ''; })()}</summary>
      ${more.length ? `<div class="sub" style="font-size:13px;line-height:1.4;margin-top:6px;display:flex;flex-direction:column;gap:8px">${more.map(t => `<div>${t}</div>`).join('')}</div>` : ''}
      <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">${Object.keys(ZST).map(k => `<button class="pill" data-pk="${k}" style="height:32px;font-size:12px;padding:0 10px;${k === z.k ? `color:${ZCOL[k]};border-color:${ZCOL[k]};font-weight:600` : 'opacity:.7'}">${ZST[k]}</button>`).join('')}<span style="flex:1"></span><button class="round" data-px aria-label="Убрать зону" style="width:32px;height:32px">${ic('x', 's')}</button></div>
      <div class="row" style="gap:6px;margin-top:8px;align-items:center"><span class="sub" style="font-size:12px;margin-right:2px">Степень</span>${[1, 2, 3].map(n => `<button class="pill" data-pd="${n}" style="height:30px;font-size:12px;padding:0 10px;${n === degOf(z) ? `color:${ZCOL[z.k]};border-color:${ZCOL[z.k]};font-weight:600` : 'opacity:.7'}">${DEGN[n - 1]}</button>`).join('')}</div></details>`; });
  return `<div class="card" style="padding:12px 16px 12px"><div class="row"><b style="flex:1">План</b><span class="sub" style="font-size:12px">${rows.length ? 'гипотеза, проверьте руками' : ''}</span></div>
    ${rows.join('') || '<div class="sub" style="font-size:14px;padding:8px 0">По замеру выраженных зон нет</div>'}
    ${kneeOutNote(by) ? `<div style="font-size:13px;line-height:1.4;margin-top:8px;padding:8px 10px;border-radius:10px;background:var(--bg)">${esc(kneeOutNote(by))}</div>` : ''}
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:10px"><button class="btn line" id="qadd" style="height:44px;font-size:14px;padding:0 6px">${ic('plus', 's')}Зона</button><button class="btn line" id="qtpl" style="height:44px;font-size:14px;padding:0 6px">${ic('file-text', 's')}Шаблон</button><button class="btn line" id="qauto" style="height:44px;font-size:14px;padding:0 6px">${ic('rotate-ccw', 's')}Замер</button></div></div>`;
}
/** «Проверьте замер»: значения вне физиологии (не учтены) и расхождение правого и левого бока больше двух погрешностей
 *  (снимок не строго в профиль или поворот головы). Такие места специалист смотрит до выводов. */
const checkCard = by => { const f = v => String(Math.abs(v)).replace('.', ','), rows = [];
  for (const v of VIEWS) for (const m of by[v.id] || []) // колено в глубоком приседе: угол спереди — сгибание, а не ось; молча не учитываем, карточку не показываем
  if (m.suspect && !/^squatKnee/.test(m.key)) rows.push(`${esc(m.name)}: <span class="mono">${f(m.v)}${m.unit.trim() === '°' ? '°' : ' ' + m.unit.trim()}</span> вне физиологии, не учтено. Проверьте точки или переснимите`);
  for (const k of ['headForward', 'shoulderShift', 'hipShift', 'kneeHyper']) { const r = (by.right || []).find(m => m.key === k), l = (by.left || []).find(m => m.key === k);
    if (r && l && !r.suspect && !l.suspect && Math.abs(r.v - l.v) > 2 * r.err) rows.push(`${esc(r.name)}: справа <span class="mono">${f(r.v)}</span>, слева <span class="mono">${f(l.v)}</span>${r.unit.trim() === '°' ? '°' : ' ' + r.unit.trim()}. Бока расходятся: снимок не строго в профиль или поворот. В расчете среднее`); }
  return rows.length ? `<div class="card" style="padding:12px 16px;border:1px solid var(--short-t,#FF9F0A)"><b style="font-size:15px">Проверьте замер</b>${rows.map(t => `<p class="sub" style="font-size:13px;line-height:1.4;margin-top:6px">${t}</p>`).join('')}</div>` : ''; };
/** Что видно: показатели вне погрешности, самые заметные первыми; значение и погрешность моноширинным. */
const obsRows = by => { const r = []; for (const v of VIEWS) for (const m of by[v.id] || []) if (isOut(m)) r.push({ v, m, sc: Math.abs(m.v) / m.err });
  return r.sort((a, b) => b.sc - a.sc).slice(0, 4).map(({ v, m }) => `<div class="row" style="gap:10px;align-items:center;padding:12px 14px;min-height:56px"><span style="flex:1;font-size:15px;line-height:1.3">${m.name}<br><span class="sub" style="font-size:13px">${v.name} · ${m.dir}</span></span><span class="mt-val" style="font-size:15px;white-space:nowrap;color:#FF9F0A">${num(m.v)}${m.unit.trim() === '°' ? '°' : m.unit}</span></div>`).join(''); };
/** Блок результата (после теста и в карточке клиента): сцена «3D | Фото» с ракурсами, «Усилить», гипотезы по задачам,
 *  зоны со статусами, что видно, все замеры. st: { by, zones, gain, h }; photos: { front: { photo, w, h, pts }, … }. */
function panel(host, st, { onChange = () => {}, onNoFig = () => {}, photos = {} } = {}) {
  const n = VIEWS.reduce((s, v) => s + (st.by[v.id] || []).length, 0), out = VIEWS.reduce((s, v) => s + (st.by[v.id] || []).filter(isOut).length, 0);
  const hasPh = VIEWS.some(v => photos[v.id] && photos[v.id].pts); let v3 = null, mode = '3d', view = 'front';
  const pose = () => poseOf({ by: st.by, h: st.h || 170 }, st.gain);
  host.innerHTML = `<div class="card" id="qfcard" style="padding:12px">
      ${hasPh ? `<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><div class="seg" id="qmode" style="width:auto;flex:none"><button data-md="3d" class="on" style="padding:0 18px">3D</button><button data-md="ph" style="padding:0 18px">Фото</button></div><span style="flex:1"></span><button class="pill tog${showNums ? ' on' : ''}" id="qpnum" aria-pressed="${showNums}" style="display:none;height:34px">Цифры</button><button class="pill tog${showGrid ? ' on' : ''}" id="qpgrid" aria-pressed="${showGrid}" style="display:none;height:34px">Сетка</button><span class="mt-tag n" id="qmlbl">Типовая фигура</span></div>` : ''}
      <div id="q3d" style="height:min(58vh,420px);margin-top:10px"></div><canvas id="qph" style="width:100%;display:none;margin-top:10px;border-radius:22px"></canvas>
      <div class="seg" id="qview" style="margin-top:10px">${VIEWS.filter(v => !v.opt || (photos[v.id] && photos[v.id].pts)).map((v, i) => `<button data-vw="${v.id}" class="${i ? '' : 'on'}" style="padding:0 6px">${v.short || v.name}</button>`).join('')}</div>
      <div id="qgr"><div class="row" style="gap:10px;margin-top:10px"><span class="sub" style="font-size:13px;flex:none">Усилить</span><div class="seg" id="qgain" style="flex:1">${GAINS.map(g => `<button data-g="${g}" class="${g === st.gain ? 'on' : ''}" style="padding:0 6px">×${String(g).replace('.', ',')}</button>`).join('')}</div></div><div id="qplate">${gainPlate(st.gain)}</div></div>
      <div class="sub" id="qcap" style="font-size:12px;text-align:center;margin-top:8px">Типовая фигура, цветом зоны</div></div>
    <div id="qpain"></div>${checkCard(st.by)}<div id="qplan"></div><div class="qslot" style="display:contents"></div>
    <details class="acc"><summary style="font-weight:600;font-size:15px"><span>Замеры · вне погрешности <span class="mono">${out}</span> из <span class="mono">${n}</span></span></summary><div style="display:flex;flex-direction:column;gap:12px;margin-top:10px">${out ? `<div><div class="eyebrow">Главное</div><div class="group" style="padding:0">${obsRows(st.by)}</div></div>` : ''}${VIEWS.filter(v => st.by[v.id]).map(v => `<div><div class="eyebrow">${v.name}</div>${metricRows(st.by[v.id])}</div>`).join('')}</div></details>
    <p class="mt-cal">Поправка на крен телефона учтена · погрешности замера в методике</p>`;
  const $h = s => host.querySelector(s);
  const opened = new Set();
  const plan = () => { $h('#qplan').innerHTML = planBlock(st.zones, opened, st.pains, st.by); painSum();
    host.querySelectorAll('[data-pg]').forEach(el => { const key = el.dataset.pg, [gid, gk] = key.split(':'), mine = z => z.id === gid && z.k === gk;
      el.ontoggle = () => el.open ? opened.add(key) : opened.delete(key);
      el.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { const k = b.dataset.pk; if (k === gk) return; st.zones.forEach(z => { if (mine(z)) z.k = k; }); opened.delete(key); opened.add(gid + ':' + k); changed(); });
      el.querySelectorAll('[data-pd]').forEach(b => b.onclick = () => { const d = +b.dataset.pd; st.zones.forEach(z => { if (mine(z)) z.d = d; }); changed(); });
      el.querySelector('[data-px]').onclick = () => { st.zones = st.zones.filter(z => !mine(z)); opened.delete(key); changed(); }; });
    $h('#qauto').onclick = () => { if (st.zones.length && !confirm('Заменить зоны подсказкой по замеру? Ваши правки зон пропадут.')) return; st.zones = zonesOf(summaryOf(st.by, st.h === 170 ? 0 : st.h)); changed(); toast('Зоны пересчитаны'); };
    $h('#qtpl').onclick = () => patternSheet(zs => { const rest = st.zones.filter(x => !zs.some(z => x.id === z.id && x.side === z.side)); st.zones = [...rest, ...zs]; changed(); toast('Шаблон добавлен в план'); });
    $h('#qadd').onclick = () => addZone(zs => { const rest = st.zones.filter(x => !zs.some(z => x.id === z.id && x.side === z.side)); if (new Set([...rest, ...zs].map(z => z.id)).size > 20) return toast('Не больше 20 мышц'); st.zones = [...rest, ...zs]; changed(); }); };
  const changed = () => { if (v3) v3.update(zSpots(st.zones)); plan(); onChange(st); };
  // жалобы: текст разбирается сам, зоны и сторону можно поправить; метки на 3D и поправка плана сразу
  const pkey = e => e.z + ':' + (e.s || ''); st.pman = st.pman || []; st.pdel = st.pdel || []; st.ptext = st.ptext || ''; st.pains = mergeComplaints(st.ptext, st.pman, st.pdel);
  $h('#qpain').innerHTML = `<div class="card" style="padding:12px 14px"><div class="row"><b style="flex:1">Жалобы клиента</b><span class="sub" style="font-size:12px">видите только вы</span></div>
    <textarea id="qptx" rows="2" maxlength="600" placeholder="Например: болит правое колено 6/10 после бега, ноет левый локоть" style="width:100%;margin-top:8px;border:0;background:var(--bg);border-radius:12px;padding:10px 12px;font:15px var(--font);resize:vertical;color:var(--text);box-sizing:border-box">${esc(st.ptext)}</textarea>
    <div id="qpl"></div><button class="pill" id="qpadd" style="height:34px;margin-top:8px">${ic('plus', 's')}Зона боли</button><div id="qpsum"></div></div>`;
  const pdraw = () => { const pb = 'height:32px;min-width:32px;padding:0 9px;font-size:13px';
    $h('#qpl').innerHTML = st.pains.map((e, i) => `<div class="row" style="gap:8px;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--line-2);margin-top:${i ? 0 : 8}px"><b style="flex:1;min-width:110px;font-size:14px">${esc(PZN[e.z])}${e.t ? ' <span class="sub" style="font-size:11px;font-weight:400">из текста</span>' : ''}</b>
      <span class="row" style="gap:4px;flex:none">${[['LEFT', 'Лев'], ['RIGHT', 'Прав'], ['BOTH', 'Обе']].map(([k, n]) => `<button class="pill" data-ps="${i}:${k}" style="${pb};${e.s === k ? 'border-color:var(--ink);font-weight:700' : 'opacity:.65'}">${n}</button>`).join('')}</span>
      <span class="row" style="gap:4px;flex:none"><button class="pill" data-pm="${i}:-1" style="${pb}" aria-label="Слабее">−</button><b class="mono" style="width:46px;text-align:center;font-size:14px;color:${(e.p ?? 5) >= 7 ? '#FF3B30' : 'var(--ink)'}">${e.p == null ? '?' : e.p}/10</b><button class="pill" data-pm="${i}:1" style="${pb}" aria-label="Сильнее">+</button></span>
      <button class="pill" data-pxx="${i}" style="${pb}" aria-label="Убрать">✕</button></div>`).join('');
    const edit = (i, f) => { const e = st.pains[i]; if (e.t) { st.pdel.push(pkey(e)); delete e.t; } else st.pman = st.pman.filter(x => x !== e); f(e); st.pman = st.pman.filter(x => pkey(x) !== pkey(e)); st.pman.push(e); pchg(); };
    host.querySelectorAll('[data-ps]').forEach(b => b.onclick = () => { const [i, k] = b.dataset.ps.split(':'); edit(+i, e => { e.s = e.s === k ? null : k; }); });
    host.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => { const [i, d] = b.dataset.pm.split(':'); edit(+i, e => { e.p = Math.max(0, Math.min(10, (e.p == null ? 5 : e.p) + +d)); }); });
    host.querySelectorAll('[data-pxx]').forEach(b => b.onclick = () => { const e = st.pains[+b.dataset.pxx]; if (e.t) st.pdel.push(pkey(e)); else st.pman = st.pman.filter(x => x !== e); pchg(); }); };
  function painSum() { const box = $h('#qpsum'); if (!box) return; if (!st.pains || !st.pains.length) { box.innerHTML = ''; return; }
    const pp = chainEx(st.zones, 8, st.pains, { ban: bansOf(st.by) }).pain || { cut: [], added: [], acute: [] }, lines = [];
    if (pp.acute.length) lines.push(`<div style="color:#FF3B30;font-weight:600">Сильная боль: ${esc(pp.acute.map(painLabel).join(', ').toLowerCase())}. Нагрузку на эти зоны в план не даем. Сначала очная оценка; при травме, онемении, слабости в руке или ноге, ночной боли или температуре направьте к врачу.</div>`);
    const cut = [...new Map(pp.cut.map(c => [exLabel(c.id).split(',')[0], c])).values()];
    if (cut.length) lines.push(`<div><b>Убрано из плана:</b> ${cut.map(c => esc(exLabel(c.id).split(',')[0]) + ' <span class="sub">(' + esc(PZN[c.e.z].toLowerCase()) + ')</span>').join(', ')}</div>`);
    for (const a of pp.added) lines.push(`<div><b>Добавлено:</b> ${esc(exLabel(a.id))}<br><span class="sub" style="font-size:12px">${esc(a.src)}</span></div>`);
    if (!lines.length) lines.push('<div class="sub">План не изменился: его упражнения эти зоны почти не нагружают.</div>');
    if (st.pains.some(e => e.p == null || (e.p >= MID && e.p < 7))) lines.push('<div class="sub" style="font-size:12px">Во время упражнений боль не выше 5 из 10 и к следующему утру не сильнее, чем до занятия (Silbernagel 2007).</div>');
    box.innerHTML = `<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;font-size:14px;line-height:1.4;border-top:1px solid var(--line-2);padding-top:10px">${lines.join('')}</div>`; }
  const pchg = () => { st.pains = mergeComplaints(st.ptext, st.pman, st.pdel); pdraw(); if (v3) v3.pains(painSpots(st.pains)); plan(); onChange(st); };
  { let tm = 0; $h('#qptx').oninput = e => { clearTimeout(tm); tm = setTimeout(() => { st.ptext = e.target.value.slice(0, 600); pchg(); }, 450); }; }
  $h('#qpadd').onclick = () => { const d = document.createElement('div'); d.className = 'sheet'; d.innerHTML = `<div class="sheet-body"><button class="sheet-x" aria-label="Закрыть">✕</button><h2 style="font-size:20px">Где болит</h2><div class="row" style="flex-wrap:wrap;gap:8px;margin-top:12px">${PZ.map(([k, n]) => `<button class="pill" data-pz="${k}">${n}</button>`).join('')}</div></div>`;
    document.body.appendChild(d); d.onclick = ev => { if (ev.target === d || ev.target.closest('.sheet-x')) d.remove(); };
    d.querySelectorAll('[data-pz]').forEach(b => b.onclick = () => { d.remove(); st.pman.push({ z: b.dataset.pz, s: null, p: null }); pchg(); }); };
  pdraw();
  plan();
  const photoView = () => (md => { const r = (photos[view] || {}).roll; if (mode === 'ph') $h('#qcap').textContent = (r ? `Кадр выровнен на ${Math.abs(r).toFixed(2).replace('.', ',')}°${(photos[view] || {}).rollSrc === 'image' ? ' по линиям фона' : ''} · ` : '') + 'касание фото: цифры'; })() || drawMeasure($h('#qph'), photos[view], view, st.by[view] || [], false, showNums).then(ok => { if (!ok && $h('#qph')) { const c = $h('#qph').getContext('2d'); c.clearRect(0, 0, 1e4, 1e4); } });
  const setMode = md => { mode = md; host.querySelectorAll('[data-md]').forEach(x => x.classList.toggle('on', x.dataset.md === md));
    $h('#q3d').style.display = md === '3d' ? '' : 'none'; $h('#qph').style.display = md === 'ph' ? 'block' : 'none'; $h('#qgr').style.display = md === '3d' ? '' : 'none';
    if ($h('#qmlbl')) $h('#qmlbl').style.display = md === '3d' ? '' : 'none';
    for (const id of ['#qpgrid', '#qpnum']) if ($h(id)) $h(id).style.display = md === 'ph' ? '' : 'none';
    $h('#qcap').textContent = md === '3d' ? 'Типовая фигура, цветом зоны' : 'Касание фото: убрать или показать цифры';
    if (md === 'ph') photoView(); else if (v3) v3.look(view === 'squat' ? 'front' : view); };
  host.querySelectorAll('[data-md]').forEach(b => b.onclick = () => setMode(b.dataset.md));
  const nums = () => { showNums = !showNums; localStorage.setItem('bp_q_nums', showNums ? '1' : '0'); $h('#qpnum').classList.toggle('on', showNums); $h('#qpnum').setAttribute('aria-pressed', showNums); photoView(); };
  if ($h('#qpnum')) { $h('#qpnum').onclick = nums; $h('#qph').onclick = nums; }
  if ($h('#qpgrid')) $h('#qpgrid').onclick = () => { showGrid = !showGrid; localStorage.setItem('bp_q_grid', showGrid ? '1' : '0'); $h('#qpgrid').classList.toggle('on', showGrid); $h('#qpgrid').setAttribute('aria-pressed', showGrid); photoView(); };
  host.querySelectorAll('[data-vw]').forEach(b => b.onclick = () => { view = b.dataset.vw; host.querySelectorAll('[data-vw]').forEach(x => x.classList.toggle('on', x === b)); if (mode === 'ph') photoView(); else if (v3) v3.look(view === 'squat' ? 'front' : view); });
  host.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { st.gain = +b.dataset.g; host.querySelectorAll('[data-g]').forEach(x => x.classList.toggle('on', x === b)); $h('#qplate').innerHTML = gainPlate(st.gain); if (v3) v3.pose(pose()); onChange(st); });
  // без WebGL2 3D-фигуры нет: остаются фото с замерами (если есть) или блок прячется
  body3D($h('#q3d'), zSpots(st.zones), key => { const z = st.zones.find(x => (x.key || x.id + ':' + x.side) === key); if (z) toast(`${zoneName(z)} ${sideRu(z.side)}: ${ZST[z.k]}`); }, { pose: pose(), pains: painSpots(st.pains) })
    .then(api => { v3 = api; }).catch(() => { if (hasPh) { setMode('ph'); const m = $h('#qmode'); if (m) m.remove(); } else { const f = $h('#qfcard'); if (f) f.remove(); } onNoFig(); });
}
function results() {
  const q = Q.metrics || quickMetrics(Q.views, heightCm()); Q.metrics = q; Q.obs = observations(q.by);
  if (!Q.zones) Q.zones = zonesOf(q); if (!Q.gain) Q.gain = 1; if (Q.gainPdf == null) Q.gainPdf = true;
  go(`<div class="scr fade" style="padding-bottom:150px"><div class="top-bar"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div class="t"><b>${esc(Q.client.nocard ? 'Замер' : Q.client.name)}</b></div></div>
   <div class="pad" style="display:flex;flex-direction:column;gap:16px;margin-top:8px"><div id="qpanel" style="display:flex;flex-direction:column;gap:16px"></div>
    <div><div class="eyebrow">Ваш вывод · ГИПОТЕЗА</div><textarea id="qcon" class="field" rows="3" maxlength="1200" placeholder="Необязательно. В отчете будет с пометкой «гипотеза специалиста»" style="height:auto;padding:12px 16px">${esc(Q.note || '')}</textarea></div>
    <div><div class="eyebrow">Рекомендации</div><textarea id="qrec" class="field" rows="2" maxlength="1200" placeholder="Необязательно: упражнения из карточек зон добавятся сами" style="height:auto;padding:12px 16px">${esc(Q.rec || '')}</textarea></div>
    <label class="row" id="qgl" style="gap:10px;font-size:14px"><input type="checkbox" id="qgpdf"${Q.gainPdf ? ' checked' : ''} style="width:20px;height:20px"> В отчете фигура с усилением перекосов, ×${String(Q.gain > 1 ? Q.gain : REPORT_GAIN).replace('.', ',')} (с пометкой «усилено»)</label>
   </div>
   <div class="dock"><button class="btn line" id="qshow">${ic('maximize', 's')}Показать клиенту</button><button class="btn" id="qsave" style="margin-top:8px">${ic('file-text', 's')}${Q.editId && Q.until !== 0 ? 'Сохранить правку' : 'Сохранить и отчет'}</button></div></div>`);
  const st = { by: q.by, zones: Q.zones, gain: Q.gain, h: heightCm() || 170, ...(Q.cmp || {}) };
  panel($('#qpanel'), st, { photos: Q.views, onChange: s => { Q.zones = s.zones; Q.gain = s.gain; Q.cmp = cmpOf(s); }, onNoFig: () => { const l = $('#qgl'); if (l) l.remove(); } });
  const keep = () => { Q.note = $('#qcon').value.trim(); Q.rec = $('#qrec').value.trim(); Q.gainPdf = !!($('#qgpdf') && $('#qgpdf').checked); };
  $('#qshow').onclick = () => { keep(); showClient(st, Q.client.nocard ? '' : Q.client.name); };
  $('#back').onclick = () => { keep(); editor(3); };
  $('#qsave').onclick = async () => { keep(); const id = await save(); if (id) report(id); };
}
/** Шаблоны из базы коррекции специалиста (data/patterns.json): паттерн → зажатые и слабые мышцы. Только в кабинете. */
let patterns = null;
async function patternSheet(onAdd) {
  try { patterns = patterns || C.patterns || (await (await fetch('data/patterns.json')).json()).patterns; } catch (e) { return toast('Шаблоны не загрузились, проверьте сеть'); }
  const d = document.createElement('div'); d.className = 'sheet'; let side = 'RIGHT';
  const nm = id => esc(((C.muscles[id] || {}).name || id).toLowerCase());
  d.innerHTML = `<div style="max-height:86dvh;overflow:auto"><h2 style="font-size:20px">Шаблон</h2><p class="sub" style="font-size:13px;margin-top:4px">Из вашей базы коррекции. Рабочая гипотеза: подтвердите мышечными тестами и ретестом. Клиент увидит только задачи.</p>
    <div class="group" style="margin-top:12px">${patterns.map((p, i) => `<button class="row-link" data-pt="${i}" style="text-align:left"><span style="flex:1"><b style="font-weight:600">${esc(p.name)}</b><br><small class="sub" style="font-size:12px">${p.tight.length ? `Расслабить: ${p.tight.map(nm).join(', ')}<br>` : ''}Укрепить: ${[...(p.hyper || []), ...p.weak].map(nm).join(', ')}<br>${p.auto ? `Сам по замеру: ${esc(p.auto.toLowerCase())}` : 'Только вручную: по фото не измеряется'}</small></span>${ic('chevron-right', 's chev')}</button>`).join('')}</div>
    <div id="ptside" style="display:none;margin-top:12px"><b style="font-size:15px">Где зажато (доминирующая сторона)?</b><div class="seg" style="margin-top:8px"><button data-sd="RIGHT" class="on">Справа</button><button data-sd="LEFT">Слева</button></div><button class="btn" id="ptok" style="margin-top:10px">Добавить</button></div>
    <button class="btn ghost" id="ptx" style="margin-top:8px;border:0">Отмена</button></div>`;
  document.body.appendChild(d); d.onclick = e => { if (e.target === d || e.target.id === 'ptx') d.remove(); };
  const both = ['RIGHT', 'LEFT'], opp = s => s === 'RIGHT' ? 'LEFT' : 'RIGHT';
  const apply = p => { const zs = []; const put = (id, k, sds) => { if (C.muscles[id]) for (const sd of sds) zs.push({ id, side: sd, k, key: id + ':' + sd, p: p.id }); };
    p.tight.forEach(id => put(id, 'SHORT', p.lateral ? [side] : both)); (p.hyper || []).forEach(id => put(id, 'HYPER', p.lateral ? [side] : both)); p.weak.forEach(id => put(id, 'WEAK', p.lateral ? [opp(side)] : both));
    track('pattern_add', { c: p.id }, false); d.remove(); onAdd(zs); };
  d.querySelectorAll('[data-sd]').forEach(b => b.onclick = () => { side = b.dataset.sd; d.querySelectorAll('[data-sd]').forEach(x => x.classList.toggle('on', x === b)); });
  d.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { const p = patterns[+b.dataset.pt]; if (!p.lateral) return apply(p);
    d.querySelector('#ptside').style.display = ''; d.querySelector('#ptok').onclick = () => apply(p); d.querySelector('#ptside').scrollIntoView({ block: 'nearest' }); });
}
function addZone(onAdd) {
  const ids = Object.keys(C.muscles).filter(id => C.muscles[id].name).sort((a, b) => C.muscles[a].name.localeCompare(C.muscles[b].name, 'ru'));
  const d = document.createElement('div'); d.className = 'sheet';
  d.innerHTML = `<div><h2 style="font-size:20px">Добавить зону</h2>
    <select id="zm" class="field" style="margin-top:12px">${ids.map(id => `<option value="${id}">${esc(C.muscles[id].name)}</option>`).join('')}</select>
    <div class="seg" id="zsd" style="margin-top:10px"><button data-s="BOTH" class="on">С двух сторон</button><button data-s="RIGHT">Справа</button><button data-s="LEFT">Слева</button></div>
    <div class="seg" id="zk" style="margin-top:10px">${Object.entries(ZST).map(([k, t], i) => `<button data-k="${k}" class="${i ? '' : 'on'}">${t}</button>`).join('')}</div>
    <button class="btn" id="zok" style="margin-top:14px">Добавить</button><button class="btn ghost" id="zx" style="margin-top:8px;border:0">Отмена</button></div>`;
  document.body.appendChild(d); let side = 'BOTH', k = 'WEAK';
  d.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { side = b.dataset.s; d.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x === b)); });
  d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { k = b.dataset.k; d.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b)); });
  d.querySelector('#zx').onclick = () => d.remove();
  d.querySelector('#zok').onclick = () => { const id = d.querySelector('#zm').value; d.remove(); onAdd((side === 'BOTH' ? ['RIGHT', 'LEFT'] : [side]).map(s => ({ id, side: s, k, key: id + ':' + s }))); };
}
/** «Показать клиенту»: полный экран, крутящаяся фигура с зонами в цветах задач, 2–3 коротких фразы и задачи. Без кнопок специалиста. */
function showClient(st, name) {
  const d = document.createElement('div'), obs = plainObs(st.by), groups = clientGroups(st.zones), exs = st.noEx ? [] : exRows(chainEx(st.zones, 8, st.pains || null, { ban: bansOf(st.by) }).ids).slice(0, 6), kno = kneeOutNote(st.by);
  d.style.cssText = 'position:fixed;inset:0;z-index:60;background:' + (matte() ? '#161617' : '#080C13') + ';color:#fff;overflow:auto;padding:calc(env(safe-area-inset-top) + 16px) 20px calc(env(safe-area-inset-bottom) + 24px)';
  d.innerHTML = `<button id="scx" aria-label="Закрыть" style="position:absolute;z-index:2;right:16px;top:calc(env(safe-area-inset-top) + 12px);width:48px;height:48px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:#fff;font-size:22px">✕</button>
    <div style="font-size:15px;opacity:.7;min-height:18px">${esc(name || '')}</div><div style="font-size:28px;font-weight:800;line-height:1.1;margin-top:4px;padding-right:56px">Ваше положение тела</div>
    <div id="sc3" style="height:min(54vh,460px);margin-top:14px"></div>
    <div class="seg" id="scv" style="margin-top:10px">${VIEWS3.map(([v, t], i) => `<button data-vw="${v}" class="${i ? '' : 'on'}">${t}</button>`).join('')}</div>
    ${st.gain > 1 ? `<div style="font-size:15px;font-weight:700;color:#FDE68A;margin-top:10px">Показано с увеличением ×${String(st.gain).replace('.', ',')}, не реальный масштаб</div>` : ''}
    ${groups.length ? `<div style="display:flex;gap:18px;margin-top:16px;font-size:16px;font-weight:600"><span><i style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${TCOL.SHORT};margin-right:8px;vertical-align:-1px"></i>Расслабить</span><span><i style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${TCOL.WEAK};margin-right:8px;vertical-align:-1px"></i>Укрепить</span></div>
      ${groups.map(g => `<div style="margin-top:14px"><div style="font-size:14px;font-weight:800;letter-spacing:.04em;color:${TCOL[g.k]}">${g.t.toUpperCase()}</div><div style="font-size:20px;font-weight:600;line-height:1.35;margin-top:2px">${esc(g.list.join(', '))}</div></div>`).join('')}`
      : obs.length ? `<div style="font-size:14px;opacity:.7;margin-top:18px">Что видно на фото</div>${obs.map(t => `<div style="font-size:20px;font-weight:700;line-height:1.3;margin-top:6px">${t}</div>`).join('')}` : ''}
    ${exs.length ? `<div style="font-size:14px;font-weight:800;letter-spacing:.04em;opacity:.7;margin-top:20px">УПРАЖНЕНИЯ</div>${exs.map((x, n) => `<div style="display:flex;gap:14px;align-items:center;font-size:18px;line-height:1.35;margin-top:10px">${exThumbBtn(x, 'width:104px;height:78px')}<span><b>${n + 1}. ${esc(x.title.split(' (')[0])}</b>${x.dose ? `<span style="opacity:.7;display:block;font-size:16px">${esc(x.dose)}</span>` : ''}</span></div>`).join('')}` : ''}
    ${st.noEx ? '<div style="font-size:16px;line-height:1.4;margin-top:18px;opacity:.85">Упражнения на сегодня с видео ждут под отчетом: закройте это окно.</div>' : ''}
    ${kno ? `<div style="font-size:16px;line-height:1.4;margin-top:14px;opacity:.85">${esc(kno)}</div>` : ''}
    <div style="font-size:13px;opacity:.55;margin-top:22px">Типовая фигура в вашей позе по фото. Не диагноз.</div>`;
  document.body.appendChild(d); let v3 = null; wireEx3d(d, id => C.exercises[id], { fail: toast }); d.querySelector('#scx').onclick = () => { if (v3) v3.dispose(); d.remove(); };
  asClient(() => body3D(d.querySelector('#sc3'), zSpots(st.zones), null, { pose: poseOf({ by: st.by, h: st.h || 170 }, st.gain), noMarks: true }))
    .then(api => { v3 = api; d.querySelectorAll('[data-vw]').forEach(b => b.onclick = () => { d.querySelectorAll('[data-vw]').forEach(x => x.classList.toggle('on', x === b)); api.look(b.dataset.vw); }); })
    .catch(() => { d.querySelector('#sc3').remove(); d.querySelector('#scv').remove(); });
  track('screen', { c: 'show_client' }, false);
}
/** Карточка клиента: тот же блок, что после быстрого теста. Правка зон сохраняется в оценку. */
export async function quickCard(host, aid, prevId) {
  await refreshQuick(await row('assessments', aid));
  const a = await row('assessments', aid), c = await row('clients', a.clientId), qz = a.quick || {};
  const st = { by: qz.by || {}, zones: (qz.zones || []).map(z => ({ ...z })), gain: 1, h: qz.h || 170, ...cmpLoad(a) }, es = await editState(a);
  // действия под рукой: отчет, показать клиенту, было → стало (до повторного теста кнопка видна, но неактивна)
  const tool = (id, icon, t, off) => `<button class="tool" id="${id}"${off ? ' disabled style="opacity:.45"' : ''}>${ic(icon)}<span>${t}</span></button>`;
  host.innerHTML = `<div class="pad" style="margin-top:12px;display:flex;flex-direction:column;gap:16px"><div class="row" style="gap:8px"><b style="flex:1;font-size:17px">Быстрый тест · ${_pro.fmtDate(a.date)}</b></div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${tool('qcrep', 'share', 'Отчет клиенту')}${tool('qcshow', 'maximize', 'Показать клиенту')}${tool('qccmp', 'arrow-right-left', 'Было → стало', !prevId)}</div>
    ${es.ok ? `<button class="btn line" id="qcedit">${ic('pencil', 's')}${es.remote ? 'Проверить точки клиента' : 'Поправить точки · до ' + new Date(es.until).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}</button>` : ''}
    ${editNote(a) ? `<p class="sub" style="font-size:12px;margin-top:-8px">${esc(editNote(a))}</p>` : ''}
    <div id="qcp" style="display:flex;flex-direction:column;gap:16px"></div>
    ${a.note ? `<div><div class="eyebrow">Ваш вывод · ГИПОТЕЗА</div><div class="card" style="font-size:15px;line-height:1.45;white-space:pre-line">${esc(a.note)}</div></div>` : ''}</div>`;
  panel(host.querySelector('#qcp'), st, { photos: ((await row('poses', aid)) || {}).photos || {}, onChange: async s => { cmpSave(a, cmpOf(s)); a.quick = { ...a.quick, zones: s.zones.map(({ id, side, k, key, c, p, d }) => ({ id, side, k, key, ...(c ? { c: 1 } : {}), ...(p ? { p } : {}), ...(d ? { d } : {}) })), confirmed: true, zEdit: !sameZones(s.zones, zonesOf(summaryOf(st.by, qz.hSet ? qz.h : 0))) }; await _pro.put('assessments', a); hwBlock(host.querySelector('#qhw'), aid); } });
  const hwh = document.createElement('div'); hwh.id = 'qhw'; hwh.style.cssText = 'display:flex;flex-direction:column;gap:8px'; host.querySelector('.qslot').appendChild(hwh);
  hwBlock(hwh, aid); const pgh = document.createElement('div'); pgh.id = 'qprog'; hwh.after(pgh); progBlock(pgh, aid); if (Date.now() - progAt > 30e3) { progAt = Date.now(); pullResults().then(() => progBlock(pgh, aid)).catch(() => {}); }
  host.querySelector('#qcrep').onclick = () => report(aid);
  if (host.querySelector('#qcedit')) host.querySelector('#qcedit').onclick = () => editSaved(aid);
  host.querySelector('#qcshow').onclick = () => showClient(st, c && !c.nocard ? c.name : '');
  if (prevId) host.querySelector('#qccmp').onclick = () => quickCompare(prevId, aid);
}
/** «Было → стало» двух быстрых тестов: фото с замерами (или фигуры) рядом и изменение каждого показателя с учетом погрешности. */
export async function quickCompare(prevId, curId) {
  const A = await row('assessments', prevId), B = await row('assessments', curId), qa = A.quick || {}, qb = B.quick || {};
  const pa = ((await row('poses', prevId)) || {}).photos || {}, pb = ((await row('poses', curId)) || {}).photos || {};
  const rows = []; for (const v of VIEWS) for (const m of (qb.by || {})[v.id] || []) { const p = ((qa.by || {})[v.id] || []).find(x => x.key === m.key); if (!p) continue;
    const d = Math.abs(m.v) - Math.abs(p.v), same = Math.abs(m.v - p.v) <= m.err; rows.push({ v, m, p, d, same }); }
  // сначала изменения больше погрешности, потом остальные
  rows.sort((x, y) => (x.same - y.same) || Math.abs(y.d) - Math.abs(x.d));
  const u = m => m.unit.trim() === '°' ? '°' : m.unit.includes('см') ? ' см' : '%';
  const tag = r => r.same ? '<span class="mt-tag n">без изменений</span>' : `<span class="mt-tag ${r.d < 0 ? 'g' : 'a'}">${r.d < 0 ? 'меньше' : 'больше'}</span>`;
  const hasPh = VIEWS.some(v => pa[v.id] && pb[v.id]); let mode = hasPh ? 'ph' : '3d', view = 'front';
  go(`<div class="scr fade" style="padding-bottom:40px"><div class="top-bar"><button class="round" id="back" aria-label="Назад">${ic('chevron-left')}</button><div class="t"><b>Было → стало</b></div></div>
   <div class="pad" style="display:flex;flex-direction:column;gap:16px;margin-top:8px">
    <div class="card" id="cmpf" style="padding:12px">${hasPh ? '<div class="seg" id="cmpm" style="width:auto;display:inline-flex"><button data-md="ph" class="on" style="padding:0 18px">Фото</button><button data-md="3d" style="padding:0 18px">3D</button></div>' : ''}
     <div class="row" style="justify-content:center;gap:8px;margin-top:10px;align-items:flex-start">${[A, B].map((x, i) => `<div style="flex:1;max-width:230px;text-align:center"><div class="row" style="justify-content:center;gap:6px;margin-bottom:6px"><b style="font-size:14px">${i ? 'После' : 'До'}</b><span class="sub mono" style="font-size:12px">${new Date(x.date).toLocaleDateString('ru')}</span></div><canvas id="cmp${i}" style="width:100%;aspect-ratio:4/5;border-radius:18px;background:#1C1C1E"></canvas></div>`).join('')}</div>
     <div class="seg" id="cmpv" style="margin-top:10px">${VIEWS.filter(v => !v.opt || (pa[v.id] && pb[v.id])).map((v, i) => `<button data-vw="${v.id}" class="${i ? '' : 'on'}" style="padding:0 6px">${v.short || v.name}</button>`).join('')}</div></div>
    <div><div class="eyebrow">Изменения</div><div class="group" style="padding:0">${rows.map(r => `<div class="row" style="gap:10px;align-items:center;padding:12px 14px"><span style="flex:1;font-size:14px;line-height:1.35">${r.m.name}<br><span class="sub" style="font-size:12px">${r.v.name}</span></span><span style="text-align:right;line-height:1.5"><span class="mt-val" style="font-size:14px">${num(r.p.v)}${u(r.m)} → ${num(r.m.v)}${u(r.m)}</span><br>${tag(r)}</span></div>`).join('') || '<div class="row sub" style="padding:12px 14px">Нет общих замеров</div>'}</div></div>
    <button class="btn" id="cmprep">${ic('share', 's')}Отчет клиенту: до и после</button>
    <p class="mt-cal">«Без изменений»: разница в пределах погрешности замера · «меньше»: отклонение от вертикали уменьшилось</p>
    ${[['До', A], ['После', B]].filter(([, x]) => editNote(x)).map(([t, x]) => `<p class="mt-cal">${t}: ${esc(editNote(x).toLowerCase())}</p>`).join('')}</div></div>`);
  $('#back').onclick = () => clientCard(B.clientId);
  $('#cmprep').onclick = async () => { const b = $('#cmprep'); b.disabled = true; try { await reportCompare(prevId, curId); } finally { b.disabled = false; } };
  const draw = async () => { for (const [i, x, ph] of [[0, qa, pa], [1, qb, pb]]) { const cv = $('#cmp' + i); if (!cv) return;
    if (mode === 'ph') { await drawMeasure(cv, ph[view], view, (x.by || {})[view] || [], true); continue; }
    const im = await posedFigure(zSpots(x.zones || []), poseOf({ by: x.by || {}, h: x.h || 170 }, 1), view === 'squat' ? 'front' : view, 400, 880); if (!im) { if (!hasPh) { const f = $('#cmpf'); if (f) f.remove(); } return; }
    cv.width = 400; cv.height = 500; const g = cv.getContext('2d'), fw = 500 * 400 / 880; g.clearRect(0, 0, 400, 500); g.strokeStyle = '#0EA5E9'; g.lineWidth = 2; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(200, 0); g.lineTo(200, 500); g.stroke(); g.setLineDash([]); g.drawImage(im, 200 - fw / 2, 0, fw, 500); } };
  draw();
  document.querySelectorAll('#cmpv [data-vw]').forEach(b => b.onclick = () => { view = b.dataset.vw; document.querySelectorAll('#cmpv [data-vw]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  document.querySelectorAll('#cmpm [data-md]').forEach(b => b.onclick = () => { mode = b.dataset.md; document.querySelectorAll('#cmpm [data-md]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  track('screen', { c: 'quick_compare' }, false);
}
// жалобы в оценке: текст, ручные правки, итоговый список (по нему план) и боль по зонам для старых экранов
const cmpOf = s => ({ ptext: s.ptext || '', pman: (s.pman || []).map(({ z, s: sd, p }) => ({ z, s: sd, p })), pdel: [...new Set(s.pdel || [])], pains: (s.pains || []).map(({ z, s: sd, p, t }) => ({ z, s: sd, p, ...(t ? { t: 1 } : {}) })) });
const cmpSave = (a, c) => { if (!c) return; Object.assign(a, { complaint: { text: c.ptext, man: c.pman, del: c.pdel }, complaints: c.pains, ...painCompat(c.pains) }); };
const cmpLoad = a => a.complaint ? { ptext: a.complaint.text || '', pman: (a.complaint.man || []).map(e => ({ ...e })), pdel: [...(a.complaint.del || [])] } : {};
async function save() {
  if (Q.editId) return saveEdit();
  const c = Q.client, old = await row('clients', c.id);
  if (!old) await _pro.put('clients', { ...c }); else if ((Q.consent && !Q.consent.reused) || c.height !== old.height || c.weight !== old.weight) await _pro.put('clients', { ...old, ...(Q.consent && !Q.consent.reused ? { consent: Q.consent } : {}), height: c.height || old.height || '', weight: c.weight || old.weight || '' });
  const id = _pro.uid(), q = Q.metrics, prev = (await _pro.all('assessments')).filter(a => a.clientId === c.id).sort((a, b) => b.date - a.date)[0];
  const a = { id, clientId: c.id, date: Q.date, template: 'quick', templateName: 'Быстрый тест', quick: { by: q.by, obs: Q.obs, zones: Q.zones.map(({ id, side, k, key, c, p, d }) => ({ id, side, k, key, ...(c ? { c: 1 } : {}), ...(p ? { p } : {}), ...(d ? { d } : {}) })), confirmed: true, algo: ALGO, zEdit: !sameZones(Q.zones, zonesOf(q)), gain: Q.gain > 1 ? Q.gain : REPORT_GAIN, gainOff: !Q.gainPdf, h: heightCm() || 170, hSet: !!heightCm(), kg: +c.weight || null, views: VIEWS.filter(v => Q.views[v.id]).map(v => v.id), edited: VIEWS.filter(v => Q.views[v.id] && Q.views[v.id].edited).map(v => v.id) },
    snapshot: q.snapshot, side: q.side, consent: Q.consent, note: Q.note, plan: { ex: [], text: Q.rec }, protocol: [], moves: {}, quality: {}, limits: {}, setup: {}, pain: {}, hyp: {}, check: {}, draft: false, prevId: prev ? prev.id : null, savedAt: Date.now() };
  cmpSave(a, Q.cmp);
  await _pro.put('assessments', a);
  await _pro.put('poses', { assessmentId: id, photos: Object.fromEntries(VIEWS.filter(v => Q.views[v.id]).map(v => { const x = Q.views[v.id]; return [v.id, { photo: x.photo, w: x.w, h: x.h, pts: x.pts, auto: x.auto || null, roll: x.roll, rollSrc: x.rollSrc || null }]; })) });
  track('assess_done', { n: a.quick.views.length, c: 'quick' }, false); noteTest();
  if (prev) track('retest_done', { n: Math.round((Q.date - prev.date) / 864e5) }, false);
  if (prev && Q.date - prev.date <= 14 * 864e5) track('retest_14d', null, false);
  return id;
}

// ---------- правка точек сохраненного теста ----------
// Защита клиента от подгонки: правка только 2 часа после сохранения и только пока нет более позднего теста этого клиента;
// фото не переснять, автоточки хранятся, каждая правка записывается и видна в отчете и в «Было → стало».
const EDIT_WIN = 2 * 3600e3;
const hm = t => new Date(t).toLocaleString('ru', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
export async function editState(a) {
  const t0 = a.savedAt || a.date, now = Date.now();
  if ((await _pro.all('assessments')).some(b => b.clientId === a.clientId && b.id !== a.id && b.date > a.date)) return { ok: false, why: 'Точки закрыты: у клиента есть более поздний тест' };
  // клиент снял себя по ссылке: точки поставила модель, специалист проверяет их без срока; 2 часа на правку начинаются после проверки
  if (a.remote && a.draft) return { ok: true, until: 0, remote: true };
  // часы телефона переведены назад: правку тоже закрываем
  if (now < t0 - 6e4 || now > t0 + EDIT_WIN) return { ok: false, why: 'Точки закрыты: правка возможна 2 часа после сохранения' };
  return { ok: true, until: t0 + EDIT_WIN };
}
async function editSaved(aid) {
  const a = await row('assessments', aid), c = await row('clients', a.clientId), ps = await row('poses', aid), es = await editState(a);
  if (!es.ok) return toast(es.why); if (!ps || !ps.photos) return toast('Фото этого теста нет на телефоне');
  const qz = a.quick || {};
  // тест по ссылке до проверки специалистом: зоны пересчитываются по поправленным точкам
  Q = { client: c, date: a.date, editId: aid, until: es.until, consent: a.consent, zones: a.remote && a.draft ? null : (qz.zones || []).map(z => ({ ...z })), gain: qz.gain || 1, gainPdf: !qz.gainOff, note: a.note || '', rec: (a.plan && a.plan.text) || '', cmp: cmpLoad(a),
    views: Object.fromEntries(Object.entries(ps.photos).map(([k, x]) => [k, { ...x, pts: x.pts && x.pts.map(p => ({ ...p })), ok: true, edited: false }])) };
  editor(0);
}
async function saveEdit() {
  const a = await row('assessments', Q.editId), ps = await row('poses', Q.editId), es = await editState(a), cid = Q.client.id;
  if (!es.ok) { toast(es.why + '. Правка не сохранена'); Q = null; clientCard(cid); return null; }
  const q = Q.metrics, views = VIEWS.filter(v => Q.views[v.id] && Q.views[v.id].edited).map(v => v.id);
  a.quick = { ...a.quick, by: q.by, obs: Q.obs, zones: Q.zones.map(({ id, side, k, key, c, p, d }) => ({ id, side, k, key, ...(c ? { c: 1 } : {}), ...(p ? { p } : {}), ...(d ? { d } : {}) })), gain: Q.gain > 1 ? Q.gain : REPORT_GAIN, gainOff: !Q.gainPdf,
    edited: [...new Set([...(a.quick.edited || []), ...views])], edits: views.length ? [...(a.quick.edits || []), { at: Date.now(), views }] : a.quick.edits || [] };
  Object.assign(a, { snapshot: q.snapshot, side: q.side, note: Q.note, plan: { ...(a.plan || {}), text: Q.rec } }); cmpSave(a, Q.cmp);
  for (const v of views) ps.photos[v].pts = Q.views[v].pts;
  if (a.remote && a.draft) { a.draft = false; a.savedAt = Date.now(); a.quick.confirmed = true; a.quick.zEdit = !sameZones(Q.zones, zonesOf(q)); track('remote_quick_checked', { n: views.length }, false); }
  await _pro.put('assessments', a); await _pro.put('poses', ps);
  if (views.length) track('points_edit', { n: views.length }, false);
  Q = null; return a.id;
}
const editNote = a => { const e = ((a.quick || {}).edits || []).at(-1); return e ? `Точки поправлены после сохранения: ${hm(e.at)}` : ''; };

// ---------- 6. отчет: PDF и картинка ----------
export async function quickResult(aid) { const a = await row('assessments', aid); if (a && a.remote && a.draft) return editSaved(aid); return report(aid); }
async function report(aid) {
  const a = await row('assessments', aid), c = await row('clients', a.clientId), ph = (await row('poses', aid)) || {};
  const cv = await renderReport(a, c, ph.photos || {});
  shareSheet(cv, `bodypassport-${(c.nocard ? 'zamer' : c.name).replace(/[^\p{L}\p{N}]+/gu, '-')}-${new Date(a.date).toISOString().slice(0, 10)}`, c, 'quick', undefined, aid);
}
/** Отчет «До и после» двух быстрых тестов: фото рядом, что изменилось больше погрешности, над чем работаем дальше. */
async function reportCompare(prevId, curId) {
  const A = await row('assessments', prevId), B = await row('assessments', curId), c = await row('clients', B.clientId);
  const pa = ((await row('poses', prevId)) || {}).photos || {}, pb = ((await row('poses', curId)) || {}).photos || {};
  const cv = await renderCompare(A, B, c, pa, pb);
  shareSheet(cv, `bodypassport-do-posle-${(c.nocard ? 'zamer' : c.name).replace(/[^\p{L}\p{N}]+/gu, '-')}-${new Date(B.date).toISOString().slice(0, 10)}`, c, 'compare', 'Отчет: до и после');
}
function shareSheet(cv, base, c, kind, title = 'Отчет клиенту', aid = null) {
  const d = document.createElement('div'); d.className = 'sheet';
  d.innerHTML = `<div><h2 style="font-size:20px">${title}</h2><p class="sub" style="font-size:13px;margin-top:4px">Так его увидит клиент.</p>
    <div style="margin-top:12px;max-height:50dvh;overflow:auto;border-radius:16px;border:1px solid var(--line)"><img src="${cv.toDataURL('image/jpeg', .8)}" alt="Отчет" style="width:100%;display:block"></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px"><button class="btn" id="qpdf">${ic('file-text', 's')}PDF</button><button class="btn line" id="qpng">${ic('image', 's')}Картинка</button></div>
    ${aid && !c.nocard && !c.demo ? `<button class="btn" id="qhwl" style="margin-top:8px">${ic('mail', 's')}${c.hw ? 'Обновить отчет и домашку у клиента' : 'Ссылкой: отчет и домашка'}</button>` : ''}
    <button class="btn ghost" id="qcard" style="margin-top:8px;border:0">${kind === 'compare' ? 'Закрыть' : c.nocard ? 'В кабинет' : 'К карточке клиента'}</button></div>`;
  document.body.appendChild(d);
  const close = () => { d.remove(); if (kind !== 'compare') c.nocard ? proHome() : clientCard(c.id); };
  d.onclick = e => { if (e.target === d) close(); }; d.querySelector('#qcard').onclick = close;
  const send = async (blob, name, type, fmt) => { const file = new File([blob], name, { type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Замер осанки' }); } catch (e) {} } else { const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = name; l.click(); }
    track('report_shared', { c: kind + '_' + fmt }, false);
    if (!localStorage.getItem('bp_first_report')) { localStorage.setItem('bp_first_report', String(Date.now())); track('first_report', null, false); const g = await import('./grow.js'); setTimeout(() => g.installSheet(_pro.backup), 1200); } };
  d.querySelector('#qpdf').onclick = async () => { const b = d.querySelector('#qpdf'); b.disabled = true; b.textContent = 'Собираю PDF…';
    try { const { canvasToPdf } = await import('./pdf.js'); await send(await canvasToPdf(cv, 'BodyPassport'), base + '.pdf', 'application/pdf', 'pdf'); } catch (e) { toast('Не удалось собрать PDF: ' + e.message); }
    b.disabled = false; b.innerHTML = `${ic('file-text', 's')}PDF`; };
  d.querySelector('#qpng').onclick = async () => send(await new Promise(r => cv.toBlob(r, 'image/png')), base + '.png', 'image/png', 'png');
  if (d.querySelector('#qhwl')) d.querySelector('#qhwl').onclick = async () => { const b = d.querySelector('#qhwl'); b.disabled = true; b.textContent = 'Отправляю…'; await sendHw(aid); close(); };
}

const loadImg = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
function wrap(g, text, x, y, maxW, lh) { const words = String(text).split(' '); let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t; }
  if (line) { g.fillText(line, x, y); y += lh; } return y; }
/** Отчет 1080 px шириной: шапка, 4 фото с линиями, ЗАМЕР, что видно, ГИПОТЕЗА специалиста, рекомендации, юридическая строка. */
/** Фото в отчете: обрезка по телу, отвес, линии и точки как у специалиста. */
function tile(g, im, p, view, x0, y, cw, ch, LN) { const pts = p.pts;
    let bx = 0, by = 0, bw = p.w, bh = p.h; if (pts) { const ys = EDIT_POINTS[view].map(i => pts[i].y), xs = EDIT_POINTS[view].map(i => pts[i].x); const top = Math.min(...ys), bot = Math.max(...ys), hh = (bot - top) * 1.35, cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      bh = Math.min(p.h, hh); bw = Math.min(p.w, bh / 2); by = Math.max(0, Math.min(p.h - bh, top - (bot - top) * .2)); bx = Math.max(0, Math.min(p.w - bw, cx - bw / 2)); }
    g.save(); g.beginPath(); g.roundRect(x0, y, cw, ch, 18); g.clip(); g.fillStyle = '#111'; g.fillRect(x0, y, cw, ch);
    const sc = Math.min(cw / bw, ch / bh), dw = bw * sc, dh = bh * sc, ox = x0 + (cw - dw) / 2, oy = y + (ch - dh) / 2; g.drawImage(im, bx, by, bw, bh, ox, oy, dw, dh);
    if (pts) { const X = i => ox + (pts[i].x - bx) * sc, Y = i => oy + (pts[i].y - by) * sc;
      const ax = view === 'right' ? pts[P.R_ANKLE].x : view === 'left' ? pts[P.L_ANKLE].x : (pts[P.L_ANKLE].x + pts[P.R_ANKLE].x) / 2;
      g.strokeStyle = '#FBBF24'; g.lineWidth = 2; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(ox + (ax - bx) * sc, y); g.lineTo(ox + (ax - bx) * sc, y + ch); g.stroke(); g.setLineDash([]);
      g.strokeStyle = LN; g.lineWidth = 3; for (const [m, n] of LINES[view]) { g.beginPath(); g.moveTo(X(m), Y(m)); g.lineTo(X(n), Y(n)); g.stroke(); }
      for (const i of EDIT_POINTS[view]) { g.beginPath(); g.arc(X(i), Y(i), 5, 0, 7); g.fillStyle = '#fff'; g.fill(); } }
  g.restore(); }
export async function renderReport(a, c, photos) {
  // Matte: Inter, числа JetBrains Mono, голубой акцент; v3: прежние Manrope и бирюза
  const M = matte(), W = 1080, PAD = 64, F = M ? 'Inter, system-ui, sans-serif' : 'Manrope, system-ui, sans-serif', MN = "'JetBrains Mono', ui-monospace, monospace", INK = M ? '#1D1D1F' : '#0B1B3B', SUB = M ? '#6E6E73' : '#566079', VIO = M ? '#0284C7' : '#0E7C86', LN = M ? '#0EA5E9' : '#11A3AE', BAND = M ? '#161617' : '#0B1B3B';
  try { await Promise.all([document.fonts.load(`600 24px ${MN}`), document.fonts.load(`700 24px ${F}`)]); } catch (e) {}
  const author = (await _pro.meta('profile')) || _pro.author(), contact = (await _pro.meta('contact')) || '';
  const imgs = {}; for (const v of VIEWS) if (photos[v.id]) imgs[v.id] = await loadImg(photos[v.id].photo);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = 7000 + Math.max(0, hwEx(a).length - 6) * 142; const g = cv.getContext('2d'), breaks = [];
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, cv.height); g.textBaseline = 'alphabetic';
  let y = 90; g.fillStyle = SUB; g.font = `700 22px ${F}`; g.fillText('ЗАМЕР ОСАНКИ ПО ФОТО', PAD, y);
  y += 58; g.fillStyle = INK; g.font = `800 48px ${F}`; g.fillText(c.nocard ? 'Замер' : c.name, PAD, y);
  y += 44; g.fillStyle = SUB; g.font = `500 26px ${F}`; g.fillText(_pro.fmtDate(a.date) + ' · ' + author, PAD, y); y += 40;
  // фото: обрезка по телу, линии и точки как у специалиста
  const shown = VIEWS.filter(v => imgs[v.id]), cw = (W - PAD * 2 - 24 * (shown.length - 1)) / Math.max(1, shown.length), ch = cw * 2;
  shown.forEach((v, k) => { const x0 = PAD + k * (cw + 24); tile(g, imgs[v.id], photos[v.id], v.id, x0, y, cw, ch, LN);
    g.fillStyle = SUB; g.font = `600 22px ${F}`; g.textAlign = 'center'; g.fillText(v.name, x0 + cw / 2, y + ch + 32); g.textAlign = 'left'; });
  y += ch + 70;
  const head = (t, tag, col) => { breaks.push(y - 40); g.fillStyle = INK; g.font = `800 32px ${F}`; g.fillText(t, PAD, y); if (tag) { const tw = g.measureText(t).width; g.font = `700 16px ${F}`; const w2 = g.measureText(tag).width + 18;
    g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.roundRect(PAD + tw + 16, y - 24, w2, 30, 8); g.stroke(); g.fillStyle = col; g.fillText(tag, PAD + tw + 25, y - 3); } y += 22; };
  // фигура в позе клиента с подтвержденными зонами в цветах задач (клиентская палитра).
  // Перекосы по умолчанию усилены ×2, чтобы клиент их увидел; специалист может выключить. Числа в отчете всегда реальные
  // особый случай программы (modes): задачи и упражнения отчета те же, что в программе клиента
  const pt = await loadPairs().catch(() => null), md = modeOf(c.progCfg, pt);
  const qz = a.quick || {}, zones = md ? md.zones : qz.zones || [], gain = qz.gainOff ? 1 : qz.gain > 1 ? qz.gain : REPORT_GAIN;
  const figs = []; for (const view of ['front', 'right']) { const im = await asClient(() => posedFigure(zSpots(zones), poseOf({ by: qz.by, h: qz.h || 170 }, gain), view, 400, 880)); if (im) figs.push(im); }
  if (figs.length) { y += 30; head('Положение тела', '', INK); y += 16; const fw = 300, fh = 660, gap = 60, x0 = (W - fw * figs.length - gap * (figs.length - 1)) / 2;
    figs.forEach((im, n) => { const x = x0 + n * (fw + gap); g.strokeStyle = '#F59E0B'; g.lineWidth = 2; g.setLineDash([8, 7]); g.beginPath(); g.moveTo(x + fw / 2, y); g.lineTo(x + fw / 2, y + fh); g.stroke(); g.setLineDash([]); g.drawImage(im, x, y, fw, fh);
      g.fillStyle = SUB; g.font = `600 20px ${F}`; g.textAlign = 'center'; g.fillText(n ? 'Справа' : 'Спереди', x + fw / 2, y + fh + 28); g.textAlign = 'left';
      if (gain > 1) { const t = `Усилено ×${String(gain).replace('.', ',')}`; g.font = `700 19px ${F}`; const tw = g.measureText(t).width + 24; g.fillStyle = '#FEF3C7'; g.beginPath(); g.roundRect(x + fw - tw, y, tw, 34, 10); g.fill(); g.fillStyle = '#B45309'; g.fillText(t, x + fw - tw + 12, y + 23); } });
    y += fh + 56; g.fillStyle = SUB; g.font = `400 20px ${F}`; y = wrap(g, 'Красным: расслабить. Синим: укрепить. Типовая фигура в позе по фото, пунктир: вертикаль.', PAD, y, W - PAD * 2, 28);
    if (gain > 1) { g.fillStyle = '#B45309'; g.font = `700 22px ${F}`; y = wrap(g, `Перекосы на фигуре усилены в ${String(gain).replace('.', ',')} раза, чтобы их было хорошо видно. Это не реальный масштаб: реальные значения в цифрах ниже.`, PAD, y + 4, W - PAD * 2, 30); }
    y += 40; }
  // коротко: что расслабить (красный), что укрепить (синий) и упражнения; замеры ниже
  if (zones.length || a.note) { head('Что делаем', 'ГИПОТЕЗА СПЕЦИАЛИСТА', VIO); y += 10;
    for (const gr of clientGroups(zones)) { y += 44; const col = gr.k === 'SHORT' ? '#DC2626' : '#1D4ED8'; g.fillStyle = col; g.beginPath(); g.arc(PAD + 10, y - 9, 10, 0, Math.PI * 2); g.fill();
      g.font = `800 27px ${F}`; const t = gr.t + ': '; g.fillText(t, PAD + 32, y); const tw = g.measureText(t).width; g.fillStyle = INK; g.font = `500 27px ${F}`;
      y = wrap(g, gr.list.join(', '), PAD + 32 + tw, y, W - PAD * 2 - 32 - tw, 36) - 36; }
    if (a.note) { y += 14; g.fillStyle = INK; g.font = `400 25px ${F}`; for (const para of a.note.split('\n')) y = wrap(g, para, PAD, y + 30, W - PAD * 2, 34); }
    y += 40; }
  const exs = md ? zoneIds(md.zone).filter(id => !((c.progCfg || {}).n || []).includes(id)).map(id => pt.cards[id]) : exRows(hwEx(a));
  if (exs.length || (a.plan && a.plan.text)) { y += 20; head('Упражнения', '', INK); y += 10; g.fillStyle = INK; g.font = `400 25px ${F}`;
    // картинка движения рядом с названием: та же 3D-фигура, что в занятии
    const pics = await Promise.all(exs.map(e => { const m = md ? { poster: posterSrc(Object.keys(pt.own).find(id => pt.own[id] === e), e) } : exMove(e.id); return m ? loadImg(m.poster).then(img => ({ img, mirror: m.mirror })).catch(() => null) : null; }));
    exs.forEach((e, n) => { breaks.push(y + 6); const p = pics[n] && pics[n].img ? pics[n] : null, x = PAD + (p ? 184 : 0); if (p) drawEx(g, p.img, p.mirror, PAD, y + 14, 160, 120); g.fillStyle = INK; g.font = `700 26px ${F}`; const y2 = wrap(g, `${n + 1}. ${md ? e.title.split(' (')[0] : rowName(e, hwEx(a))}`, x, y + (p ? 62 : 44), W - PAD - x, 34);
      g.fillStyle = SUB; g.font = `500 24px ${F}`; if (e.dose) wrap(g, e.dose, x, y2, W - PAD - x, 32); g.fillStyle = INK; g.font = `400 25px ${F}`; y += p ? 142 : 96; }); y += 10;
    if (md && md.note) { g.fillStyle = INK; g.font = `700 24px ${F}`; y = wrap(g, md.note, PAD, y + 38, W - PAD * 2, 33); g.font = `400 25px ${F}`; }
    if (!md && kneeOutNote(qz.by)) { g.fillStyle = SUB; g.font = `400 23px ${F}`; y = wrap(g, kneeOutNote(qz.by), PAD, y + 34, W - PAD * 2, 32); g.fillStyle = INK; g.font = `400 25px ${F}`; }
    if (a.plan && a.plan.text) for (const para of a.plan.text.split('\n')) y = wrap(g, para, PAD, y + 30, W - PAD * 2, 34);
    y += 60; }
  // план на 4 недели по трем «П»: сколько раз в неделю, как растет нагрузка, когда повторный тест (js/homeplan.js)
  if (exs.length) { y += 10; head('План на 4 недели', `${PER_WEEK} РАЗА В НЕДЕЛЮ`, VIO); y += 6;
    const st = planState({ start: a.date, next: +a.nextDate || 0, now: a.date }), dd = t => new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'long' });
    PHASES.forEach((p, i) => { y += 48; g.fillStyle = VIO; g.font = `700 22px ${M ? MN : F}`; g.fillText(`${i + 1} нед.`, PAD, y);
      g.fillStyle = INK; g.font = `800 26px ${F}`; g.fillText(p.t, PAD + 110, y); const tw = g.measureText(p.t).width; g.fillStyle = SUB; g.font = `500 24px ${F}`; g.fillText(' · ' + p.goal, PAD + 110 + tw, y);
      g.fillStyle = INK; g.font = `400 23px ${F}`; y = wrap(g, p.dose, PAD + 110, y + 34, W - PAD * 2 - 110, 31) - 31; });
    y += 52; g.fillStyle = VIO; g.font = `800 26px ${F}`; g.fillText(`Повторный тест: ${dd(st.retest)}`, PAD, y);
    g.fillStyle = INK; g.font = `400 23px ${F}`; for (const r of RULES) y = wrap(g, '• ' + r, PAD, y + 42, W - PAD * 2, 31) - 31;
    y += 31;
    y += 60; }
  // измерено: только значения вне погрешности, остальные одной строкой (специалист видит все в приложении)
  head('Измерено', 'ЗАМЕР', INK); let inTol = 0;
  for (const v of VIEWS) { const m = (qz.by || {})[v.id]; if (!m) continue; const outs = m.filter(isOut); inTol += m.filter(r => r.dir === 'в пределах погрешности').length; if (!outs.length) continue;
    y += 44; g.fillStyle = SUB; g.font = `700 19px ${F}`; g.fillText(v.name.toUpperCase(), PAD, y);
    for (const r of outs) { y += 38; g.fillStyle = INK; g.font = `500 25px ${F}`; g.fillText(`${r.name}: ${r.dir}`, PAD, y); g.font = `600 24px ${M ? MN : F}`; g.textAlign = 'right'; g.fillText(`${num(r.v)}${r.unit.trim() === '°' ? '°' : r.unit}`, W - PAD, y); g.textAlign = 'left'; } }
  if (inTol) { y += 40; g.fillStyle = SUB; g.font = `400 21px ${F}`; g.fillText(`Еще ${inTol} ${inTol % 10 === 1 && inTol % 100 !== 11 ? 'значение' : [2, 3, 4].includes(inTol % 10) && ![12, 13, 14].includes(inTol % 100) ? 'значения' : 'значений'} в пределах погрешности`, PAD, y); }
  y += 50; breaks.push(y - 20); g.fillStyle = SUB; g.font = `400 21px ${F}`;
  y = wrap(g, 'Замер по фото. Показаны значения больше погрешности замера. Положение на фото зависит от стойки в момент съемки.' + (editNote(a) ? ' ' + editNote(a) + '.' : ''), PAD, y, W - PAD * 2, 30);
  g.fillStyle = INK; g.font = `700 22px ${F}`; y = wrap(g, LEGAL, PAD, y + 10, W - PAD * 2, 30);
  y += 30; g.fillStyle = BAND; g.fillRect(0, y, W, 120); g.fillStyle = '#fff'; g.font = `700 26px ${F}`; g.fillText(author, PAD, y + 52);
  g.font = `400 21px ${F}`; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(contact ? 'Запись: ' + contact : 'Сделано в BodyPassport', PAD, y + 86);
  if (contact) { g.textAlign = 'right'; g.fillText('Сделано в BodyPassport', W - PAD, y + 86); g.textAlign = 'left'; }
  y += 120;
  const out = document.createElement('canvas'); out.width = W; out.height = y; out.getContext('2d').drawImage(cv, 0, 0); out.breaks = breaks; return out;
}
/** Отчет клиенту «До и после»: фото двух тестов рядом, изменения больше погрешности, над чем работаем дальше.
 *  Клиенту без состояний мышц и диагнозов: только замер, его изменение и задачи тренировки. */
export async function renderCompare(A, B, c, pa, pb) {
  const M = matte(), W = 1080, PAD = 64, F = M ? 'Inter, system-ui, sans-serif' : 'Manrope, system-ui, sans-serif', MN = "'JetBrains Mono', ui-monospace, monospace", INK = M ? '#1D1D1F' : '#0B1B3B', SUB = M ? '#6E6E73' : '#566079', LN = M ? '#0EA5E9' : '#11A3AE', BAND = M ? '#161617' : '#0B1B3B', GOOD = '#15803D', MORE = '#B45309';
  try { await Promise.all([document.fonts.load(`600 24px ${MN}`), document.fonts.load(`700 24px ${F}`)]); } catch (e) {}
  const author = (await _pro.meta('profile')) || _pro.author(), contact = (await _pro.meta('contact')) || '';
  const qa = A.quick || {}, qb = B.quick || {}, cv = document.createElement('canvas'); cv.width = W; cv.height = 5200; const g = cv.getContext('2d'), breaks = [];
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, cv.height); g.textBaseline = 'alphabetic';
  const dd = t => new Date(t).toLocaleDateString('ru'), weeks = Math.max(1, Math.round((B.date - A.date) / 6048e5)), u = m => m.unit.trim() === '°' ? '°' : m.unit.includes('см') ? ' см' : '%';
  let y = 90; g.fillStyle = SUB; g.font = `700 22px ${F}`; g.fillText('ЗАМЕР ОСАНКИ · ДО И ПОСЛЕ', PAD, y);
  y += 58; g.fillStyle = INK; g.font = `800 48px ${F}`; g.fillText(c.nocard ? 'Замер' : c.name, PAD, y);
  y += 44; g.fillStyle = SUB; g.font = `500 26px ${F}`; g.fillText(`${dd(A.date)} → ${dd(B.date)} · ${B.date - A.date < 6048e5 ? 'через несколько дней' : `через ${weeks} ${weeks % 10 === 1 && weeks % 100 !== 11 ? 'неделю' : [2, 3, 4].includes(weeks % 10) && ![12, 13, 14].includes(weeks % 100) ? 'недели' : 'недель'}`} · ${author}`, PAD, y);
  // изменения: те же показатели двух тестов, разница больше погрешности замера
  const rows = []; for (const v of VIEWS) for (const m of (qb.by || {})[v.id] || []) { const p = ((qa.by || {})[v.id] || []).find(x => x.key === m.key); if (!p) continue;
    rows.push({ v, m, p, d: Math.abs(m.v) - Math.abs(p.v), same: Math.abs(m.v - p.v) <= m.err }); }
  const ch = rows.filter(r => !r.same).sort((x, z) => Math.abs(z.d) / z.m.err - Math.abs(x.d) / x.m.err), less = ch.filter(r => r.d < 0).length;
  // итог крупно
  y += 40; g.fillStyle = M ? '#F5F5F7' : '#F1F5F9'; g.beginPath(); g.roundRect(PAD, y, W - PAD * 2, 150, 28); g.fill();
  g.fillStyle = less ? GOOD : INK; g.font = `700 64px ${MN}`; const big = `${less}`; g.fillText(big, PAD + 36, y + 92); const bw = g.measureText(big).width;
  g.fillStyle = INK; g.font = `700 28px ${F}`; g.fillText(less ? `${less % 10 === 1 && less % 100 !== 11 ? 'показатель стал' : [2, 3, 4].includes(less % 10) && ![12, 13, 14].includes(less % 100) ? 'показателя стали' : 'показателей стали'} ближе к вертикали` : 'Заметных изменений пока нет', PAD + 36 + bw + 20, y + 70);
  g.fillStyle = SUB; g.font = `400 22px ${F}`; g.fillText(`Из ${rows.length} измеренных: изменились больше погрешности ${ch.length}${ch.length - less ? `, из них отклонение больше ${ch.length - less}` : ''}`, PAD + 36 + bw + 20, y + 106);
  y += 150 + 60;
  // фото: по ракурсу пара «до | после», два ракурса в ряд
  const pairs = VIEWS.filter(v => pa[v.id] && pb[v.id]); const imgs = {};
  for (const v of pairs) imgs[v.id] = [await loadImg(pa[v.id].photo), await loadImg(pb[v.id].photo)];
  const tw = (W - PAD * 2 - 24 * 3) / 4, th = tw * 2;
  for (let r = 0; r < pairs.length; r += 2) { breaks.push(y - 30);
    pairs.slice(r, r + 2).forEach((v, k) => { const x0 = PAD + k * (tw * 2 + 48);
      g.fillStyle = INK; g.font = `700 24px ${F}`; g.fillText(v.name, x0, y);
      [[pa, 0, 'До', A], [pb, 1, 'После', B]].forEach(([ph, n, t, x]) => { const xx = x0 + n * (tw + 24); if (imgs[v.id][n]) tile(g, imgs[v.id][n], ph[v.id], v.id, xx, y + 18, tw, th, LN);
        g.fillStyle = SUB; g.font = `600 20px ${F}`; g.textAlign = 'center'; g.fillText(`${t} · ${dd(x.date)}`, xx + tw / 2, y + 18 + th + 30); g.textAlign = 'left'; }); });
    y += 18 + th + 80; }
  const head = t => { breaks.push(y - 40); g.fillStyle = INK; g.font = `800 32px ${F}`; g.fillText(t, PAD, y); y += 22; };
  if (ch.length) { y += 20; head('Что изменилось'); for (const r of ch) { y += 50; g.fillStyle = INK; g.font = `500 25px ${F}`; g.fillText(r.m.name, PAD, y); g.fillStyle = SUB; g.font = `400 20px ${F}`; g.fillText(r.v.name, PAD, y + 28);
      g.font = `600 25px ${MN}`; g.fillStyle = INK; g.textAlign = 'right'; g.fillText(`${num(r.p.v)}${u(r.m)} → ${num(r.m.v)}${u(r.m)}`, W - PAD, y);
      g.font = `600 20px ${F}`; g.fillStyle = r.d < 0 ? GOOD : MORE; g.fillText(r.d < 0 ? 'ближе к вертикали' : 'отклонение больше', W - PAD, y + 28); g.textAlign = 'left'; y += 28; }
    y += 30; }
  const same = rows.length - ch.length; if (same) { y += 20; g.fillStyle = SUB; g.font = `400 22px ${F}`; y = wrap(g, `Без изменений (в пределах погрешности): ${same} ${same % 10 === 1 && same % 100 !== 11 ? 'показатель' : [2, 3, 4].includes(same % 10) && ![12, 13, 14].includes(same % 100) ? 'показателя' : 'показателей'}.`, PAD, y, W - PAD * 2, 30); }
  const groups = taskGroups(qb.zones || []);
  if (groups.length) { y += 50; head('Над чем работаем дальше'); g.fillStyle = SUB; g.font = `400 20px ${F}`; g.fillText('Гипотеза специалиста', PAD, y + 4); y += 6;
    for (const gr of groups) { y += 40; g.fillStyle = { WEAK: '#1D4ED8', HYPER: '#1D4ED8', SHORT: '#B91C1C' }[gr.k] || INK; g.font = `700 26px ${F}`; const t = gr.t + ': '; g.fillText(t, PAD, y); const w2 = g.measureText(t).width; g.fillStyle = INK; g.font = `500 26px ${F}`;
      y = wrap(g, gr.list.join(', '), PAD + w2, y, W - PAD * 2 - w2, 36) - 36; } }
  y += 60; breaks.push(y - 20); g.fillStyle = SUB; g.font = `400 21px ${F}`;
  const notes = [editNote(A) && 'До: ' + editNote(A).toLowerCase(), editNote(B) && 'После: ' + editNote(B).toLowerCase()].filter(Boolean).join('. ');
  y = wrap(g, 'Сравниваются одни и те же показатели двух замеров по фото. «Ближе к вертикали»: отклонение уменьшилось больше погрешности замера. Положение на фото зависит от стойки в момент съемки.' + (notes ? ' ' + notes + '.' : ''), PAD, y, W - PAD * 2, 30);
  g.fillStyle = INK; g.font = `700 22px ${F}`; y = wrap(g, LEGAL, PAD, y + 10, W - PAD * 2, 30);
  y += 30; g.fillStyle = BAND; g.fillRect(0, y, W, 120); g.fillStyle = '#fff'; g.font = `700 26px ${F}`; g.fillText(author, PAD, y + 52);
  g.font = `400 21px ${F}`; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(contact ? 'Запись: ' + contact : 'Сделано в BodyPassport', PAD, y + 86);
  if (contact) { g.textAlign = 'right'; g.fillText('Сделано в BodyPassport', W - PAD, y + 86); g.textAlign = 'left'; }
  y += 120;
  const out = document.createElement('canvas'); out.width = W; out.height = y; out.getContext('2d').drawImage(cv, 0, 0); out.breaks = breaks; return out;
}
