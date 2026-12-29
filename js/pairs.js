// Пары упражнений «расслабить антагониста → укрепить слабое» (23.12.2026, Рифат).
// Анализ по фото нашел слабую зону (например, нижние трапеции и ромбовидные) → сначала отпускаем антагонист
// (60 с теннисным мячом и растяжка: грудные), затем укрепляем саму слабую зону («Буква Y» лёжа).
// Одна пара в день, максимум две, около 10 минут. Только дом: пол, стена, теннисный мяч, полотенце.
// Таблица зон и тексты карточек: data/pairs.json (правится без кода). Видео: video/<id>.mp4, постер video/<id>.jpg,
// пока ролик грузится, в окне его постер; если файла нет, короткая подпись. Как снять и добавить: docs/exercise_videos.md.

let T = null;
export async function loadPairs() { if (T) return T; return setPairs(await fetch('data/pairs.json').then(r => r.json())); }
// own: карточки особых случаев (modes). Лежат в прототипе cards: по id находятся, а в общие списки, гид и словари en/ja не попадают
export const setPairs = t => { T = t; if (t && t.own && t.cards) t.cards = Object.assign(Object.create(t.own), t.cards); return t; };

/** Упражнения набора по порядку: расслабить, потом укрепить (в t.extra укрепляющих бывает несколько). */
export const zoneIds = z => [...z.relax, ...[].concat(z.strengthen || [])];
// ---------- выбор пар по зонам анализа ----------
const SIDE_VIEWS = new Set(['headForward', 'shoulderShift', 'hipShift', 'kneeHyper']);
/** Среднее значение замера по видам, где он есть (бока для головы, плеч и таза; спереди и сзади для перекосов и колен). */
export function metricOf(by, key) {
  const views = SIDE_VIEWS.has(key) ? ['right', 'left'] : ['front', 'back'];
  const l = views.map(v => ((by || {})[v] || []).find(m => m.key === key && !m.suspect)).filter(m => m && Number.isFinite(m.v));
  if (!l.length) return null;
  return { v: l.reduce((a, m) => a + m.v, 0) / l.length, err: l[0].err || 0, unit: l[0].unit || '' };
}
// без роста клиента сдвиги в % роста: клиенту пишем сантиметры для роста 170 см («примерно на 4 см»)
export function fmtN(x, unit) {
  const pct = /%/.test(unit || ''), a = Math.abs(x) * (pct ? 1.7 : 1), s = a >= 10 || pct ? String(Math.max(1, Math.round(a))) : String(Math.round(a * 10) / 10).replace('.', ',');
  return unit === '°' ? s + '°' : pct ? `${s} см` : s + (unit || '');
}
/** «Зачем вам» с цифрой клиента: первый замер зоны за пределами погрешности в нужную сторону, иначе общая фраза. */
export function factOf(zone, by) {
  for (const f of zone.facts || []) { const m = metricOf(by, f.key);
    if (m && Math.sign(m.v) === f.sign && Math.abs(m.v) > m.err) return { text: (/%/.test(m.unit) ? f.text.replace('на {n}', 'примерно на {n}') : f.text).replace('{n}', fmtN(m.v, m.unit)), key: f.key, n: true }; }
  return { text: zone.factGeneric || '', n: false };
}
const ROLE_W = { weak: 1, tight: .6 };
/** Пары для найденных зон, самые выраженные первыми.
 *  zones: [{ id, side: 'RIGHT'|'LEFT', k: 'WEAK'|'SHORT'|'HYPER', d: 1–3, c: 1 (по цепочке) }] из zonesOf().
 *  Пара включается, если в зонах есть ее слабая мышца или антагонист; слабая весит больше.
 *  Сторона: все отметки с одной стороны → эта сторона слабая (дозировка 2:1). Растяжку не даем мышце, которую анализ считает длинной (слабая или перегружена). */
