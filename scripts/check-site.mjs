// После выкладки: главная совпадает с site/index.html, /second, 3D-файлы и все картинки открываются. До минуты ждем обновления.
import { readFile, readdir } from 'node:fs/promises';
const O = 'https://rifataiupov.com', want = (await readFile('site/index.html', 'utf8')).replace(/<\/body><\/html>\s*$/, '');
const list = (await readFile('site/assets.txt', 'utf8')).split('\n').map(x => x.trim()).filter(Boolean); let bad = [];
const TYPES = { js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/', jpg: 'image/', png: 'image/', svg: 'image/' };
const own = (await readdir('site', { recursive: true })).map(f => f.replaceAll('\\', '/')).filter(f => TYPES[f.split('.').pop()]).map(f => [f, TYPES[f.split('.').pop()]]);
for (let i = 0; i < 12; i++) { bad = []; const h = await fetch(O + '/?c=' + Date.now()).then(r => r.text()).catch(() => ''); if (!h.startsWith(want)) bad.push('главная');
  for (const [p, t] of [['second', 'text/html'], ...own, ...list.map(f => [f, 'image/'])]) { const r = await fetch(`${O}/${p}`).catch(() => null); if (!r || !r.ok || !(r.headers.get('content-type') || '').startsWith(t)) bad.push(p); }
  if (!bad.length) { console.log('живой сайт в порядке'); process.exit(0); } await new Promise(r => setTimeout(r, 5000)); }
console.error('не открылось:', bad.join(', ')); process.exit(1);
