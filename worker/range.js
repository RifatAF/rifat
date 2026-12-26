// Ответ по частям для роликов и озвучки. Safari сначала просит bytes=0-1 и ждет 206 с Content-Range, статика Cloudflare отдает 200 целиком.
// Файлы до 1 МБ, поэтому режем в памяти. Несколько частей сразу и непонятный Range: отдаем файл целиком, это разрешено стандартом.
export async function ranged(request, get) {
  const h = request.headers.get('range'), m = h && /^bytes=(\d*)-(\d*)$/.exec(h.trim());
  if (request.method !== 'GET' || !m || (!m[1] && !m[2])) { const r = await get(request); if (r.status !== 200) return r; const out = new Response(r.body, r); out.headers.set('Accept-Ranges', 'bytes'); return out; }
  const rh = new Headers(request.headers); for (const k of ['range', 'if-range', 'if-none-match', 'if-modified-since']) rh.delete(k);
  const r = await get(new Request(request.url, { headers: rh })); if (r.status !== 200) return r;
  const tag = request.headers.get('if-range'), full = new Response(null, r); full.headers.set('Accept-Ranges', 'bytes');
  if (tag && tag !== r.headers.get('etag')) return new Response(r.body, full);
  const buf = await r.arrayBuffer(), n = buf.byteLength, from = m[1] ? +m[1] : Math.max(0, n - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  full.headers.delete('content-encoding');
  if (from >= n || from > to) { full.headers.set('Content-Range', `bytes */${n}`); full.headers.delete('content-length'); return new Response(null, { status: 416, headers: full.headers }); }
  full.headers.set('Content-Range', `bytes ${from}-${to}/${n}`); full.headers.set('Content-Length', String(to - from + 1));
  return new Response(buf.slice(from, to + 1), { status: 206, headers: full.headers });
}