export function pickPairs(zones, by, t = T) {
  if (!t || !Array.isArray(zones)) return [];
  const long = new Set(zones.filter(z => z.k !== 'SHORT').map(z => z.id)), out = [];
  t.zones.forEach((zone, order) => {
    const seen = new Set(), hits = [];
    for (const z of zones) { const role = zone.weak.includes(z.id) ? 'weak' : zone.tight.includes(z.id) ? 'tight' : null; if (!role) continue;
      const key = z.id + ':' + z.side; if (seen.has(key)) continue; seen.add(key); hits.push({ ...z, role }); }
    if (!hits.length) return;
    const score = hits.reduce((s, z) => s + ROLE_W[z.role] * (z.d || 2) * (z.c ? .5 : 1), 0);
    const pool = hits.some(z => z.role === 'weak') ? hits.filter(z => z.role === 'weak') : hits, sides = new Set(pool.map(z => z.side));
    const side = sides.size === 1 ? [...sides][0] : null;
    const dropped = [], relax = zone.relax.filter(id => { const c = t.cards[id]; if (!c) return false;
      const bad = c.type === 'stretch' && (c.targets || []).some(m => long.has(m)); if (bad) dropped.push(id); return !bad; });
    out.push({ zone, score, order, side, fact: factOf(zone, by), relax, strengthen: t.cards[zone.strengthen] ? zone.strengthen : null, dropped, hits });
  });
  return out.sort((a, b) => (b.score - a.score) || (a.order - b.order));
}
/** Пары на сегодня: одна главная и вторая по желанию. day сдвигает очередь, если зон больше двух. */
export function todayPairs(list, day = 0) {
  const n = (list || []).length; if (!n) return [];
  const a = list[((day % n) + n) % n], b = n > 1 ? list[(((day + 1) % n) + n) % n] : null;
  return b ? [a, b] : [a];
}
const SIDE_RU = { RIGHT: 'Справа', LEFT: 'Слева' };
/** Дозировка со стороной: слабая сторона 2 подхода (или 60 с), другая 1 (30 с). */
export function doseText(card, side) {
  if (card.sided && side && card.weakDose && card.otherDose) { const other = side === 'RIGHT' ? 'LEFT' : 'RIGHT';
    return `${SIDE_RU[side]} ${card.weakDose}, ${SIDE_RU[other].toLowerCase()} ${card.otherDose}`; }
  return card.dose || '';
}
/** Слова текста карточки (без названия и дозировки): проверка «до 40 слов вместе с цифрой клиента». */
export const cardWords = c => [c.why, ...(c.steps || []), c.feel, c.mistake, c.stop].join(' ').split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;

