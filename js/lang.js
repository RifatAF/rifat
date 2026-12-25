// Язык посетителя, 24.12.2026. Приложение на русском, гид по упражнениям в 3D есть на английском (/en) и японском (/ja).
// Сами никого не перебрасываем: у многих русскоязычных телефон на английском. Если в списке языков телефона нет русского или соседних, показываем строку с выбором.
const RU = new Set(['ru', 'uk', 'be', 'kk', 'ky', 'uz', 'tg', 'hy', 'az', 'ka', 'mo', 'tt', 'ba']);
/** Языки телефона → 'ru' (строка не нужна), 'ja' или 'en'. */
export function guideLang(list) { const l = (list || []).map(x => String(x).toLowerCase().split('-')[0]).filter(Boolean); return !l.length || l.some(x => RU.has(x)) ? 'ru' : l[0] === 'ja' ? 'ja' : 'en'; }
const T = { en: ['The posture test is in Russian for now. In English: 15 exercises in 3D.', 'Open in English', 'Close'], ja: ['姿勢テストは現在ロシア語のみです。日本語では15種目の3D体操ガイドをご利用いただけます。', '日本語で見る', '閉じる'] };
/** Строка для тех, кто не читает по-русски. Закрыли один раз, больше не показываем. */
export function langBar(host) {
  let off = ''; try { off = localStorage.getItem('bp_lang'); } catch (e) {} const l = guideLang(navigator.languages || [navigator.language]); if (!host || off || l === 'ru') return;
  const d = document.createElement('div'); d.lang = l; d.id = 'langbar'; d.style.cssText = 'display:flex;align-items:center;gap:12px;padding:10px 8px 10px 16px;background:#0B1B3B;color:#fff;font-size:15px;line-height:1.35';
  d.innerHTML = `<span style="flex:1">${T[l][0]} <a href="/${l}" style="color:#fff;font-weight:700;text-decoration:underline;display:inline-block;padding:6px 0">${T[l][1]}</a></span><button type="button" aria-label="${T[l][2]}" style="flex:none;width:44px;height:44px;border:0;background:none;color:#fff;font-size:22px">×</button>`;
  d.querySelector('button').onclick = () => { try { localStorage.setItem('bp_lang', 'ru'); } catch (e) {} d.remove(); }; host.prepend(d);
}
