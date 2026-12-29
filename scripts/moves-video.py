"""Ролики и постеры движений из 3D-модели: python3 scripts/moves-video.py <three-package> [id ...]
three-package: распакованный npm-пакет three 0.160 (npm pack three@0.160.0). Нужны playwright с Chromium и ffmpeg.
Без id снимает все движения из js/moves/home.js, у которых еще нет video/m_<id>.mp4. 800x600, 24 к/с, без звука."""
import base64, http.server, re, subprocess, sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parent.parent; V = Path(sys.argv[1]).resolve(); FPS = 24
PAGE = '''<!doctype html><script type="importmap">{"imports":{"three":"./vendor/three/three.module.js","three/addons/":"./vendor/three/addons/"}}</script><canvas id="c"></canvas><script type="module">
import {createSim} from './js/moves/sim.js';window.S=await createSim(document.getElementById('c'),{base:'data/moves/',capture:true,dpr:1,pad:{x:.9,y:.88}});window.ok=1</script>'''
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, p):
        p = p.split('?')[0]
        if p == '/vendor/three/three.module.js': return str(V / 'build/three.module.js')
        if p.startswith('/vendor/three/addons/'): return str(V / 'examples/jsm' / p[21:])
        return str(R / p.lstrip('/'))
    def do_GET(self):
        if self.path != '/rn.html': return super().do_GET()
        b = PAGE.encode(); self.send_response(200); self.send_header('Content-Type', 'text/html'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
ids = sys.argv[2:] or [i for i in re.findall(r'^([a-z_0-9]+):\{', (R / 'js/moves/home.js').read_text(), re.M) if not (R / f'video/m_{i}.mp4').exists()]
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=s.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = b.new_page()
    g.goto(f'http://127.0.0.1:{s.server_port}/rn.html'); g.wait_for_function('window.ok', timeout=180000)
    for i in ids:
        t0 = time.time(); T, hold = g.evaluate("i=>{S.size(800,600);S.load(i);S.viewNow(Object.keys(S.views)[0]);let t=0,h=null;for(const s of S.ctx.ex.seq){t+=s.d;if(h===null&&s.to===1)h=t+.2}return[S.total,h??S.total/2]}", i)
        shot = lambda t: base64.b64decode(g.evaluate("t=>{S.seek(t);return document.getElementById('c').toDataURL('image/jpeg',.94)}", t).split(',')[1])
        tmp = R / f'video/tmp_{i}.mp4'
        f = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '24', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', str(tmp)], stdin=subprocess.PIPE)
        N = round(T * FPS)
        for k in range(N): f.stdin.write(shot(k / N))
        f.stdin.close(); f.wait(); tmp.rename(R / f'video/m_{i}.mp4')
        (R / f'video/m_{i}.jpg').write_bytes(shot(min(.999, hold / T))); print(i, N, round(time.time() - t0), flush=True)
    b.close()
