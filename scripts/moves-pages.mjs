// Собирает en-3d.html и ja-3d.html (с 27.12.2026 на /en и /ja само приложение) из data/moves/*.json: тексты упражнений лежат прямо в странице, чтобы их видели поиск и люди без 3D.
// Запуск после правки текстов: node scripts/moves-pages.mjs. Совпадение страниц с текстами проверяет tests/moves.test.mjs.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const HEAD = {
  en: { title: 'Posture and back exercises in 3D, with common mistakes | BodyPassport', desc: '19 home exercises for the neck, back, glutes, core and knees. Rotate the 3D figure, see which muscles work and what the common mistake looks like. Free, no sign-up.',
    h1: '19 home exercises you can see from every angle', p: 'Turn the figure, switch to “Common mistake”, and compare it with what you do. Free, no sign-up.', all: 'All 19 exercises', open: 'Show in 3D', app: 'Free 4-week posture program with these exercises', font: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif' },
  ja: { title: '姿勢・肩こり・腰のセルフケア体操を3Dで確認｜BodyPassport', desc: '首、肩甲骨まわり、お尻、体幹、ひざまわりの19種目。3Dの体を回して、使う筋肉とよくあるNGを確認できます。無料・登録不要。',
    h1: '自宅でできる19の体操を、3Dで確認', p: '体を回して、いろいろな向きから見られます。「よくあるNG」に切り替えて、ご自身の動きと比べてみてください。無料・登録不要です。', all: '19種目の一覧', open: '3Dで見る', app: 'この体操を使った無料の4週間プログラムへ', font: '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic UI",Meiryo,sans-serif' } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export async function page(lang) {
  const rd = f => readFile(new URL('../' + f, import.meta.url), 'utf8'), t = JSON.parse(await rd(`data/moves/${lang}.json`)), pairs = JSON.parse(await rd('data/pairs.json')), h = HEAD[lang], O = 'https://bodypassport.app';
  // importmap слово в слово как в index.html: его хэш разрешен в Content-Security-Policy (vercel.json)
  const im = (await rd('index.html')).match(/<script type="importmap">.*?<\/script>/)[0];
  const li = [...pairs.zones, ...pairs.extra].map(z => `<section><h3>${esc(t.zones[z.id])}</h3>${[...z.relax, ...[].concat(z.strengthen)].map(id => { const c = t.cards[id];
    return `<article><h4>${esc(c.title)}</h4><p class="d">${esc(t.ui[pairs.cards[id].type])} · ${esc(c.dose)}</p><p>${esc(c.why)}</p><ol>${c.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol><p><b>${esc(t.ui.notthis)}</b> ${esc(c.mistake)}</p><p><b>${esc(t.ui.stop)}</b> ${esc(c.stop)}</p><a href="#${id.replace(/_/g, '-')}" data-id="${id}">${esc(h.open)}</a></article>`; }).join('')}</section>`).join('\n');
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(h.title)}</title><meta name="description" content="${esc(h.desc)}"><meta name="theme-color" content="#4273c0">
<link rel="icon" type="image/png" href="icons/bp7-64.png"><link rel="apple-touch-icon" href="icons/bp7-apple-180.png">
<link rel="canonical" href="${O}/${lang}-3d"><link rel="alternate" hreflang="en" href="${O}/en-3d"><link rel="alternate" hreflang="ja" href="${O}/ja-3d"><link rel="alternate" hreflang="x-default" href="${O}/en-3d">
<meta property="og:type" content="website"><meta property="og:url" content="${O}/${lang}-3d"><meta property="og:title" content="${esc(h.h1)}"><meta property="og:description" content="${esc(h.desc)}"><meta property="og:image" content="${O}/video/glute_bridge.jpg"><meta name="twitter:card" content="summary_large_image">
<style>:root{--font:${h.font}}*{box-sizing:border-box}body{margin:0;font:16px/${lang === 'ja' ? '1.75' : '1.5'} var(--font);color:#0B1B3B;background:#fff;-webkit-text-size-adjust:100%${lang === 'ja' ? ';line-break:strict;word-break:auto-phrase' : ''}}
#m3{min-height:calc(100svh - 44px)}.mz{display:flex;gap:8px;overflow-x:auto;margin:0 -16px;padding:2px 16px;scrollbar-width:none}.mz button{flex:none}.mt{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.m3 .mt button{text-align:left;font-size:14px;line-height:1.3;padding:9px;display:flex;flex-direction:column;gap:3px;justify-content:flex-start}.mt small{font-size:13px;font-weight:500;opacity:.8}
main{max-width:1060px;margin:0 auto;padding:44px 20px 64px}h1{font-size:clamp(28px,6vw,44px);line-height:1.2;letter-spacing:${lang === 'ja' ? '0' : '-.025em'};margin:0;text-wrap:balance}.lead{font-size:18px;max-width:38em;margin:14px 0 0}
h2{font-size:26px;margin:48px 0 0}h3{font-size:20px;margin:34px 0 12px}section{border-top:1px solid #d5dceb;margin-top:26px}article{padding:4px 0 18px}section{display:grid;gap:0 32px;grid-template-columns:repeat(auto-fit,minmax(270px,1fr))}section h3{grid-column:1/-1}
h4{font-size:18px;line-height:1.35;margin:0}article p{margin:8px 0 0}.d{color:#54607a}article ol{margin:8px 0 0;padding-left:22px}a{color:#1d4ed8}article a{display:inline-flex;align-items:center;min-height:44px;font-weight:600}
.lg{display:flex;align-items:center;gap:4px;padding:0 10px 0 16px;font-size:15px}.lg b{flex:1}.lg a,.lg span{display:inline-flex;align-items:center;min-height:44px;padding:0 7px}.lg span{font-weight:700}
footer{border-top:1px solid #d5dceb;margin-top:40px;padding-top:20px;color:#3d4a66}footer p{margin:0 0 12px;max-width:44em}footer nav a{display:inline-flex;align-items:center;min-height:44px;margin-right:22px}</style></head>
<body><nav class="lg" aria-label="${esc(t.ui.langs)}"><b>BodyPassport</b>${[['en', 'English'], ['ja', '日本語']].map(([l, n]) => l === lang ? `<span lang="${l}" aria-current="page">${n}</span>` : `<a href="/${l}-3d" lang="${l}">${n}</a>`).join('')}</nav><div id="m3"></div>
<main><h1>${esc(h.h1)}</h1><p class="lead">${esc(h.p)}</p><p class="lead">${esc(t.ui.need)}</p><p class="lead"><a href="/${lang}">${esc(h.app)}</a></p>
<div id="all"><h2>${esc(h.all)}</h2>
${li}</div>
<footer><p>${esc(t.ui.safety)}</p><p>${esc(t.ui.about)}</p><nav aria-label="${esc(t.ui.langs)}"><a href="/${lang}">${esc(h.app)}</a><a href="/en-3d" lang="en">English</a><a href="/ja-3d" lang="ja">日本語</a></nav></footer></main>
${im}
<script type="module" src="js/moves-page.js"></script>
</body></html>
`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) for (const l of Object.keys(HEAD)) { await writeFile(new URL(`../${l}-3d.html`, import.meta.url), await page(l)); console.log(l + '-3d.html'); }
