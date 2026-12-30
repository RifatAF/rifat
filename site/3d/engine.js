// Фигура из точек на чистом WebGL2, без библиотек. Единица 10 см, y вверх, лицо смотрит в +z.
export const v3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, t) => a.map((x, i) => x + (b[i] - x) * t),
};
const bytes = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };

export function decodeMesh(m) {
  const p = bytes(m.p, Uint16Array), n = bytes(m.nr, Int8Array);
  const P = new Float32Array(m.n * 3), N = new Float32Array(m.n * 3);
  for (let i = 0; i < m.n; i++) for (let k = 0; k < 3; k++) { P[i * 3 + k] = p[i * 3 + k] * m.sc + m.lo[k]; N[i * 3 + k] = n[i * 3 + k] / 127; }
  return { n: m.n, P, N, si: bytes(m.si, Uint8Array), sw: bytes(m.sw, Uint8Array), ix: bytes(m.ix, Uint16Array) };
}

/* Точки: режем тело горизонтальными срезами через dy и ставим точку каждые ds вдоль контура. */
export function sliceDots(g, dy, ds) {
  const planes = new Map(), Y = i => g.P[i * 3 + 1];
  for (let t = 0; t < g.ix.length; t += 3) {
    const a = [g.ix[t], g.ix[t + 1], g.ix[t + 2]], lo = Math.min(Y(a[0]), Y(a[1]), Y(a[2])), hi = Math.max(Y(a[0]), Y(a[1]), Y(a[2]));
    for (let k = Math.ceil(lo / dy); k * dy <= hi; k++) {
      const h = k * dy + 1e-5, e = [];
      for (let j = 0; j < 3; j++) { const A = a[j], B = a[(j + 1) % 3]; if ((Y(A) < h) !== (Y(B) < h)) e.push(A < B ? [A, B, (h - Y(A)) / (Y(B) - Y(A))] : [B, A, (h - Y(B)) / (Y(A) - Y(B))]); }
      if (e.length !== 2) continue;
      let M = planes.get(k); if (!M) planes.set(k, M = new Map());
      const q = e.map(x => x[0] * 65536 + x[1]);
      for (const i of [0, 1]) { let r = M.get(q[i]); if (!r) M.set(q[i], r = { e: e[i], nb: [] }); r.nb.push(q[1 - i]); }
    }
  }
  const out = [], at = e => [0, 1, 2].map(c => g.P[e[0] * 3 + c] * (1 - e[2]) + g.P[e[1] * 3 + c] * e[2]);
  for (const [k, M] of planes) {
    const seen = new Set();
    for (const s of M.keys()) {
      if (seen.has(s)) continue;
      let c = s, left = k & 1 ? ds / 2 : 0, prev = null;
      while (c !== undefined) {
        seen.add(c); const r = M.get(c), p = at(r.e);
        if (prev) { const L = Math.hypot(...v3.sub(p, prev.p)); let o = 0; while (L - o > left) { o += left; left = ds; out.push([prev.e, r.e, o / L]); } left -= L - o; }
        prev = { p, e: r.e }; c = r.nb.find(x => !seen.has(x));
      }
    }
  }
  const n = out.length, R = { n, P: new Float32Array(n * 3), N: new Float32Array(n * 3), si: new Uint8Array(n * 4), sw: new Uint8Array(n * 4) };
  out.forEach(([a, b, t], i) => {
    const w = {};
    for (const [vx, u] of [[a[0], (1 - t) * (1 - a[2])], [a[1], (1 - t) * a[2]], [b[0], t * (1 - b[2])], [b[1], t * b[2]]]) {
      for (let c = 0; c < 3; c++) { R.P[i * 3 + c] += g.P[vx * 3 + c] * u; R.N[i * 3 + c] += g.N[vx * 3 + c] * u; }
      for (let q = 0; q < 4; q++) { const W = g.sw[vx * 4 + q]; if (W) { const b = g.si[vx * 4 + q]; w[b] = (w[b] || 0) + W * u; } }
    }
    const o = Object.entries(w).sort((x, y) => y[1] - x[1]).slice(0, 4), s = o.reduce((x, y) => x + y[1], 0);
    o.forEach(([bn, W], q) => { R.si[i * 4 + q] = +bn; R.sw[i * 4 + q] = Math.round(W / s * 255); });
  });
  return R;
}

