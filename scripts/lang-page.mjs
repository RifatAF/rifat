// /en и /ja: тот же index.html с заголовком, описанием и адресом на своем языке (27.12.2026). Собираются в public/ из scripts/fetch-assets.mjs.
// Содержание не дублируется: тексты экранов переводит js/i18n.js по словарю data/i18n/<язык>.json.
const O = 'https://bodypassport.app';
import { readFileSync } from 'node:fs';
import { makeTr } from '../js/i18n-core.js';
export const trOf = l => makeTr(JSON.parse(readFileSync(new URL(`../data/i18n/${l}.json`, import.meta.url), 'utf8')), l);
export const HEAD = {
  en: { title: 'BodyPassport: a free 4-week home program for your posture', desc: 'Free home program: a posture check from 4 photos, 12 voice-guided sessions of up to 10 minutes, and a repeat check after 4 weeks. No card, no sign-up. Your photos stay on your phone.', ogt: '12 short sessions built around your posture', ogd: 'A 4-photo posture check, a 4-week home program and a repeat check. Free, no sign-up.', app: 'Posture check from 4 photos and a 4-week home program' },
  ja: { title: 'BodyPassport｜姿勢を写真でチェックする無料の4週間ホームプログラム', desc: '写真4枚の姿勢チェック、音声ガイドつき10分以内のエクササイズ12回、4週間後の再チェック。無料、カード・会員登録は不要。写真はスマホの外に送られません。', ogt: '今の姿勢に合わせた、短いエクササイズ12回', ogd: '写真4枚の姿勢チェックと、自宅でできる4週間プログラム。無料・登録不要。', app: '写真4枚の姿勢チェックと4週間のホームプログラム' } };
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
export function langPage(html, l) { const h = HEAD[l], one = (re, x) => { if (!re.test(html)) throw new Error(`${l}.html: в index.html нет ${re}`); html = html.replace(re, () => x); };
  one(/<html lang="ru"/, `<html lang="${l}"`); one(/<title>.*?<\/title>/s, `<title>${esc(h.title)}</title>`); one(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(h.desc)}">`);
  one(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(h.ogt)}">`); one(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(h.ogd)}">`);
  one(/<meta property="og:url"[^>]*?>/, `<meta property="og:url" content="${O}/${l}">`); one(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${O}/${l}">`); one(/<link rel="manifest"[^>]*>/, `<link rel="manifest" href="manifest-${l}.webmanifest">`);
  one(/<script type="application\/ld\+json">.*?<\/script>/s, `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'BodyPassport', url: `${O}/${l}`, applicationCategory: 'HealthApplication', operatingSystem: 'Web, iOS, Android', inLanguage: l, description: h.desc, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } })}</script>`);
  const tr = trOf(l), seo = html.match(/<main class="seo">.*?<\/main>/s)[0].replace(/href="\/(privacy|terms)"/g, `href="/$1-${l}"`).replace(/>([^<>]*[А-Яа-яЁё][^<>]*)</g, (_, x) => { const r = tr(x); if (r === null) throw new Error(`${l}: нет перевода «${x}»`); return '>' + r + '<'; });
  one(/<main class="seo">.*?<\/main>/s, seo); one(/<noscript><p[^>]*>.*?<\/p><\/noscript>/s, `<noscript><p style="padding:24px">${tr('Включите JavaScript или откройте ссылку в Chrome или Safari.')}</p></noscript>`);
  one(/img\/og-home\.jpg/, 'video/glute_bridge.jpg'); return html.replace('<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">', ''); }
/** Иконка на экране телефона открывает тот же язык: на iPhone память иконки пустая, и без этого человек увидел бы русский. */
export const langManifest = (json, l) => JSON.stringify({ ...JSON.parse(json), id: '/' + l, start_url: '/' + l, lang: l, description: HEAD[l].app });
