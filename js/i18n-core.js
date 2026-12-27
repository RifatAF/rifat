// Перевод экранов человека на английский и японский, 27.12.2026. Исходник один, русский: словарь data/i18n/<язык>.json переводит готовый текст,
// поэтому содержание, кнопки и ссылки на трех языках всегда одинаковые. Этот файл без DOM: им пользуются страница (js/i18n.js), сборка голоса и тесты.
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'], EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const CYR = /[А-Яа-яЁё]/;
const up = s => s.charAt(0).toUpperCase() + s.slice(1), low = s => s.charAt(0).toLowerCase() + s.slice(1), key = s => String(s).replace(/\s+/g, ' ').trim();
/** Тексты упражнений уже переведены для гида в 3D (data/moves/<язык>.json): берем их оттуда, чтобы одно упражнение везде называлось одинаково. */
export function cardPairs(pairs, moves) { const o = {}; for (const [id, c] of Object.entries(pairs.cards)) { const m = moves.cards[id]; if (!m) continue;
    for (const k of ['title', 'dose', 'why', 'feel', 'mistake', 'stop']) { const a = key(c[k] || ''), b = String(m[k] || ''); if (a && b) { o[a] = b; o[a.replace(/\.$/, '')] ||= b.replace(/[.。]$/, ''); } }
    (c.steps || []).forEach((x, i) => { if (m.steps[i]) { o[key(x)] = m.steps[i]; o[key(x).replace(/\.$/, '')] ||= m.steps[i].replace(/[.。]$/, ''); } }); } return o; }
/** dict: { s: { 'русский': 'перевод' }, p: [['регулярное выражение', 'замена: $1 как есть, {1} с переводом']] }. Возвращает tr(текст) → перевод или null. */
export function makeTr(dict, lang) {
  const S = new Map(Object.entries(dict.s || {}).map(([k, v]) => [key(k), v])), P = (dict.p || []).map(([r, t]) => [new RegExp(r, 'u'), t]), ja = lang === 'ja', dot = ja ? '。' : '.', memo = new Map();
  const all = (l, sep) => { const r = l.map(x => tr(x)); return r.some(x => x === null) ? null : r.join(sep); };
  function find(s) {
    if (!CYR.test(s)) return s; if (S.has(s)) return S.get(s); let m;
    if ((m = s.match(/^(\d{1,2}) ([а-я]+)$/)) && MON.includes(m[2])) { const i = MON.indexOf(m[2]); return ja ? `${i + 1}月${m[1]}日` : `${EN[i]} ${m[1]}`; }
    for (const [re, t] of P) { m = s.match(re); if (!m) continue; let bad = false; const r = t.replace(/\$(\d)|\{(\d)\}/g, (_, a, b) => { if (a) return m[a] ?? ''; const x = tr(m[b] ?? ''); if (x === null) bad = true; return x; }); if (!bad) return r; }
    if (s.includes(' · ')) { const r = all(s.split(' · '), ' · '); if (r !== null) return r; }
    if (/[.:!?…]$/.test(s)) { const r = tr(s.slice(0, -1)), e = s.slice(-1); if (r !== null) return r.replace(/[.。]$/, '') + (ja ? { '.': '。', ':': '：', '!': '！', '?': '？' }[e] || e : e); }
    const c = S.get(up(s)); if (c !== undefined && /^[а-яё]/.test(s)) return ja ? c : low(c);
    if (/[.!?] /.test(s)) { const r = all(s.split(/(?<=[.!?]) /), ja ? '' : ' '); if (r !== null) return r; }
    if (s.includes(', ')) { const r = all(s.split(', '), ja ? '、' : ', '); if (r !== null) return r; }
    return null; }
  function tr(x) { const s = key(x); if (memo.has(s)) return memo.get(s); memo.set(s, null); const r = find(s); memo.set(s, r); if (memo.size > 4000) memo.clear(); return r; }
  return tr;
}
/** Текст для голоса: знак «×» вслух не читается («30秒×2回» → «30秒を2回»). Одно правило для сборки озвучки и для поиска записи. */
export const spoken = (t, lang) => lang === 'ru' ? t : String(t).replace(/<br>/g, ' ').replace(/\s*×\s*/g, lang === 'ja' ? 'を' : ' times ').trim();
