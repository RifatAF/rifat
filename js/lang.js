// Язык посетителя, 24.12.2026. С 27.12.2026 /en и /ja это то же приложение с тем же содержанием (js/i18n.js), гид по упражнениям в 3D на /en-3d и /ja-3d.
import { LANG } from './i18n.js';
// Сами никого не перебрасываем: у многих русскоязычных телефон на английском. Если в списке языков телефона нет русского или соседних, показываем строку с выбором.
const RU = new Set(['ru', 'uk', 'be', 'kk', 'ky', 'uz', 'tg', 'hy', 'az', 'ka', 'mo', 'tt', 'ba']);
/** Языки телефона → 'ru' (строка не нужна), 'ja' или 'en'. */
export function guideLang(list) { const l = (list || []).map(x => String(x).toLowerCase().split('-')[0]).filter(Boolean); return !l.length || l.some(x => RU.has(x)) ? 'ru' : l[0] === 'ja' ? 'ja' : 'en'; }
const T = { en: ['This page is available in English.', 'Open in English', 'Close'], ja: ['このページは日本語でもご覧いただけます。', '日本語で見る', '閉じる'] };
/** Строка для тех, кто не читает по-русски. Закрыли один раз, больше не показываем. */
export function langBar(host) {
  let off = ''; try { off = localStorage.getItem('bp_lang'); } catch (e) {} const l = guideLang(navigator.languages || [navigator.language]); if (!host || off || LANG !== 'ru' || l === 'ru') return;
  const d = document.createElement('div'); d.lang = l; d.id = 'langbar'; d.style.cssText = 'display:flex;align-items:center;gap:12px;padding:10px 8px 10px 16px;background:#0B1B3B;color:#fff;font-size:15px;line-height:1.35';
  d.innerHTML = `<span style="flex:1">${T[l][0]} <a href="/${l}${location.search}" style="color:#fff;font-weight:700;text-decoration:underline;display:inline-block;padding:6px 0">${T[l][1]}</a></span><button type="button" aria-label="${T[l][2]}" style="flex:none;width:44px;height:44px;border:0;background:none;color:#fff;font-size:22px">×</button>`;
  d.querySelector('button').onclick = () => { try { localStorage.setItem('bp_lang', 'ru'); } catch (e) {} d.remove(); }; host.prepend(d);
}
/** Переключатель языка: одна и та же строка наверху на всех трех языках, ведет на тот же экран. q: параметры адреса этого экрана. */
export function langLinks(host, q = '') { if (!host || host.querySelector('.bp-lg')) return; const n = document.createElement('nav'); n.className = 'bp-lg'; n.setAttribute('aria-label', 'Язык'); n.style.cssText = 'display:flex;justify-content:flex-end;gap:2px;padding:calc(env(safe-area-inset-top) + 4px) 12px 0;font-size:15px';
  n.innerHTML = [['ru', 'Русский', '/' + (q ? q + '&' : '?') + 'lang=ru'], ['en', 'English', '/en' + q], ['ja', '日本語', '/ja' + q]].map(([l, t, u]) => l === LANG ? `<span lang="${l}" aria-current="page" style="font-weight:700;padding:10px 8px">${t}</span>` : `<a href="${u}" lang="${l}" style="color:inherit;opacity:.85;padding:10px 8px;text-decoration:none">${t}</a>`).join('');
  const bar = host.querySelector('#langbar'); bar ? bar.after(n) : host.prepend(n); return n; }
