// Каталог пар для проверки и съемки: ?pairs=all (или ?pairs=neck,glutes). Все 5 зон, все карточки, у каждого окна видео имя файла
// и есть ли он на сайте. Клиенту не показывается: ссылка только для Рифата.
import { go, esc } from './app.js';
import { loadPairs, pairHtml, wireVideos, videoSrc, pickPairs, pairsSection } from './pairs.js';

const SAMPLE = { headForward: '12°', shoulderShift: '3 см', hipShift: '2,5 см', pelvicTilt: '3°', kneeR: '8°', kneeL: '8°' };
export async function pairsCatalog(sel = 'all') {
  if (sel === 'demo') return pairsDemo();
  const t = await loadPairs(), want = String(sel || 'all').split(',');
  const zs = want.includes('all') ? t.zones : t.zones.filter(z => want.includes(z.id));
  const list = zs.map(zone => { const f = (zone.facts || [])[0];
    return { zone, side: null, fact: { text: f ? f.text.replace('{n}', SAMPLE[f.key] || '…') : zone.factGeneric }, relax: zone.relax.filter(id => t.cards[id]), strengthen: t.cards[zone.strengthen] ? zone.strengthen : null }; });
  const ids = [...new Set(zs.flatMap(z => [...z.relax, z.strengthen]))].filter(id => t.cards[id]);
  const nm = id => esc(t.cards[id].title);
  go(`<div class="scr fade" style="padding-bottom:80px"><div class="pad" id="pcat" style="padding-top:calc(env(safe-area-inset-top) + 16px)">
    <div class="eyebrow">Каталог пар · ${esc(t.version || '')}</div>
    <h1 style="margin-top:8px">Пары упражнений</h1>
    <p class="sub" style="font-size:15px;line-height:1.45;margin-top:6px">Правило: анализ нашел слабую зону → сначала расслабляем антагонист (мяч 60 с и растяжка), потом укрепляем слабую зону. Одна пара в день, максимум две. Тексты и таблица: data/pairs.json. В примерах цифра клиента условная.</p>
    <div class="card" style="margin-top:14px;overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px;line-height:1.35">
      <tr style="text-align:left"><th style="padding:6px 6px 6px 0">Слабая зона</th><th style="padding:6px">Антагонист</th><th style="padding:6px">Расслабить</th><th style="padding:6px 0 6px 6px">Укрепить</th></tr>
      ${zs.map(z => `<tr style="border-top:1px solid var(--line,#E5E7EB);vertical-align:top"><td style="padding:6px 6px 6px 0"><b>${esc(z.title)}</b></td><td style="padding:6px">${esc(z.antagonist)}</td><td style="padding:6px">${z.relax.map(nm).join(', ')}</td><td style="padding:6px 0 6px 6px">${nm(z.strengthen)}</td></tr>`).join('')}</table></div>
    <div class="card" style="margin-top:12px"><b style="font-size:16px">Ролики: ${ids.length}</b>
      <div class="sub" style="font-size:13px;line-height:1.4;margin-top:4px">Стоя и сидя вертикально 3:4, лежа горизонтально 16:9; 6–10 секунд, без звука. Файл видео и картинка-постер с тем же именем в папке video. Сейчас в каждом окне ролик с 3D-моделью, свой снятый ролик кладется тем же именем. Инструкция: docs/exercise_videos.md.</div>
      <ol style="margin:8px 0 0;padding-left:20px;font-size:13px;line-height:1.5">${ids.map(id => `<li>${nm(id)}: <span style="font-family:ui-monospace,monospace">${esc(videoSrc(id, t.cards[id]))}</span></li>`).join('')}</ol></div>
    ${list.map((p, i) => pairHtml(p, i + 1, t, { files: true })).join('')}</div></div>`);
  wireVideos(document.querySelector('#pcat'));
}
/** ?pairs=demo: как блок выглядит под отчетом быстрого теста, на примере клиента из data/demo-quick.json (последний тест). */
async function pairsDemo() {
  const [t, d] = await Promise.all([loadPairs(), fetch('data/demo-quick.json').then(r => r.json())]), a = d.tests[d.tests.length - 1].a.quick, list = pickPairs(a.zones, a.by, t);
  go(`<div class="scr fade" style="padding-bottom:80px"><div class="pad" id="pcat" style="padding-top:calc(env(safe-area-inset-top) + 16px)">
    <div class="eyebrow">Пример под отчетом · ${esc(d.client.name)}</div>
    <p class="sub" style="font-size:14px;line-height:1.4;margin-top:6px">Найдено пар: ${list.length} (${list.map(p => esc(p.zone.title.toLowerCase())).join(', ')}). Клиент видит первую пару и вторую по желанию.</p>
    ${pairsSection(list, { t })}</div></div>`);
  wireVideos(document.querySelector('#pcat'));
}