/* ---- скелет: локальные повороты → мир, стопы стоят там, где сказано ---- */
export function solve(rig, q, foot, W) {
  const { parent: par, off, fl, fr } = rig, wq = W.q, wp = W.p;
  for (let i = 0; i < par.length; i++) {
    const k = par[i], a = i * 4, x = q[a], y = q[a + 1], z = q[a + 2], w = q[a + 3];
    if (k < 0) { wq[a] = x; wq[a + 1] = y; wq[a + 2] = z; wq[a + 3] = w; wp[i * 3] = wp[i * 3 + 1] = wp[i * 3 + 2] = 0; continue; }
    const p = k * 4, X = wq[p], Y = wq[p + 1], Z = wq[p + 2], U = wq[p + 3];
    wq[a] = U * x + X * w + Y * z - Z * y; wq[a + 1] = U * y - X * z + Y * w + Z * x; wq[a + 2] = U * z + X * y - Y * x + Z * w; wq[a + 3] = U * w - X * x - Y * y - Z * z;
    const ox = off[i * 3], oy = off[i * 3 + 1], oz = off[i * 3 + 2], tx = 2 * (Y * oz - Z * oy), ty = 2 * (Z * ox - X * oz), tz = 2 * (X * oy - Y * ox);
    wp[i * 3] = wp[k * 3] + ox + U * tx + Y * tz - Z * ty; wp[i * 3 + 1] = wp[k * 3 + 1] + oy + U * ty + Z * tx - X * tz; wp[i * 3 + 2] = wp[k * 3 + 2] + oz + U * tz + X * ty - Y * tx;
  }
  const d = [0, 1, 2].map(c => foot[c] - (wp[fl * 3 + c] + wp[fr * 3 + c]) / 2);
  for (let i = 0; i < par.length; i++) for (let c = 0; c < 3; c++) wp[i * 3 + c] += d[c];
  return W;
}
export function makeRig(body) {
  const n = body.parent.length, off = new Float32Array(n * 3), id = Object.fromEntries(body.bones.map((b, i) => [b, i]));
  body.parent.forEach((k, i) => { if (k >= 0) for (let c = 0; c < 3; c++) off[i * 3 + c] = body.heads[i][c] - body.heads[k][c]; });
  const rig = { n, parent: body.parent, off, id, fl: id['foot.L'], fr: id['foot.R'], heads: body.heads };
  rig.world = () => ({ q: new Float32Array(n * 4), p: new Float32Array(n * 3) });
  /* для каждой запечённой позы: повороты и середина между стопами */
  rig.clips = {};
  for (const [name, F] of Object.entries(body.poses)) rig.clips[name] = F.map(f => {
    const q = Float32Array.from(f.q, x => x / 10000), W = solve(rig, q, [0, 0, 0], rig.world()), r = f.r;
    const d = [0, 1, 2].map(c => r[c] - W.p[c]); return { q, foot: d };
  });
  return rig;
}
export const boneAt = (rig, W, bone, o = [0, 0, 0]) => {
  const i = rig.id[bone], x = W.q[i * 4], y = W.q[i * 4 + 1], z = W.q[i * 4 + 2], w = W.q[i * 4 + 3];
  const t = v3.mul(v3.cross([x, y, z], o), 2), r = v3.add(v3.add(o, v3.mul(t, w)), v3.cross([x, y, z], t));
  return [W.p[i * 3] + r[0], W.p[i * 3 + 1] + r[1], W.p[i * 3 + 2] + r[2]];
};
export function curve(P, n) {
  const o = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) * (P.length - 1), k = Math.min(P.length - 2, Math.floor(t)), u = t - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)];
    o.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u)));
  }
  return o;
}

/* ---- камера: up = сколько единиц в одном пикселе, cx, cy = куда на экране попадает цель ---- */
export function camera(c, W, H) {
  const ce = Math.cos(c.el), dir = [Math.sin(c.az) * ce, Math.sin(c.el), Math.cos(c.az) * ce], eye = v3.add(c.tg, v3.mul(dir, c.d));
  const z = dir, x = v3.norm(v3.cross([0, 1, 0], z)), y = v3.cross(z, x), f = 2 * c.d / (c.up * H), asp = W / H, n = 1, F = 260, A = (F + n) / (n - F), B = 2 * F * n / (n - F);
  const sx = c.cx / W * 2 - 1, sy = 1 - c.cy / H * 2;
  const V = [[...x, -v3.dot(x, eye)], [...y, -v3.dot(y, eye)], [...z, -v3.dot(z, eye)], [0, 0, 0, 1]], P = [[f / asp, 0, -sx, 0], [0, f, -sy, 0], [0, 0, A, B], [0, 0, -1, 0]], M = new Float32Array(16);
  for (let q = 0; q < 4; q++) for (let r = 0; r < 4; r++) M[q * 4 + r] = P[r][0] * V[0][q] + P[r][1] * V[1][q] + P[r][2] * V[2][q] + P[r][3] * V[3][q];
  return { M, eye, x, y, z, f, W, H };
}
export const project = (cam, p) => { const M = cam.M, w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15]; return [((M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]) / w * .5 + .5) * cam.W, (.5 - (M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13]) / w * .5) * cam.H]; };

