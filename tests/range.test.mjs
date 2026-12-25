// Ролики на iPhone: Safari требует ответ 206 с Content-Range.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ranged } from '../worker/range.js';
const get = async () => new Response(new Uint8Array(100).map((_, i) => i), { headers: { 'content-type': 'video/mp4', etag: '"a"', 'content-length': '100' } });
const ask = (range, h = {}) => ranged(new Request('https://x/video/a.mp4', { headers: range ? { range, ...h } : h }), get);
test('части файла', async () => { for (const [q, cr, len, first] of [['bytes=0-1', 'bytes 0-1/100', 2, 0], ['bytes=0-', 'bytes 0-99/100', 100, 0], ['bytes=90-500', 'bytes 90-99/100', 10, 90], ['bytes=-5', 'bytes 95-99/100', 5, 95]]) {
  const r = await ask(q), b = new Uint8Array(await r.arrayBuffer()); assert.equal(r.status, 206); assert.equal(r.headers.get('content-range'), cr); assert.equal(b.length, len); assert.equal(b[0], first); assert.equal(r.headers.get('content-length'), String(len)); assert.equal(r.headers.get('content-type'), 'video/mp4'); } });
test('без Range, чужая версия, мимо файла', async () => { const a = await ask(''); assert.equal(a.status, 200); assert.equal(a.headers.get('accept-ranges'), 'bytes'); assert.equal((await a.arrayBuffer()).byteLength, 100);
  assert.equal((await ask('bytes=0-1', { 'if-range': '"old"' })).status, 200); assert.equal((await ask('bytes=0-1', { 'if-range': '"a"' })).status, 206);
  const x = await ask('bytes=200-'); assert.equal(x.status, 416); assert.equal(x.headers.get('content-range'), 'bytes */100'); });
