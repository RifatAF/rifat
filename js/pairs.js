// Пары упражнений «расслабить антагониста → укрепить слабое» (23.12.2026, Рифат).
// Анализ по фото нашел слабую зону (например, нижние трапеции и ромбовидные) → сначала отпускаем антагонист
// (60 с теннисным мячом и растяжка: грудные), затем укрепляем саму слабую зону («Буква Y» лёжа).
// Одна пара в день, максимум две, около 10 минут. Только дом: пол, стена, теннисный мяч, полотенце.
// Таблица зон и тексты карточек: data/pairs.json (правится без кода). Видео: video/<id>.mp4, постер video/<id>.jpg,
// пока файла нет, в окне анимация упражнения (js/exmotion.js). Как снять и добавить: docs/exercise_videos.md.
import { hasMotion, mountMotion, motionSize } from './exmotion.js';

let T = null;
export async function loadPairs() { if (T) return T; T = await fetch('data/pairs.json').then(r => r.json()); return T; }
export const setPairs = t => { T = t; return t; };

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
const KIND = { massage: ['Расслабить мячом', '#FF7A45'], stretch: ['Растянуть', '#DC2626'], strength: ['Укрепить', '#2563EB'] };
const CSS = `.bp-pr-card{background:var(--surface,#fff);border-radius:20px;padding:16px;margin-top:12px}
.bp-pr-kind{display:inline-block;font:700 12px/1 var(--font,system-ui);letter-spacing:.03em;padding:6px 9px;border-radius:999px;color:#fff}
.bp-v{position:relative;width:min(100%,300px);aspect-ratio:3/4;margin:12px auto 0;border-radius:18px;overflow:hidden;background:var(--surface-2,#F1F2F6);cursor:pointer}
.bp-v.land{width:100%;aspect-ratio:16/9}.bp-ph.anim{padding:0;display:block}.bp-ph.anim>div{width:100%;height:100%}
.bp-v video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .25s;background:#000}
.bp-v.has video{opacity:1}.bp-v.has .bp-ph{display:none}
.bp-ph{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px;text-align:center}
.bp-ph small{font-size:12px;line-height:1.35;color:var(--sub,#6B7280)}
.bp-file{font:500 11px/1.3 ui-monospace,monospace;color:var(--sub,#6B7280);text-align:center;margin-top:6px;word-break:break-all}
.bp-pr-steps{margin:10px 0 0;padding-left:22px;font-size:15px;line-height:1.45}.bp-pr-steps li{margin-top:4px}
.bp-pr-row{font-size:14px;line-height:1.4;margin-top:6px}.bp-pr-row b{font-weight:600}
.bp-pr-h{font:700 13px/1.3 var(--font,system-ui);letter-spacing:.04em;text-transform:uppercase;color:var(--sub,#6B7280);margin-top:18px}
details.bp-pr-more>summary{cursor:pointer;list-style:none;font-weight:600;font-size:16px;padding:14px 16px;border-radius:16px;background:var(--surface,#fff);margin-top:14px}
details.bp-pr-more>summary::-webkit-details-marker{display:none}`;
const style = () => { if (typeof document === 'undefined' || document.getElementById('bp-pr-css')) return '';
  const el = document.createElement('style'); el.id = 'bp-pr-css'; el.textContent = CSS; document.head.appendChild(el); return ''; };