// ---------- вид ----------
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// по умолчанию video/<id>.mp4 и video/<id>.jpg (та же папка, куда кладет ролики скилл exercise-video); новая версия: имя с _v2 и поле video/poster в карточке
export const videoSrc = (id, c = {}) => c.video || `video/${id}.mp4`, posterSrc = (id, c = {}) => c.poster || `video/${id}.jpg`;
const KIND = { massage: ['Расслабить мячом', '#C2410C', '#FFF1E8'], stretch: ['Растянуть', '#B91C1C', '#FEECEC'], strength: ['Укрепить', '#1D4ED8', '#EAF0FE'], breath: ['Дыхание', '#0F766E', '#E6F6F4'] };
// Вид по образцу приложений домашней реабилитации (Physitrack, Hinge Health, Kaia): видео сверху, дозировка крупно,
// таймер для удержаний, «Сделано» с прогрессом сессии, в конце два вопроса о самочувствии.
const CSS = `.bp-pr-card{background:var(--surface,#fff);border-radius:20px;padding:0 0 16px;margin-top:12px;overflow:hidden;box-shadow:0 1px 2px rgba(16,24,40,.06),0 0 0 1px rgba(16,24,40,.06);transition:opacity .2s}
.bp-pr-card>.bp-pr-in{padding:0 16px}
.bp-pr-card.done .bp-v{opacity:.55}
.bp-pr-kind{display:inline-block;font:700 12px/1 var(--font,system-ui);letter-spacing:.02em;padding:6px 9px;border-radius:999px}
.bp-pr-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.bp-pr-chip{display:inline-flex;align-items:center;min-height:32px;padding:4px 12px;border-radius:999px;background:var(--surface-2,#F1F2F6);font-size:15px;font-weight:600;line-height:1.2}
.bp-v{position:relative;width:100%;aspect-ratio:4/5;max-height:440px;margin:0;background:#111;cursor:pointer}
.bp-v.land{aspect-ratio:16/9}
.bp-v video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .25s;background:#000}
.bp-v.has video{opacity:1}.bp-v.has .bp-ph{display:none}
.bp-v .bp-play{position:absolute;right:10px;bottom:10px;min-width:44px;height:44px;border-radius:22px;background:rgba(0,0,0,.55);color:#fff;font-size:13px;font-weight:600;display:none;align-items:center;justify-content:center;padding:0 12px}
.bp-v.paused .bp-play{display:flex}
.bp-ph{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px;text-align:center;background:var(--surface-2,#F1F2F6)}
.bp-ph small{font-size:13px;line-height:1.35;color:var(--sub,#6B7280)}.bp-ph img+small{display:none}
.bp-vnote{font-size:13px;line-height:1.4;color:var(--sub,#6B7280);padding:8px 16px 0}
.bp-pr-steps{margin:12px 0 0;padding-left:22px;font-size:16px;line-height:1.45}.bp-pr-steps li{margin-top:6px}
.bp-pr-row{font-size:15px;line-height:1.45;margin-top:10px}.bp-pr-row b{font-weight:600}
.bp-pr-stop{font-size:15px;line-height:1.45;margin-top:10px;padding:10px 12px;border-radius:12px;background:#FEF2F2;color:#991B1B}
.bp-pr-det{margin-top:10px}.bp-pr-det>summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-size:15px;font-weight:600;color:var(--accent,#2563EB);list-style:none}
.bp-pr-det>summary::-webkit-details-marker{display:none}.bp-pr-det>summary::after{content:'›';margin-left:6px;transition:transform .2s}.bp-pr-det[open]>summary::after{transform:rotate(90deg)}
.bp-pr-act{display:flex;gap:10px;margin-top:14px}
.bp-pr-btn{flex:1;min-height:48px;border-radius:14px;border:0;font:600 16px/1.2 var(--font,system-ui);cursor:pointer;background:var(--surface-2,#F1F2F6);color:inherit}
.bp-pr-btn.main{background:var(--accent,#2563EB);color:#fff}
.bp-pr-btn[aria-pressed="true"].main{background:#16A34A}
.bp-pr-btn.run{background:#111827;color:#fff;font-variant-numeric:tabular-nums}
.bp-pr-btn:focus-visible,.bp-pr-det>summary:focus-visible,.bp-v:focus-visible{outline:3px solid var(--accent,#2563EB);outline-offset:2px}
.bp-pr-h{font:700 13px/1.3 var(--font,system-ui);letter-spacing:.04em;text-transform:uppercase;color:var(--sub,#6B7280);margin-top:20px}
.bp-pr-go{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:56px;margin-top:14px;border:0;border-radius:16px;background:var(--accent,#2563EB);color:#fff;font:700 17px/1.2 var(--font,system-ui);cursor:pointer}
.bp-pr-go:focus-visible{outline:3px solid var(--accent,#2563EB);outline-offset:3px}
.bp-pr-3d{display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;margin-top:12px;border:1.5px solid var(--accent,#2563EB);border-radius:14px;background:none;color:var(--accent,#2563EB);font:600 16px/1.2 var(--font,system-ui);cursor:pointer}
.bp-pr-3d:focus-visible{outline:3px solid var(--accent,#2563EB);outline-offset:2px}
.bp-v.noclip{cursor:default;background:var(--surface-2,#F1F2F6)}
.bp-pr-prog{position:sticky;top:0;z-index:2;background:var(--bg,#F7F7F9);padding:10px 0 8px;margin-top:10px}
.bp-pr-bar{height:8px;border-radius:4px;background:var(--surface-2,#E5E7EB);overflow:hidden;margin-top:6px}.bp-pr-bar>i{display:block;height:100%;width:0;background:#16A34A;transition:width .3s}
.bp-pr-fb{background:var(--surface,#fff);border-radius:20px;padding:16px;margin-top:14px;box-shadow:0 0 0 1px rgba(16,24,40,.06)}
.bp-pr-opts{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.bp-pr-opts .bp-pr-btn{flex:1 1 30%}
.bp-pr-opts .bp-pr-btn[aria-pressed="true"]{background:var(--accent,#2563EB);color:#fff}
details.bp-pr-more>summary{cursor:pointer;list-style:none;font-weight:600;font-size:16px;padding:14px 16px;border-radius:16px;background:var(--surface,#fff);margin-top:14px;min-height:48px}
details.bp-pr-more>summary::-webkit-details-marker{display:none}
@media (prefers-reduced-motion:reduce){.bp-pr-card,.bp-v video,.bp-pr-bar>i,.bp-pr-det>summary::after{transition:none}}`;
const style = () => { if (typeof document === 'undefined' || document.getElementById('bp-pr-css')) return '';
  const el = document.createElement('style'); el.id = 'bp-pr-css'; el.textContent = CSS; document.head.appendChild(el); return ''; };

/** Секунды удержания из дозировки («2 × 30 с», «60 секунд…», «10 раз по 10 секунд») для таймера; нет — 0. */
export function holdSec(card, side) {
  const t = (side && card.sided && card.weakDose) || card.dose || '';
  const m = t.match(/(\d+)\s*с(?:ек|(?![а-яё]))/i); return m ? +m[1] : 0;
}
function slot(id, card, files) {
  const land = !!card.land;
  // ролик не совпадает с упражнением (data/pairs.json: noClip): пока нет своего видео, только текст и голос
  if (card.noClip && !files) return `<div class="bp-v noclip${land ? ' land' : ''}" aria-hidden="true"><div class="bp-ph"><b style="font-size:17px">${esc(card.title)}</b><small style="display:block">Видео этого упражнения скоро будет. Пока делайте по шагам ниже, в занятии с голосом подсказки звучат вслух.</small></div></div>`;
  return `<div class="bp-v${land ? ' land' : ''}" data-vid="${esc(id)}" role="button" tabindex="0" aria-label="Пауза или продолжить видео: ${esc(card.title)}"><div class="bp-ph"><img src="${esc(posterSrc(id, card))}" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" onerror="this.remove()"><small>Видео загружается</small></div>
    <video data-src="${esc(videoSrc(id, card))}" data-poster="${esc(posterSrc(id, card))}" muted loop playsinline preload="none" aria-hidden="true"></video><span class="bp-play" aria-hidden="true">▶ Продолжить</span></div>
    ${card.videoNote ? `<div class="bp-vnote">${esc(card.videoNote)}</div>` : ''}
    ${files ? `<div class="bp-file" style="padding:6px 16px 0" data-vfile="${esc(id)}">${esc(videoSrc(id, card))} · ${land ? 'горизонтально 16:9' : 'вертикально 3:4'} · <span>проверяю…</span></div>` : ''}`;
}
/** Карточка упражнения: видео сверху, тип и название, дозировка чипами, зачем вам (с цифрой), 3 шага, стоп-сигнал,
 *  «Как понять, что правильно» под раскрытием, кнопки «Таймер» и «Сделано». */