/* ---- шейдеры ---- */
const HEAD = '#version 300 es\nprecision highp float;\n';
const HEAT = `uniform vec4 hp[3];uniform vec4 hc[3];
vec4 heat(vec3 r){vec4 s=vec4(0);for(int i=0;i<3;i++){float d=length((r-hp[i].xyz)*vec3(.8,1.,.8))/max(hp[i].w,.01),g=exp(-d*d*1.6)*hc[i].w;s.rgb+=hc[i].rgb*g;s.a+=g;}if(s.a>0.)s.rgb/=s.a;s.a=min(s.a,1.);return s;}
`;
const SKIN = `uniform vec4 bq[34];uniform vec3 bp[34];uniform vec3 br[34];uniform mat4 VP;uniform vec3 eye;in vec3 P;in vec3 N;in vec4 si;in vec4 sw;out vec3 vN;out vec3 vV;
vec3 qr(vec4 q,vec3 p){vec3 t=2.*cross(q.xyz,p);return p+q.w*t+cross(q.xyz,t);}
vec3 skin(){vec3 o=vec3(0),n=vec3(0);for(int k=0;k<4;k++){float w=sw[k];if(w<=0.)continue;int b=int(si[k]+.5);o+=w*(qr(bq[b],P-br[b])+bp[b]);n+=w*qr(bq[b],N);}vN=normalize(n);vV=normalize(eye-o);return o;}
`;
const VS_BODY = HEAD + SKIN + HEAT + 'out vec4 vH;void main(){gl_Position=VP*vec4(skin(),1);vH=heat(P);}';
const FS_BODY = HEAD + `in vec3 vN;in vec3 vV;in vec4 vH;out vec4 C;uniform float light;uniform vec3 rimA,rimB,base,side,ld;
void main(){vec3 n=normalize(vN);float f=1.-max(dot(n,normalize(vV)),0.);vec4 h=vH;
 vec3 rim=mix(rimB,rimA,smoothstep(.25,.75,dot(n,side)*.5+.5));
 vec3 dk=base+rim*(pow(f,3.2)*1.15+pow(f,1.4)*.10)+h.rgb*h.a*(.30+.5*f);
 float d=dot(n,ld)*.5+.5;vec3 lt=mix(vec3(.50,.63,.67),vec3(.985,.995,1.),smoothstep(.08,.92,d));lt=mix(lt,vec3(.36,.52,.57),pow(f,3.)*.55);lt=mix(lt,h.rgb*(.62+.5*d),h.a*.8);
 C=vec4(mix(dk,lt,light),1.);}`;
const VS_DOT = HEAD + SKIN + HEAT + `uniform float ps,light;uniform vec3 dotc;out vec4 col;
void main(){vec3 o=skin()+vN*.012;gl_Position=VP*vec4(o,1);gl_Position.z-=.0006*gl_Position.w;float f=1.-max(dot(vN,vV),0.);vec4 h=heat(P);
 float a=mix(.34+.5*f,.20+.25*f,light)*smoothstep(1.,.86,f);col=vec4(mix(dotc,mix(h.rgb*1.25+.1,h.rgb*.45,light),smoothstep(0.,.5,h.a)),clamp(a+h.a*.7,0.,1.));gl_PointSize=ps/gl_Position.w*(1.+h.a*.7);}`;
const FS_DOT = HEAD + 'in vec4 col;out vec4 C;void main(){float d=length(gl_PointCoord-.5)*2.,a=smoothstep(1.,.55,d)*col.a;C=vec4(col.rgb*a,a);}';
const VS_PT = HEAD + 'uniform mat4 VP;uniform float ps;in vec4 A;in vec4 B;out vec4 c;void main(){gl_Position=VP*vec4(A.xyz,1);gl_PointSize=max(1.,A.w*ps/gl_Position.w);c=B;}';
const FS_PT = HEAD + 'in vec4 c;out vec4 C;uniform float soft;void main(){float d=length(gl_PointCoord-.5)*2.,a=soft>.5?pow(max(0.,1.-d),2.2):smoothstep(1.,.7,d);a*=c.a;C=vec4(c.rgb*a,soft>.5?0.:a);}';
const VS_LN = HEAD + 'uniform mat4 VP;in vec3 A;void main(){gl_Position=VP*vec4(A,1);}';
const FS_LN = HEAD + 'uniform vec4 c;out vec4 C;void main(){C=vec4(c.rgb*c.a,c.a);}';