function slot(id, card, files) {
  const anim = hasMotion(id), land = anim && motionSize(id)[0] > motionSize(id)[1];
  const ph = anim ? `<div data-motion="${esc(id)}"></div>`
    : `<div style="font-size:44px;line-height:1">${card.type === 'massage' ? '🎾' : card.type === 'stretch' ? '🧘' : '💪'}</div><small>Видео скоро.<br>Пока по шагам ниже.</small>`;
  return `<div class="bp-v${land ? ' land' : ''}" data-vid="${esc(id)}"><div class="bp-ph${anim ? ' anim' : ''}">${ph}</div>
    <video data-src="${esc(videoSrc(id, card))}" data-poster="${esc(posterSrc(id, card))}" muted loop playsinline preload="none" aria-label="Видео: ${esc(card.title)}"></video></div>
    ${files ? `<div class="bp-file" data-vfile="${esc(id)}">${esc(videoSrc(id, card))} · ${land ? 'горизонтально 16:9' : 'вертикально 3:4'} · <span>проверяю…</span></div>` : ''}`;
}
/** Карточка упражнения: что делаем, видео, зачем вам (с цифрой), 3 шага, дозировка со стороной, ощущение, ошибка, стоп-сигнал. */
export function cardHtml(id, card, { side = null, fact = null, files = false } = {}) {
  const [kind, col] = KIND[card.type] || KIND.strength;
  return `<div class="bp-pr-card"><div class="row" style="display:flex;justify-content:space-between;gap:10px;align-items:center"><span class="bp-pr-kind" style="background:${col}">${kind}</span></div>
    <div style="font-size:19px;font-weight:700;line-height:1.25;margin-top:10px">${esc(card.title)}</div>
    <div style="font-size:15px;font-weight:600;margin-top:4px">${esc(doseText(card, side))}</div>
    ${slot(id, card, files)}
    <div class="bp-pr-row" style="margin-top:12px"><b>Зачем вам:</b> ${fact && fact.text ? `у вас ${esc(fact.text)}. ` : ''}${esc(card.why)}</div>
    <ol class="bp-pr-steps">${(card.steps || []).slice(0, 3).map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <div class="bp-pr-row"><b>Почувствуете:</b> ${esc(card.feel)}</div>
    <div class="bp-pr-row"><b>Частая ошибка:</b> ${esc(card.mistake)}</div>
    <div class="bp-pr-row" style="color:#DC2626"><b>Стоп, если:</b> ${esc(card.stop.replace(/\.$/, '').toLowerCase())}.</div></div>`;
}
const SIDE_NOTE = { RIGHT: 'справа', LEFT: 'слева' };
export function pairHtml(p, n, t = T, { files = false } = {}) { style();
  const z = p.zone, fact = p.fact, relaxT = z.antagonist ? `Расслабить: ${z.antagonist}` : 'Расслабить';
  return `<div style="margin-top:16px"><div style="font-size:21px;font-weight:800;line-height:1.2">${n ? `Пара ${n}. ` : ''}${esc(z.title)}</div>
    <div class="sub" style="font-size:15px;line-height:1.45;margin-top:6px">${esc(z.plan)}${p.side ? ` Слабее ${SIDE_NOTE[p.side]}: там делаем больше.` : ''}</div>
    <div class="bp-pr-h">Шаг 1. ${esc(relaxT)}</div>${p.relax.map(id => cardHtml(id, t.cards[id], { side: p.side, fact, files })).join('')}
    ${p.strengthen ? `<div class="bp-pr-h">Шаг 2. Укрепить: ${esc(z.title.toLowerCase())}</div>${cardHtml(p.strengthen, t.cards[p.strengthen], { side: p.side, fact, files })}` : ''}</div>`;
}
/** Блок «Ваша тренировка на сегодня»: главная пара открыта, вторая под «Есть ещё 5 минут?». */
export function pairsSection(list, { day = 0, t = T } = {}) {
  const today = todayPairs(list, day); if (!today.length || !t) return '';
  const r = t.rules || {};
  return `${style()}<div class="eyebrow" style="margin-top:22px">Ваша тренировка на сегодня · около ${r.minutes || 10} минут</div>
    <h2 style="font-size:24px;line-height:1.2;margin-top:6px">Сначала расслабляем, потом укрепляем</h2>
    <p class="sub" style="font-size:15px;line-height:1.45;margin-top:6px">Понадобится: ${esc(r.equipment || 'пол, стена, теннисный мяч, полотенце')}. Одна пара в день, если есть время, две.</p>
    ${pairHtml(today[0], 0, t)}
    ${today[1] ? `<details class="bp-pr-more"><summary>Есть ещё 5 минут? Вторая пара: ${esc(today[1].zone.title.toLowerCase())}</summary>${pairHtml(today[1], 0, t)}</details>` : ''}`;
}
/** Видео грузится, только когда карточка рядом с экраном; нет файла — остается анимация. Тап ставит на паузу. */
export function wireVideos(host) {
  if (!host || typeof document === 'undefined') return;
  // анимации стоят, пока видео нет; каждая рисует кадры, только когда на экране
  host.querySelectorAll('[data-motion]').forEach(m => { if (!m._stop) m._stop = mountMotion(m, m.dataset.motion); });
  const vids = [...host.querySelectorAll('.bp-v video[data-src]')];
  const mark = (id, txt) => host.querySelectorAll(`[data-vfile="${id}"] span`).forEach(s => { s.textContent = txt; });
  const start = v => { if (v.dataset.on) return v.paused && !v.dataset.user && v.play().catch(() => {}); v.dataset.on = '1';
    const box = v.closest('.bp-v'), id = box.dataset.vid;
    v.addEventListener('loadeddata', () => { box.classList.add('has'); mark(id, 'видео есть'); const m = box.querySelector('[data-motion]'); if (m && m._stop) m._stop(); v.play().catch(() => {}); }, { once: true });
    v.addEventListener('error', () => { box.classList.add('nov'); mark(id, 'файла нет, показана анимация'); }, { once: true });
    v.poster = v.dataset.poster; v.src = v.dataset.src; v.load(); };
  for (const v of vids) v.closest('.bp-v').addEventListener('click', () => { if (!v.dataset.on) return; if (v.paused) { delete v.dataset.user; v.play().catch(() => {}); } else { v.dataset.user = '1'; v.pause(); } });
  if (!('IntersectionObserver' in window)) { vids.forEach(start); return; }
  const io = new IntersectionObserver(es => { for (const e of es) { const v = e.target.querySelector('video'); if (e.isIntersecting) start(v); else if (v.dataset.on) v.pause(); } }, { rootMargin: '200px 0px' });
  vids.forEach(v => io.observe(v.closest('.bp-v')));
}