export function cardHtml(id, card, { side = null, fact = null, files = false } = {}) {
  const [kind, col, bg] = KIND[card.type] || KIND.strength, sec = holdSec(card, side);
  return `<div class="bp-pr-card" data-card="${esc(id)}">${slot(id, card, files)}<div class="bp-pr-in">
    <div style="margin-top:14px"><span class="bp-pr-kind" style="color:${col};background:${bg}">${kind}</span></div>
    <div style="font-size:20px;font-weight:700;line-height:1.25;margin-top:8px">${esc(card.title)}</div>
    <div class="bp-pr-chips"><span class="bp-pr-chip">${esc(doseText(card, side))}</span></div>
    <button type="button" class="bp-pr-3d" data-m3="${esc(id)}">Рассмотреть в 3D</button>
    <div class="bp-pr-row"><b>Зачем вам:</b> ${fact && fact.text ? `у вас ${esc(fact.text)}. ` : ''}${esc(card.why)}</div>
    <ol class="bp-pr-steps">${(card.steps || []).slice(0, 3).map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <details class="bp-pr-det"><summary>Как понять, что делаете правильно</summary>
      <div class="bp-pr-row" style="margin-top:0"><b>Почувствуете:</b> ${esc(card.feel)}</div>
      <div class="bp-pr-row"><b>Частая ошибка:</b> ${esc(card.mistake)}</div></details>
    <div class="bp-pr-stop"><b>Стоп, если:</b> ${esc(card.stop.replace(/\.$/, '').toLowerCase())}.</div>
    <div class="bp-pr-act">${sec ? `<button type="button" class="bp-pr-btn" data-timer="${sec}">Таймер ${sec} с</button>` : ''}
      <button type="button" class="bp-pr-btn main" data-done="${esc(id)}" aria-pressed="false">Сделано</button></div></div></div>`;
}
const SIDE_NOTE = { RIGHT: 'справа', LEFT: 'слева' };
export function pairHtml(p, n, t = T, { files = false } = {}) { style();
  const z = p.zone, fact = p.fact, st = [].concat(p.strengthen || []).filter(id => t.cards[id]), relaxT = z.antagonist ? `Расслабить: ${z.antagonist}` : 'Расслабить';
  return `<div style="margin-top:16px"><div style="font-size:21px;font-weight:800;line-height:1.2">${n ? `Пара ${n}. ` : ''}${esc(z.title)}</div>
    <div class="sub" style="font-size:15px;line-height:1.45;margin-top:6px">${esc(z.plan)}${p.side ? ` Отклонение заметнее ${SIDE_NOTE[p.side]}: там делаем больше.` : ''}</div>
    <div class="bp-pr-h">Шаг 1. ${esc(relaxT)}</div>${p.relax.map(id => cardHtml(id, t.cards[id], { side: p.side, fact, files })).join('')}
    ${st.length ? `<div class="bp-pr-h">Шаг 2. Укрепить: ${esc((z.work || z.title).toLowerCase())}</div>${st.map(id => cardHtml(id, t.cards[id], { side: p.side, fact, files })).join('')}` : ''}</div>`;
}
const pairIds = p => [...p.relax, ...[].concat(p.strengthen || [])];
/** Блок «Ваша тренировка на сегодня»: прогресс сверху, главная пара открыта, вторая под «Есть ещё 5 минут?», в конце вопросы о самочувствии. */
export function pairsSection(list, { day = 0, t = T } = {}) {
  const today = todayPairs(list, day); if (!today.length || !t) return '';
  const r = t.rules || {}, n = pairIds(today[0]).length;
  return `${style()}<div class="bp-pr-sess" data-total="${n}" data-plan="${esc(JSON.stringify(today.map(p => ({ ids: pairIds(p), side: p.side || null, zone: p.zone.title }))))}"><div class="eyebrow" style="margin-top:22px">Ваша тренировка на сегодня · около ${r.minutes || 10} минут</div>
    <h2 style="font-size:24px;line-height:1.2;margin-top:6px">Сначала расслабляем, потом укрепляем</h2>
    <p class="sub" style="font-size:15px;line-height:1.45;margin-top:6px">Понадобится: ${esc(r.equipment || 'пол, стена, теннисный мяч, полотенце')}.</p>
    <div class="bp-pr-prog" aria-live="polite"><div style="display:flex;justify-content:space-between;font-size:14px;font-weight:600"><span data-prog>Сделано 0 из ${n}</span><span class="sub" data-prog-hint>Нажимайте «Сделано» после упражнения</span></div><div class="bp-pr-bar"><i></i></div></div>
    <button type="button" class="bp-pr-go" data-play="0">▶ Начать занятие с голосом · ${Math.max(1, Math.round(pairIds(today[0]).reduce((a, id) => a + cardSec(t.cards[id], today[0].side), 0) / 60))} мин</button>
    ${pairHtml(today[0], 0, t)}
    <div class="bp-pr-fb" data-fb hidden><div style="font-size:19px;font-weight:700">Готово, тренировка на сегодня сделана</div>
      <div class="bp-pr-row">Как было по нагрузке?</div><div class="bp-pr-opts" data-q="load">${['Легко', 'В самый раз', 'Тяжело'].map(x => `<button type="button" class="bp-pr-btn" aria-pressed="false" data-a="${x}">${x}</button>`).join('')}</div>
      <div class="bp-pr-row">Был дискомфорт или боль?</div><div class="bp-pr-opts" data-q="pain">${['Нет', 'Немного', 'Сильный'].map(x => `<button type="button" class="bp-pr-btn" aria-pressed="false" data-a="${x}">${x}</button>`).join('')}</div>
      <div class="bp-pr-row" data-fb-tip></div></div>
    ${today[1] ? `<details class="bp-pr-more"><summary>Есть ещё время? Вторая пара: ${esc(today[1].zone.title.toLowerCase())}</summary><button type="button" class="bp-pr-go" data-play="1">▶ Вторая пара с голосом · ${Math.max(1, Math.round(pairIds(today[1]).reduce((a, id) => a + cardSec(t.cards[id], today[1].side), 0) / 60))} мин</button>${pairHtml(today[1], 0, t)}</details>` : ''}</div>`;
}
/** Совет после ответов: сильная боль важнее нагрузки. */
export function feedbackTip(load, pain) {
  if (pain === 'Сильный') return 'Не повторяйте упражнение, которое дало боль. Если она сильная, не проходит или отдаёт в руку или ногу, обратитесь к врачу.';
  if (load === 'Тяжело' || pain === 'Немного') return 'В следующий раз сделайте на один подход меньше и двигайтесь медленнее.';
  if (load === 'Легко') return 'Отлично. В следующий раз делайте столько же, но медленнее.';
  if (load) return 'Хорошая нагрузка. Продолжайте в том же темпе.';
  return '';
}
// ключ дня с id аккаунта (app.js передает свой K() через usePairsKey): на общем телефоне у каждого свои отметки
let KEY = k => k; export const usePairsKey = fn => { KEY = fn; };
const dayKey = () => { const d = new Date(); return KEY(`bp_pairs_${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`); };
const load = () => { try { return JSON.parse(localStorage.getItem(dayKey()) || '{}'); } catch (e) { return {}; } };
const save = v => { try { localStorage.setItem(dayKey(), JSON.stringify(v)); } catch (e) {} };
/** Состояние тренировки за сегодня ({ done, load, pain }): общее для списка карточек и занятия по экранам (js/pairplayer.js). */
export const dayState = () => { const v = load(); v.done = v.done || []; return v; }, saveDayState = save;
const beep = () => { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .25); } catch (e) {} try { navigator.vibrate && navigator.vibrate([120, 80, 120]); } catch (e) {} };
/** Кнопки сессии: «Сделано» (с прогрессом, хранится до конца дня), таймер удержания, вопросы в конце.
 *  Ответы уходят событием bp-pairs-feedback, страница сама решает, что с ним делать. */
