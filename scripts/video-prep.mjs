// Ролик упражнения с телефона → файл для приложения: node scripts/video-prep.mjs <исходник> <id карточки> [начало,с] [длина,с]
// id карточки из data/pairs.json (например y_prone). Делает video/<id>.mp4 (как окно карточки: стоя 3:4 720×960, лежа 16:9 1280×720; без звука, H.264, до 10 с,
// быстрый старт в браузере) и постер video/<id>.jpg из середины ролика. Нужен ffmpeg.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync, mkdirSync } from 'node:fs';
import { motionSize } from '../js/exmotion.js';

const [src, id, ss = '0', len = '10'] = process.argv.slice(2);
if (!src || !id) { console.log('Как запустить: node scripts/video-prep.mjs ролик.mp4 y_prone [начало, с] [длина, с]'); process.exit(1); }
const cards = JSON.parse(readFileSync(new URL('../data/pairs.json', import.meta.url), 'utf8')).cards;
if (!cards[id]) { console.log(`Нет карточки «${id}» в data/pairs.json. Есть: ${Object.keys(cards).join(', ')}`); process.exit(1); }
if (!/^\d+(\.\d+)?$/.test(ss) || !/^\d+(\.\d+)?$/.test(len) || +len > 15) { console.log('Начало и длина в секундах, длина до 15'); process.exit(1); }
mkdirSync(new URL('../video/', import.meta.url), { recursive: true });
const out = new URL(`../video/${id}.mp4`, import.meta.url).pathname, jpg = out.replace(/\.mp4$/, '.jpg');
// кадр по центру до формата окна карточки: лишнее обрезается по краям
const [aw, ah] = motionSize(id), land = aw > ah, W = land ? 1280 : 720, H = land ? 720 : 960;
const vf = `crop='min(iw,ih*${W}/${H})':'min(ih,iw*${H}/${W})',scale=${W}:${H},fps=30,format=yuv420p`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', ss, '-t', len, '-i', src, '-an', '-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-movflags', '+faststart', out], { stdio: 'inherit' });
const dur = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).toString().trim();
execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', String(Math.max(0, dur / 2)), '-i', out, '-frames:v', '1', '-q:v', '4', jpg], { stdio: 'inherit' });
const mb = statSync(out).size / 1e6;
console.log(`Готово: video/${id}.mp4 (${dur.toFixed(1)} с, ${mb.toFixed(1)} МБ) и video/${id}.jpg, карточка «${cards[id].title}»${mb > 4 ? '. Больше 4 МБ: укоротите ролик' : ''}`);
