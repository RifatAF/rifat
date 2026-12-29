// Занятие по экранам: одно упражнение на экран. Сначала голос объясняет, и время НЕ идет; потом 15 секунд занять положение;
// потом части упражнения (подход, отдых, смена стороны: segments в js/pairs.js) идут сами и экран переходит к следующему упражнению. «Далее» на экране или слово «дальше» вслух (где браузер умеет распознавать речь).
// Состояние дня общее со списком карточек (js/pairs.js): отметки «Сделано» и ответы после занятия видны и там.
import { loadPairs, segments, PREP, voiceIntro, VOICE, doseText, videoSrc, posterSrc, feedbackTip, dayState, saveDayState } from './pairs.js';
import { voice, device } from './core.js';
import { track } from './track.js';
import { LANG, T } from './i18n.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KIND = { massage: 'Самомассаж', stretch: 'Растяжка', strength: 'Укрепление', breath: 'Дыхание' };
const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null, SRX = SR && navigator.standalone !== true && !(device && device.iosWeb); // в иконке на iPhone и внутри чужих приложений распознавание речи не работает
// слова голосового управления: дальше, назад, пауза, продолжить
const CMD = { ru: [/дальше|далее/, /назад/, /пауз|стоп|подожди/, /продолж|поехали/], en: [/\bnext\b/, /\bback\b/, /\bpause\b|\bstop\b|\bwait\b/, /\bcontinue\b|\bresume\b/], ja: [/次へ|つぎへ/, /戻る|もどる/, /一時停止|ストップ|待って/, /再開|続ける/] };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, '0')}`;
const CSS = `.bp-pp{position:fixed;inset:0;z-index:80;background:var(--bg,#F7F7F9);color:var(--text,#111);display:flex;flex-direction:column;overflow:hidden}
.bp-pp-top{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top) + 10px) 14px 8px}
.bp-pp-ic{flex:none;min-width:44px;height:44px;border-radius:22px;border:0;background:var(--surface-2,#ECEDF1);color:inherit;font:600 15px/1 var(--font,system-ui);cursor:pointer;padding:0 12px}
.bp-pp-ic[aria-pressed="true"]{background:var(--bp-act,#1D4ED8);color:#fff}
.bp-pp-seg{flex:1;display:flex;gap:4px}.bp-pp-seg i{flex:1;height:6px;border-radius:3px;background:var(--surface-2,#E5E7EB)}.bp-pp-seg i.on{background:var(--bp-act,#1D4ED8)}.bp-pp-seg i.ok{background:#16A34A}
.bp-pp-body{flex:1;overflow:auto;padding:0 18px 16px;-webkit-overflow-scrolling:touch}
.bp-pp-media{position:relative;width:100%;aspect-ratio:4/3;max-height:min(36vh,calc(100dvh - 520px));min-height:120px;border-radius:20px;overflow:hidden;background:var(--surface-2,#ECEDF1);margin-top:4px}
.bp-pp-media video,.bp-pp-media img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#4273c0}
.bp-pp-3d{position:absolute;right:10px;bottom:10px;min-height:44px;padding:0 16px;border-radius:22px;border:0;background:rgba(0,0,0,.65);color:#fff;font:600 15px/1 var(--font,system-ui);cursor:pointer}
.bp-pp-media .nc{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:18px;font-size:15px;line-height:1.4;color:var(--sub,#6B7280)}
.bp-pp-kind{font:700 13px/1 var(--font,system-ui);letter-spacing:.04em;text-transform:uppercase;color:var(--sub,#6B7280);margin-top:12px}
.bp-pp-3d.back{right:auto;left:10px}
.bp-pp-t{font-size:24px;line-height:1.15;font-weight:800;margin-top:6px}
.bp-pp-dose{margin:4px 0 0;font-weight:600;font-size:17px;line-height:1.3;color:var(--sub,#4B5563)}
.bp-pp-steps{margin:10px 0 0;padding-left:24px;font-size:18px;line-height:1.4}.bp-pp-steps li{margin-top:6px;transition:color .2s}.bp-pp-steps li.now{font-weight:700}
.bp-pp-stop{font-size:15px;line-height:1.4;margin-top:10px;padding:8px 12px;border-radius:12px;background:#FEF2F2;color:#991B1B}
.bp-pp-cue{min-height:22px;font-size:15px;line-height:1.4;color:var(--sub,#6B7280);margin-top:12px}
.bp-pp-dock{padding:10px 16px calc(env(safe-area-inset-bottom) + 12px);background:var(--surface,#fff);box-shadow:0 -1px 0 rgba(16,24,40,.08)}
.bp-pp-time{display:flex;align-items:baseline;justify-content:space-between;font-variant-numeric:tabular-nums}.bp-pp-time{gap:12px;min-height:38px;align-items:center}.bp-pp-time span{font-size:17px;font-weight:600;line-height:1.2}.bp-pp-time b{font-size:32px;line-height:1}.bp-pp-dock[data-k=rest] .bp-pp-bar i,.bp-pp-dock[data-k=change] .bp-pp-bar i{background:#F59E0B}.bp-pp-dock[data-k=prep] .bp-pp-bar i{background:#94A3B8}
.bp-pp-ask{position:absolute;inset:0;background:rgba(11,27,59,.45);display:flex;align-items:flex-end}.bp-pp-ask>div{width:100%;display:flex;flex-direction:column;gap:8px;padding:22px 18px calc(env(safe-area-inset-bottom) + 16px);border-radius:24px 24px 0 0;background:var(--surface,#fff)}.bp-pp-ask b{font-size:22px}.bp-pp-ask p{font-size:16px;line-height:1.45;margin:0 0 8px}.bp-pp-ask .bp-pp-b{flex:none;min-height:54px}
.bp-pp-bar{height:8px;border-radius:4px;background:var(--surface-2,#E5E7EB);overflow:hidden;margin:6px 0 10px}.bp-pp-bar i{display:block;height:100%;width:0;background:var(--bp-act,#1D4ED8)}
.bp-pp-row{display:flex;gap:10px}.bp-pp-b{flex:1;min-height:50px;border-radius:16px;border:0;font:700 17px/1.2 var(--font,system-ui);cursor:pointer;background:var(--surface-2,#ECEDF1);color:inherit}
.bp-pp-b[data-skip],.bp-pp-b[data-pause],.bp-pp-b[data-more]{white-space:nowrap;font-size:16px;font-weight:600;padding:0 8px;flex:1 1 auto}.bp-pp-b.main{flex:2 1 40%;background:var(--bp-act,#1D4ED8);color:#fff}
.bp-pp-b:focus-visible,.bp-pp-ic:focus-visible{outline:3px solid var(--bp-act,#1D4ED8);outline-offset:2px}
.bp-pp-opts{display:flex;gap:8px;margin-top:8px}.bp-pp-opts .bp-pp-b{min-height:50px;font-size:16px}.bp-pp-opts .bp-pp-b[aria-pressed="true"]{background:var(--bp-act,#1D4ED8);color:#fff}
.bp-pp-mic{font-size:13px;line-height:1.35;color:var(--sub,#6B7280);margin-top:8px}.bp-pp-mic:empty{display:none}
@media (prefers-reduced-motion:reduce){.bp-pp-steps li{transition:none}}`;
const style = () => { if (document.getElementById('bp-pp-css')) return; const el = document.createElement('style'); el.id = 'bp-pp-css'; el.textContent = CSS; document.head.appendChild(el); };

/** Открыть занятие по экранам для пары n (0 — главная, 1 — вторая) из блока тренировки sess (js/pairs.js pairsSection). */
export async function playPairs(sess, n = 0) {
  style(); const t = await loadPairs(); let plan; try { plan = JSON.parse(sess.dataset.plan || '[]'); } catch (e) { plan = []; }
  const pair = plan[n]; if (!pair || !pair.ids.length) return;
  const items = pair.ids.map(id => ({ id, card: t.cards[id], side: pair.side })).filter(x => x.card), M = items.length;
  const box = document.createElement('div'); box.className = 'bp-pp'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Занятие с голосом');
  document.body.appendChild(box); document.documentElement.style.overflow = 'hidden';
  track('pairs_play', { n: M, c: n ? 'second' : 'main' }, false);
  voice.unlock();
  let i = 0, segs = [], g = -1, left = 0, total = 0, waiting = false, paused = false, tick = null, tok = 0, tenSaid = false, made = 0, lock = null, rec = null, listen = false, lastCmd = 0, finished = false;
  try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { lock = l; }).catch(() => {}); } catch (e) {}
  const st = () => dayState();
  // закрыл занятие на середине и вернулся: продолжаем с первого несделанного упражнения
  { const d = st().done, k = items.findIndex(x => !d.includes(x.id)); if (k > 0) i = k; }
  const mark = id => { made++; const s = st(); if (!s.done.includes(id)) { s.done.push(id); saveDayState(s); sess.dispatchEvent(new CustomEvent('bp-pairs-done', { bubbles: true, detail: { id, on: true } })); } };
  const cue = txt => { const c = box.querySelector('[data-cue]'); if (c) c.textContent = txt; };
  const speakSeq = async (lines, onLine) => { const my = ++tok; for (const [k, ln] of lines.entries()) { if (my !== tok) return false; if (onLine) onLine(k); cue(ln); await voice.speak(ln); if (my !== tok) return false;
      await new Promise(r => setTimeout(r, 450)); } return my === tok; };
  const hush = () => { tok++; voice.say(''); };

  const top = () => `<div class="bp-pp-top"><button class="bp-pp-ic" data-x aria-label="Закончить занятие">✕</button>
    <div class="bp-pp-seg" aria-hidden="true">${items.map((x, k) => `<i class="${finished || k < i ? 'ok' : k === i ? 'on' : ''}"></i>`).join('')}</div>
    <button class="bp-pp-ic" data-mute aria-pressed="${!voice.muted}" aria-label="Голос">${voice.muted ? 'Голос выкл' : 'Голос'}</button>
    ${SRX ? `<button class="bp-pp-ic" data-mic aria-pressed="${listen}" aria-label="Управление голосом: скажите «дальше»">🎤</button>` : ''}</div>`;

  // g = -1: слушаем объяснение и занимаем положение; дальше номер части упражнения
  function screen(lead = []) {
    const { id, card, side } = items[i]; segs = segments(card, side); g = -1; total = left = PREP; waiting = true; tenSaid = false; paused = false;
    box.innerHTML = `${top()}<div class="bp-pp-body">
      <div class="bp-pp-media">${card.noClip ? `<div class="nc">Видео этого упражнения скоро будет.<br>Слушайте подсказки и смотрите шаги ниже.</div>`
        : `<video src="${esc(videoSrc(id, card))}" poster="${esc(posterSrc(id, card))}" muted loop playsinline autoplay aria-hidden="true"></video>`}${i ? '<button class="bp-pp-3d back" data-prev aria-label="Вернуться к прошлому упражнению">‹ Назад</button>' : ''}<button class="bp-pp-3d" data-3d>В 3D</button></div>
      <div class="bp-pp-kind">Упражнение ${i + 1} из ${M} · ${KIND[card.type] || ''}</div>
      <h2 class="bp-pp-t">${esc(card.title)}</h2>
      <p class="bp-pp-dose">${esc(doseText(card, side))}</p>
      <ol class="bp-pp-steps">${(card.steps || []).slice(0, 3).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <div class="bp-pp-stop"><b>Стоп, если:</b> ${esc(String(card.stop || '').replace(/\.$/, '').toLowerCase())}.</div>
      <div class="bp-pp-cue" data-cue aria-live="polite"></div></div>
      <div class="bp-pp-dock"><div class="bp-pp-time"><span data-seg></span><b data-left></b></div>
        <div class="bp-pp-bar"><i data-bar></i></div>
        <div class="bp-pp-row"><button class="bp-pp-b" data-skip>Пропустить</button><button class="bp-pp-b" data-pause>Пауза</button>
          <button class="bp-pp-b main" data-next></button></div>
        <div class="bp-pp-mic" data-micnote>${listen ? 'Слушаю: скажите «дальше», «назад» или «пауза».' : ''}</div></div>`;
    wire(); labels();
    const v = box.querySelector('video'); if (v) v.play().catch(() => {});
    explain([...lead, ...voiceIntro(card, i + 1, M, side)], lead.length);
    clearInterval(tick); tick = setInterval(step, 1000); paint();
  }
  // объяснение вслух; пока оно звучит, время стоит. Голос выключен: даем время прочитать шаги
  function explain(lines, n = 0) { waiting = true; const lis = [...box.querySelectorAll('.bp-pp-steps li')], off = voice.muted;
    if (off) { waiting = false; total = left = PREP * 2; cue('Прочитайте шаги и займите положение.'); return; }
    speakSeq(lines, k => { const s = k - 3 - n; lis.forEach((li, j) => li.classList.toggle('now', j === s)); }).then(ok => { if (!ok) return; lis.forEach(li => li.classList.remove('now')); waiting = false; labels(); paint(); }); }
  function labels() { const sg = segs[g], q = s => box.querySelector(s), last = i + 1 === M && g === segs.length - 1;
    if (q('[data-seg]')) q('[data-seg]').textContent = g < 0 ? (waiting ? 'Послушайте и посмотрите' : 'Займите положение') : sg.label;
    if (q('[data-next]')) q('[data-next]').textContent = g < 0 ? 'Начать' : last ? 'Закончить' : sg.k === 'set' ? 'Подход сделан' : sg.k === 'rest' ? 'Продолжить' : sg.k === 'change' ? 'Готово' : 'Дальше';
    if (q('[data-skip]')) q('[data-skip]').textContent = g < 0 ? 'Пропустить' : 'Сначала';
    const d = q('.bp-pp-dock'); if (d) d.dataset.k = g < 0 ? 'prep' : sg.k; }
  function paint() { const l = box.querySelector('[data-left]'), b = box.querySelector('[data-bar]'); if (l) l.textContent = g < 0 && waiting ? '' : mmss(left); if (b) b.style.width = g < 0 && waiting ? '0' : `${Math.round((1 - left / total) * 100)}%`; }
  function part(k) { g = k; waiting = false; tenSaid = false; const sg = segs[g]; total = left = sg.sec; box.querySelectorAll('.bp-pp-steps li').forEach(li => li.classList.remove('now')); if (paused) resume(); hush(); cue(sg.say); voice.say(sg.say); labels(); paint(); }
  function resume() { paused = false; const b = box.querySelector('[data-pause]'), v = box.querySelector('video'); if (b) b.textContent = 'Пауза'; if (v) v.play().catch(() => {}); }
  function step() {
    if (paused || finished || waiting) return; left--; paint();
    if (g >= 0 && segs[g].k !== 'rest' && !tenSaid && total >= 30 && left === 10) { tenSaid = true; hush(); cue(VOICE.ten); voice.say(VOICE.ten); }
    if (left <= 0) forward(true);
  }
  /** Кнопка справа, слово «дальше» или конец времени: следующая часть, а после последней следующее упражнение. */
  function forward(auto = false) { if (finished) return; if (g + 1 < segs.length) return part(g + 1); mark(items[i].id); next(auto); }
  function next(auto = false, skip = false) {
    track('pairs_next', { c: skip ? 'skip' : auto ? 'time' : 'tap', n: i + 1 }, false);
    // по кнопке или слову экран меняется сразу; по времени голос сначала говорит, что переходим к следующему
    if (i + 1 < M) { i++; hush(); screen(auto ? [VOICE.next] : []); return; }
    if (!made && !st().done.some(x => items.some(y => y.id === x))) return close(); // все пропущено: занятия не было
    done();
  }
  function prev() { if (!i) return; hush(); i--; screen(); }
  function pause(on = !paused) { const was = waiting && g < 0; paused = on; const b = box.querySelector('[data-pause]'); if (b) b.textContent = paused ? 'Продолжить' : 'Пауза';
    const v = box.querySelector('video'); if (v) paused ? v.pause() : v.play().catch(() => {});
    hush(); const ph = paused ? VOICE.pause : VOICE.go; cue(ph); voice.say(ph); if (!on && was) { waiting = false; total = left = PREP; labels(); paint(); } }
  function done() {
    finished = true; clearInterval(tick); hush(); voice.say(VOICE.end); track('pairs_play_done', { n: M }, false);
    const s = st(), more = n === 0 && plan[1];
    box.innerHTML = `${top()}<div class="bp-pp-body"><div style="font-size:44px;margin-top:18px" aria-hidden="true">✓</div>
      <h2 class="bp-pp-t">Занятие сделано</h2><p class="sub" style="font-size:16px;line-height:1.45;margin-top:8px">Два коротких вопроса, чтобы подобрать нагрузку на следующий раз.</p>
      <div style="font-size:17px;font-weight:600;margin-top:18px">Как было по нагрузке?</div><div class="bp-pp-opts" data-q="load">${['Легко', 'В самый раз', 'Тяжело'].map(x => `<button class="bp-pp-b" aria-pressed="${s.load === x}" data-a="${x}">${x}</button>`).join('')}</div>
      <div style="font-size:17px;font-weight:600;margin-top:16px">Был дискомфорт или боль?</div><div class="bp-pp-opts" data-q="pain">${['Нет', 'Немного', 'Сильный'].map(x => `<button class="bp-pp-b" aria-pressed="${s.pain === x}" data-a="${x}">${x}</button>`).join('')}</div>
      <div data-which hidden style="margin-top:16px"><div style="font-size:17px;font-weight:600">После какого упражнения? Уберём его из программы</div>${items.map(x => `<button class="bp-pp-b" data-w="${esc(x.id)}" aria-pressed="false" style="width:100%;margin-top:8px;text-align:left;padding:0 16px">${esc(x.card.title)}</button>`).join('')}<button class="bp-pp-b" data-w="*" aria-pressed="false" style="width:100%;margin-top:8px;text-align:left;padding:0 16px">Не знаю, убрать все эти</button></div>
      <p style="font-size:16px;line-height:1.45;margin-top:14px" data-tip role="status">${esc(feedbackTip(s.load, s.pain))}</p></div>
      <div class="bp-pp-dock"><div class="bp-pp-row">${more ? `<button class="bp-pp-b" data-more>Ещё занятие</button>` : ''}<button class="bp-pp-b main" data-x>Готово</button></div></div>`;
    wire();
    box.querySelectorAll('[data-q] [data-a]').forEach(b => b.onclick = () => { const q = b.closest('[data-q]').dataset.q, s2 = st(); s2[q] = b.dataset.a; saveDayState(s2);
      b.parentElement.querySelectorAll('[data-a]').forEach(x => x.setAttribute('aria-pressed', x === b)); box.querySelector('[data-tip]').textContent = feedbackTip(s2.load, s2.pain); const wh = box.querySelector('[data-which]'), more2 = box.querySelector('[data-more]'), bad = s2.pain === 'Сильный'; if (wh) wh.hidden = !sess._skip || !bad; if (more2) more2.hidden = bad; if (sess._skip && !bad) sess._skip([], items.map(x => x.id)); if (bad && wh && !wh.hidden) wh.scrollIntoView({ block: 'nearest' });
      if (s2.load && s2.pain) sess.dispatchEvent(new CustomEvent('bp-pairs-feedback', { bubbles: true, detail: { load: s2.load, pain: s2.pain, done: s2.done.length } })); });
    box.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { box.querySelectorAll('[data-w]').forEach(x => { const on = x === b; x.setAttribute('aria-pressed', on); x.style.background = on ? 'var(--bp-act,#1D4ED8)' : ''; x.style.color = on ? '#fff' : ''; }); const all = items.map(x => x.id); sess._skip(b.dataset.w === '*' ? all : [b.dataset.w], all); });
    if (box.querySelector('[data-more]')) box.querySelector('[data-more]').onclick = () => { const cb = sess._closed; sess._closed = null; close(); sess._closed = cb; playPairs(sess, 1); };
  }
  /** ✕ посреди занятия: случайное касание не теряет место, а ушел человек сам, сделанное остается. */
  function leave() { const bye = () => { track('pairs_play_close', { n: i + 1, c: finished ? 'done' : 'early' }, false); close(); };
    if (finished) return bye(); if (box.querySelector('.bp-pp-ask')) return; const was = paused; if (!was) pause(true);
    const n = items.filter(x => st().done.includes(x.id)).length, a = document.createElement('div'); a.className = 'bp-pp-ask';
    a.innerHTML = `<div role="alertdialog" aria-modal="true" aria-label="Закончить занятие?"><b>Закончить занятие?</b><p>${n ? `Сделано ${n} из ${M}. Вернётесь сегодня, продолжим с этого места.` : 'Начать заново можно в любой момент.'}</p><button class="bp-pp-b main" data-stay>Продолжить занятие</button><button class="bp-pp-b" data-bye>Закончить</button></div>`;
    box.appendChild(a); a.querySelector('[data-stay]').onclick = () => { a.remove(); if (!was) pause(false); }; a.querySelector('[data-bye]').onclick = bye; a.querySelector('[data-stay]').focus(); }
  function close() {
    const finishedAll = finished; finished = true; clearInterval(tick); hush(); micOff(); try { lock && lock.release(); } catch (e) {} voice.release();
    box.querySelectorAll('video').forEach(v => v.pause()); box.remove(); document.documentElement.style.overflow = ''; if (sess._sync) sess._sync(); if (sess._closed) sess._closed(finishedAll);
    document.removeEventListener('keydown', keys);
  }
  // голосовое управление: распознавание речи браузера (Chrome на Android, Safari с включенной Siri), язык русский
  function micOn() {
    if (!SR || listen) return; try { rec = new SR(); } catch (e) { return; } rec.lang = { ru: 'ru-RU', en: 'en-US', ja: 'ja-JP' }[LANG]; rec.continuous = true; rec.interimResults = true; listen = true;
    // «дальше» и «далее» помощник сам никогда не говорит (тест в tests/pairs.test.mjs), поэтому их слушаем и во время подсказок;
    // «назад», «пауза», «продолжить» встречаются в его фразах: их принимаем, только когда он молчит, чтобы он не отвечал сам себе
    rec.onresult = e => { if (Date.now() - lastCmd < 1500) return; const r = e.results[e.results.length - 1], txt = String(r[0].transcript || '').toLowerCase();
      const [nx, bk, ps, gn] = CMD[LANG], cmd = nx.test(txt) ? 'next' : voice.busy() ? '' : bk.test(txt) ? 'prev' : ps.test(txt) ? 'pause' : gn.test(txt) ? 'go' : '';
      if (!cmd) return; lastCmd = Date.now(); track('pairs_voice_cmd', { c: cmd }, false);
      if (finished) return; if (cmd === 'next') forward(); else if (cmd === 'prev') prev(); else if (cmd === 'pause') pause(true); else if (cmd === 'go' && paused) pause(false); };
    rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { listen = false; note('Нет доступа к микрофону. Переключайте кнопкой «Далее».'); syncMic(); } };
    rec.onend = () => { if (listen) setTimeout(() => { try { listen && rec.start(); } catch (e) {} }, 300); };
    try { rec.start(); } catch (e) { listen = false; } syncMic(); note(listen ? 'Слушаю: скажите «дальше», «назад» или «пауза».' : ''); track('pairs_mic', { c: listen ? 'on' : 'fail' }, false);
  }
  function micOff() { listen = false; try { rec && rec.stop(); } catch (e) {} rec = null; syncMic(); note(''); }
  function syncMic() { const b = box.querySelector('[data-mic]'); if (b) b.setAttribute('aria-pressed', listen); }
  function note(t) { const n2 = box.querySelector('[data-micnote]'); if (n2) n2.textContent = t; }
  function keys(e) { if (e.key === 'Escape') leave(); else if (e.key === 'ArrowRight' && !finished) forward(); else if (e.key === 'ArrowLeft' && !finished) prev(); }
  function wire() {
    box.querySelectorAll('[data-x]').forEach(b => b.onclick = leave);
    const m = box.querySelector('[data-mute]'); if (m) m.onclick = () => { voice.muted = !voice.muted; localStorage.setItem('bp_mute', voice.muted ? '1' : '0'); if (voice.muted) { hush(); if (waiting) { waiting = false; total = left = PREP * 2; labels(); paint(); } }
      m.setAttribute('aria-pressed', !voice.muted); m.textContent = voice.muted ? 'Голос выкл' : 'Голос'; };
    const mic = box.querySelector('[data-mic]'); if (mic) mic.onclick = () => listen ? micOff() : micOn();
    const nx = box.querySelector('[data-next]'); if (nx) nx.onclick = () => forward(false);
    const pv = box.querySelector('[data-prev]'); if (pv) pv.onclick = prev;
    const sk = box.querySelector('[data-skip]'); if (sk) sk.onclick = () => { if (g < 0) next(false, true); else { hush(); screen(); } };
    const d3 = box.querySelector('[data-3d]'); if (d3) d3.onclick = () => { const was = paused; if (!was) pause(true); track('move3d', { c: items[i].id }, false);
      const back = () => { if (!was && !finished && box.isConnected) pause(false); };
      import('./move3d.js').then(m => m.openMove3d(items[i].id, items[i].card, back)).catch(() => { back(); note('3D не открылось: проверьте интернет.'); }); };
    const pa = box.querySelector('[data-pause]'); if (pa) pa.onclick = () => pause();
  }
  document.addEventListener('keydown', keys);
  screen([VOICE.safe]);
}