export function wireSession(host) {
  if (!host || typeof document === 'undefined') return;
  const sess = host.querySelector('.bp-pr-sess'); if (!sess) return;
  let st = load(); st.done = st.done || [];
  const total = +sess.dataset.total, firstIds = [...sess.querySelectorAll(':scope > div > .bp-pr-card')].map(c => c.dataset.card);
  const paint = () => { sess.querySelectorAll('[data-done]').forEach(b => { const on = st.done.includes(b.dataset.done); b.setAttribute('aria-pressed', on); b.textContent = on ? '✓ Сделано' : 'Сделано'; b.closest('.bp-pr-card').classList.toggle('done', on); });
    const n = Math.min(total, firstIds.filter(i => st.done.includes(i)).length);
    sess.querySelector('[data-prog]').textContent = `Сделано ${n} из ${total}`; sess.querySelector('.bp-pr-bar>i').style.width = `${Math.round(n / total * 100)}%`;
    sess.querySelector('[data-prog-hint]').textContent = n >= total ? 'Тренировка сделана' : 'Нажимайте «Сделано» после упражнения';
    const fb = sess.querySelector('[data-fb]'); fb.hidden = n < total;
    sess.querySelectorAll('[data-q]').forEach(q => q.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', st[q.dataset.q] === b.dataset.a)));
    sess.querySelector('[data-fb-tip]').textContent = feedbackTip(st.load, st.pain); };
  // занятие по экранам меняет то же состояние дня: после него перечитываем и перерисовываем
  sess._sync = () => { st = load(); st.done = st.done || []; paint(); };
  sess.addEventListener('click', e => {
    const pl = e.target.closest('[data-play]');
    if (pl) { import('./pairplayer.js').then(m => m.playPairs(sess, +pl.dataset.play)).catch(() => {}); return; }
    const d = e.target.closest('[data-done]');
    if (d) { const id = d.dataset.done, i = st.done.indexOf(id); if (i < 0) st.done.push(id); else st.done.splice(i, 1); save(st); sess.dispatchEvent(new CustomEvent('bp-pairs-done', { bubbles: true, detail: { id, on: i < 0 } })); const was = !sess.querySelector('[data-fb]').hidden; paint();
      if (!was && !sess.querySelector('[data-fb]').hidden) sess.querySelector('[data-fb]').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); return; }
    const tb = e.target.closest('[data-timer]');
    if (tb) { if (tb._t) { clearInterval(tb._t); tb._t = null; tb.classList.remove('run'); tb.textContent = `Таймер ${tb.dataset.timer} с`; return; }
      let left = +tb.dataset.timer; tb.classList.add('run'); tb.textContent = `${left} с · стоп`;
      tb._t = setInterval(() => { left--; if (left > 0) { tb.textContent = `${left} с · стоп`; return; } clearInterval(tb._t); tb._t = null; tb.classList.remove('run'); tb.textContent = 'Время! Ещё раз'; beep(); }, 1000); return; }
    const a = e.target.closest('[data-q] [data-a]');
    if (a) { const q = a.closest('[data-q]').dataset.q; st[q] = a.dataset.a; save(st); paint();
      if (st.load && st.pain) sess.dispatchEvent(new CustomEvent('bp-pairs-feedback', { bubbles: true, detail: { load: st.load, pain: st.pain, done: st.done.length } })); }
  });
  paint();
}
/** Видео грузится, только когда карточка рядом с экраном; до этого виден постер. Тап ставит на паузу. */
export function wireVideos(host) {
  if (!host || typeof document === 'undefined') return;
  wireSession(host);
  // 3D-просмотр грузится только по нажатию (js/move3d.js), ролики на это время ставим на паузу
  host.addEventListener('click', e => { const b = e.target.closest('[data-m3]'); if (!b || !T) return; const id = b.dataset.m3;
    host.querySelectorAll('.bp-v video').forEach(v => v.pause()); import('./track.js').then(m => m.track('move3d', { c: id }, false)).catch(() => {});
    import('./move3d.js').then(m => m.openMove3d(id, T.cards[id], () => host.querySelectorAll('.bp-v video').forEach(v => { const r = v.getBoundingClientRect(); if (v.dataset.on && !v.dataset.user && r.bottom > 0 && r.top < innerHeight) v.play().catch(() => {}); }))).catch(() => { b.textContent = '3D не открылось: проверьте интернет'; setTimeout(() => { b.textContent = 'Рассмотреть в 3D'; }, 4000); }); });
  const vids = [...host.querySelectorAll('.bp-v video[data-src]')];
  const mark = (id, txt) => host.querySelectorAll(`[data-vfile="${id}"] span`).forEach(s => { s.textContent = txt; });
  const start = v => { if (v.dataset.on) return v.paused && !v.dataset.user && v.play().catch(() => {}); v.dataset.on = '1';
    const box = v.closest('.bp-v'), id = box.dataset.vid;
    v.addEventListener('loadeddata', () => { box.classList.add('has'); mark(id, 'видео есть'); v.play().catch(() => {}); }, { once: true });
    v.addEventListener('error', () => { box.classList.add('nov'); mark(id, 'файла нет'); }, { once: true });
    v.poster = v.dataset.poster; v.src = v.dataset.src; v.load(); };
  const toggle = (box, v) => { if (!v.dataset.on) return; if (v.paused) { delete v.dataset.user; v.play().catch(() => {}); box.classList.remove('paused'); } else { v.dataset.user = '1'; v.pause(); box.classList.add('paused'); } };
  for (const v of vids) { const box = v.closest('.bp-v'); box.addEventListener('click', () => toggle(box, v)); box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(box, v); } }); }
  if (!('IntersectionObserver' in window)) { vids.forEach(start); return; }
  const io = new IntersectionObserver(es => { for (const e of es) { const v = e.target.querySelector('video'); if (e.isIntersecting) start(v); else if (v.dataset.on) v.pause(); } }, { rootMargin: '200px 0px' });
  vids.forEach(v => io.observe(v.closest('.bp-v')));
}
// замеры для сравнения «первый тест → последний»: голова сбоку, перекосы и колени спереди и сзади
const CH_KEYS = [['headForward', 'Голова впереди плеч'], ['shoulderTilt', 'Наклон плеч'], ['pelvicTilt', 'Наклон таза'], ['shoulderShift', 'Плечи от вертикали'], ['hipShift', 'Таз от вертикали'], ['kneeR', 'Правое колено'], ['kneeL', 'Левое колено']];
/** Сравнение двух тестов осанки по фото: что ближе к норме больше чем на погрешность (better), дальше (worse) или так же. */
export function quickChanges(a, b) {
  return CH_KEYS.map(([k, n]) => { const x = metricOf(a.by, k), y = metricOf(b.by, k); if (!x || !y) return null;
    const e = Math.max(x.err, y.err, 0.5) * 1.5, d = Math.abs(y.v) - Math.abs(x.v);
    return { k, n, from: fmtN(x.v, x.unit), to: fmtN(y.v, y.unit), trend: d < -e ? 'better' : d > e ? 'worse' : 'same' }; }).filter(Boolean);
}
// ---------- занятие по частям: подходы, отдых, смена стороны ----------
/** Время на то, чтобы послушать объяснение и занять положение. В длительности занятия оно учтено. */
export const PREP = 15, INTRO = 20;
/** Дозировка карточки: { n, sec } удержания или { n, reps } подходы. Понимает и полную, и короткую запись («2 × 30 с», «2 × 15», «60 с»). */
function parseDose(x) { const t = String(x || '').toLowerCase(); let m;
  if ((m = t.match(/(\d+)\s*подход\S*\s*по\s*(\d+)\s*(?:раз|дыхан)/))) return { n: +m[1], reps: +m[2] };
  if ((m = t.match(/(\d+)\s*(?:раз\S*\s*по|×|x)\s*(\d+)\s*с/))) return { n: +m[1], sec: +m[2] };
  if ((m = t.match(/(\d+)\s*(?:×|x)\s*(\d+)/))) return { n: +m[1], reps: +m[2] };
  if ((m = t.match(/(\d+)\s*с/))) return { n: 1, sec: +m[1] }; return null; }