export function createEngine(gl, body, opt = {}) {
  const prog = (a, b) => {
    const p = gl.createProgram(), u = {};
    for (const [t, s] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    return { p, u: n => u[n] === undefined ? u[n] = gl.getUniformLocation(p, n) : u[n], a: n => gl.getAttribLocation(p, n) };
  };
  const rig = makeRig(body), mesh = decodeMesh(body.mesh), dots = sliceDots(mesh, opt.step || .14, opt.step || .14);
  const pBody = prog(VS_BODY, FS_BODY), pDot = prog(VS_DOT, FS_DOT), pPt = prog(VS_PT, FS_PT), pLn = prog(VS_LN, FS_LN);
  const vao = (P, d, ix) => {
    const a = gl.createVertexArray(); gl.bindVertexArray(a);
    for (const [n, arr, s, t, nm] of [['P', d.P, 3, gl.FLOAT, false], ['N', d.N, 3, gl.FLOAT, false], ['si', d.si, 4, gl.UNSIGNED_BYTE, false], ['sw', d.sw, 4, gl.UNSIGNED_BYTE, true]]) {
      const l = P.a(n); if (l < 0) continue; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, t, nm, 0, 0);
    }
    if (ix) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); }
    gl.bindVertexArray(null); return a;
  };
  const vBody = vao(pBody, mesh, mesh.ix), vDot = vao(pDot, dots), buf = gl.createBuffer(), vPt = gl.createVertexArray(), vLn = gl.createVertexArray(), heads = new Float32Array(rig.heads.flat());
  const hp = new Float32Array(12), hc = new Float32Array(12);
  const common = (P, o) => {
    gl.useProgram(P.p); gl.uniformMatrix4fv(P.u('VP'), false, o.cam.M); gl.uniform3fv(P.u('eye'), o.cam.eye); gl.uniform4fv(P.u('bq'), o.world.q); gl.uniform3fv(P.u('bp'), o.world.p); gl.uniform3fv(P.u('br'), heads);
    o.hot.forEach((h, i) => { hp.set(h.p, i * 4); hp[i * 4 + 3] = h.r; hc.set(h.c, i * 4); hc[i * 4 + 3] = h.k; }); gl.uniform4fv(P.u('hp'), hp); gl.uniform4fv(P.u('hc'), hc); gl.uniform1f(P.u('light'), o.light);
  };
  const points = (list, cam, ps, soft) => {
    if (!list || !list.length) return; gl.useProgram(pPt.p); gl.uniformMatrix4fv(pPt.u('VP'), false, cam.M); gl.uniform1f(pPt.u('ps'), ps); gl.uniform1f(pPt.u('soft'), soft ? 1 : 0); gl.bindVertexArray(vPt); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, list instanceof Float32Array ? list : new Float32Array(list), gl.DYNAMIC_DRAW); for (const [n, o] of [['A', 0], ['B', 16]]) { const l = pPt.a(n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); } gl.drawArrays(gl.POINTS, 0, list.length / 8);
  };
  const lines = (arr, cam, c) => { gl.useProgram(pLn.p); gl.uniformMatrix4fv(pLn.u('VP'), false, cam.M); gl.uniform4fv(pLn.u('c'), c); gl.bindVertexArray(vLn); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW); const l = pLn.a('A'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.LINES, 0, arr.length / 3); };
  /* o: cam, world, hot[3], light, dpr, списки точек: floor, glow, halo, chain (по 8 чисел), lines [{l,c}] */
  const draw = o => {
    const { cam } = o, W = Math.round(cam.W * o.dpr), H = Math.round(cam.H * o.dpr), ps = cam.f * H;
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); points(o.floor, cam, ps * .5, false);
    gl.depthMask(true); (o.lines || []).forEach(b => b.c[3] > .01 && lines(b.l, cam, b.c));
    common(pBody, o); gl.uniform3f(pBody.u('rimA'), .12, .75, .95); gl.uniform3f(pBody.u('rimB'), .03, .32, .45); gl.uniform3f(pBody.u('base'), .012, .05, .065); gl.uniform3fv(pBody.u('side'), v3.mul(cam.x, -1)); gl.uniform3fv(pBody.u('ld'), v3.norm(v3.add(v3.add(v3.mul(cam.x, -.45), [0, .75, 0]), v3.mul(cam.z, .6))));
    gl.bindVertexArray(vBody); gl.enable(gl.CULL_FACE); gl.drawElements(gl.TRIANGLES, mesh.ix.length, gl.UNSIGNED_SHORT, 0); gl.disable(gl.CULL_FACE);
    gl.depthMask(false); common(pDot, o); gl.uniform1f(pDot.u('ps'), ps * .036 * .5 * 2); gl.uniform3fv(pDot.u('dotc'), v3.mix([.62, .93, 1], [.05, .36, .44], o.light)); gl.bindVertexArray(vDot); gl.drawArrays(gl.POINTS, 0, dots.n);
    gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE); points(o.halo, cam, ps * .5, true); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); points(o.chain, cam, ps * .5, false); gl.depthMask(true);
  };
  return { rig, dots: dots.n, draw };
}
