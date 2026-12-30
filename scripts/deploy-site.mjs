// Сайт rifataiupov.com: все файлы из site/ (страницы, 3D в site/3d/), картинки берутся с живого сайта по списку site/assets.txt (в открытый репозиторий фото клиентов не кладем).
// Собирает site-dist/ и site-dist.json для wrangler. Любая нехватка файла останавливает выкладку, живой сайт при этом не меняется.
import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
const ORIGIN = 'https://rifataiupov.com', NAME = 'lingering-recipe-48b1', OUT = 'site-dist';
await rm(OUT, { recursive: true, force: true }); await mkdir(OUT, { recursive: true });
await cp('site', OUT, { recursive: true, filter: f => !f.endsWith('assets.txt') }); for (const f of ['index.html', 'second.html']) await readFile(`${OUT}/${f}`);
const list = (await readFile('site/assets.txt', 'utf8')).split('\n').map(x => x.trim()).filter(Boolean);
await Promise.all(list.map(async f => { const r = await fetch(`${ORIGIN}/${f}`); const type = r.headers.get('content-type') || '';
  if (!r.ok || !type.startsWith('image/')) throw new Error(`нет файла ${f}: ${r.status} ${type}`);
  await mkdir(dirname(`${OUT}/${f}`), { recursive: true }); await writeFile(`${OUT}/${f}`, Buffer.from(await r.arrayBuffer())); }));
// адрес *.workers.dev оставляем в том же состоянии, что сейчас: wrangler без явной настройки включил бы его
const cfg = { name: NAME, compatibility_date: '2025-09-01', assets: { directory: OUT } };
if (process.env.CLOUDFLARE_API_TOKEN) { const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/workers/scripts/${NAME}/subdomain`, { headers: { authorization: 'Bearer ' + process.env.CLOUDFLARE_API_TOKEN } });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.result) throw new Error('нет доступа к сайту в Cloudflare: ' + r.status);
  cfg.workers_dev = !!j.result.enabled; cfg.preview_urls = !!j.result.previews_enabled; }
await writeFile('site-dist.json', JSON.stringify(cfg, null, 2)); console.log('файлов:', list.length, '+ site/');