/** Части упражнения по порядку: { k: 'hold'|'set'|'rest'|'change'|'free', sec, label, say, side }. Таймер занятия идет по ним,
 *  поэтому человек с закрытыми глазами знает, когда отдых и когда менять сторону. say: фраза голоса в начале части. */
export function segments(card, side = null) {
  const c = card || {}, out = [], rep = c.rep || 3, as = asym(c, side), halves = /слева и (?:\d+ )?справа/i.test(String(c.dose || '')), d = halves ? { n: 1, sec: (parseDose(c.dose) || { sec: 60 }).sec / 2 } : parseDose(c.dose);
  if (!d) return [{ k: 'free', sec: 120, label: 'Выполняйте', say: VOICE.start }];
  const other = { RIGHT: 'LEFT', LEFT: 'RIGHT' }, first = as ? side : halves ? 'LEFT' : 'RIGHT', two = as || halves || (c.sided && twoSides(c));
  const plan = two ? [[first, as ? parseDose(c.weakDose) : d], [other[first], as ? parseDose(c.otherDose) : d]] : [[null, d]];
  plan.forEach(([sd, x], p) => { if (p) out.push({ k: 'change', sec: 10, label: 'Смените сторону', say: VOICE.swap });
    const nm = sd ? SIDE_PART[sd] : '';
    for (let i = 0; i < x.n; i++) {
      const pulse = x.sec && x.n > 4; // «10 раз по 10 секунд»: короткие удержания с паузой
      if (i) out.push(x.reps ? { k: 'rest', sec: c.rest || 30, label: 'Отдых', say: VOICE.rest } : { k: 'rest', sec: 5, label: 'Отдых', say: VOICE.release });
      const say = !p && !i ? (sd ? VOICE.first[sd] : VOICE.start) : x.reps && i ? VOICE.again : pulse && !p || i ? VOICE.hold : p ? VOICE.go : VOICE.start;
      if (x.reps) out.push({ k: 'set', sec: x.reps * rep * (!c.sided && twoSides(c) ? 2 : 1), side: sd, label: [nm, x.n > 1 ? `Подход ${i + 1} из ${x.n}` : '', `${x.reps} ${plural(x.reps, 'раз', 'раза', 'раз')}${!c.sided && twoSides(c) ? ' на сторону' : ''}`].filter(Boolean).join(' · '), say });
      else out.push({ k: 'hold', sec: x.sec, side: sd, label: [nm, x.n > 1 ? `Повтор ${i + 1} из ${x.n}` : ''].filter(Boolean).join(' · ') || 'Выполняйте', say });
    } });
  // 28.12.2026, Рифат: повторы, подходы и паузы внутри одной стороны путали («Отдых 0:04»). Одна сторона = одно «Начинаем» и одно время,
  // общее время то же; как делить его на подходы, человек читает в дозировке над таймером
  const one = []; for (const x of out) { const l = one.at(-1);
    if (x.k !== 'change' && l && l.k !== 'change') l.sec += x.sec; else one.push(x.k === 'change' ? x : { k: 'hold', sec: x.sec, side: x.side, label: x.side ? SIDE_PART[x.side] : 'Выполняйте', say: x.say }); }
  return one;
}
const SIDE_PART = { RIGHT: 'Правая сторона', LEFT: 'Левая сторона' };
/** Длительность упражнения в секундах: все части, объяснение и время занять положение. */
export const cardSec = (card, side = null) => segments(card, side).reduce((a, x) => a + x.sec, 0) + PREP + INTRO;
/** Упражнение на обе стороны. */
export const twoSides = card => /на сторону|слева и (?:\d+ )?справа/i.test(String((card && card.dose) || ''));
function asym(card, side) { return !!(side && card && card.sided && card.weakDose && card.otherDose); }
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? b : c;
/** «2 × 30 с» → «2 раза по 30 секунд», «60 с» → «60 секунд», «1 × 15» → «1 подход, 15 раз»: так дозировку читает голос. */
export function spokenDose(x) { const t = String(x || ''), sec = n => `${n} ${plural(+n, 'секунда', 'секунды', 'секунд')}`;
  let m = t.match(/(\d+)\s*×\s*(\d+)\s*с/); if (m) return +m[1] === 1 ? `1 раз, ${sec(m[2])}` : `${m[1]} ${plural(+m[1], 'раз', 'раза', 'раз')} по ${sec(m[2])}`;
  m = t.match(/(\d+)\s*×\s*(\d+)/); if (m) return +m[1] === 1 ? `1 подход, ${m[2]} раз` : `${m[1]} ${plural(+m[1], 'подход', 'подхода', 'подходов')} по ${m[2]} раз`;
  m = t.match(/(\d+)\s*с/); return m ? sec(m[1]) : t; }
const SIDE_LOW = { RIGHT: 'справа', LEFT: 'слева' };
/** Дозировка для голоса: со слабой стороны больше («Справа 2 раза по 30 секунд, слева 1 раз, 30 секунд.»). */
export function voiceDose(card, side = null) { if (!asym(card, side)) return dot(card.dose); const other = side === 'RIGHT' ? 'LEFT' : 'RIGHT';
  return `${SIDE_RU[side]} ${spokenDose(card.weakDose)}, ${SIDE_LOW[other]} ${spokenDose(card.otherDose)}.`; }
// Фразы голосового помощника. Записи делает сборка (scripts/fetch-assets.mjs, голос DmitryNeural): строки здесь и при озвучке
// должны совпадать символ в символ. Ни одна фраза не содержит «дальше» и «далее»: эти слова слушает голосовое управление.
export const VOICE = {
  num: (n, m) => `Упражнение ${n} из ${m}.`,
  ready: 'Займите положение. Начнём через пятнадцать секунд.',
  start: 'Начинаем. Делайте спокойно, в своём темпе.',
  first: { RIGHT: 'Начинаем с правой стороны.', LEFT: 'Начинаем с левой стороны.' },
  rest: 'Подход закончен. Отдохните полминуты.',
  again: 'Следующий подход.',
  hold: 'Держите.',
  release: 'Отпустите.',
  swap: 'Смените сторону.',
  ten: 'Ещё десять секунд.',
  safe: 'Остановитесь, если появится острая боль, онемение, слабость, головокружение или тошнота.',
  next: 'Хорошо. Переходим к следующему упражнению.',
  end: 'Занятие закончено. Отметьте, как было по нагрузке.',
  pause: 'Пауза. Нажмите «Продолжить», когда будете готовы.',
  go: 'Продолжаем.',
};
const dot = x => { const t = String(x || '').trim(); return !t ? '' : /[.!?…]$/.test(t) ? t : t + '.'; };
/** Что голос говорит в начале упражнения: номер, название, дозировка, шаги, занять положение. */
export function voiceIntro(card, n, m, side = null) { return [VOICE.num(n, m), dot(card.title), voiceDose(card, side), ...(card.steps || []).slice(0, 3).map(dot), VOICE.ready].filter(Boolean); }
/** Фразы карточек особых случаев: программу с ними шлет специалист, она только на русском. */
export const ownPhrases = (t = T) => Object.values((t && t.own) || {}).flatMap(c => voiceIntro(c, 1, 1).slice(1));
/** Все фразы помощника для озвучки при сборке. */
export function pairPhrases(t = T) {
  if (!t) return []; const out = new Set([...Object.values(VOICE).filter(x => typeof x === 'string'), ...Object.values(VOICE.first)]);
  for (let m = 1; m <= 6; m++) for (let n = 1; n <= m; n++) out.add(VOICE.num(n, m));
  for (const c of Object.values(t.cards || {})) for (const sd of [null, 'RIGHT', 'LEFT']) voiceIntro(c, 1, 1, sd).slice(1).forEach(x => out.add(x));
  return [...out];
}

