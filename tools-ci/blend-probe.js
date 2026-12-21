// Real-GPU probe: cost of the FIRST draw with globalCompositeOperation 'color' (the stage winner colour, drawWin)
// against a first plain draw of a new canvas and a repeat 'color' draw. Each event happens alone, 2 s apart; prints the frame
// time of the frame that holds it and the worst other frame. Launch as perf-controls (REAL_GPU=1 on macOS, CHANNEL=msedge on Windows).
'use strict';
const { chromium } = require('playwright');
const LAUNCH = process.env.CHANNEL ? { channel: process.env.CHANNEL, headless: !process.env.HEADED, args: ['--ignore-gpu-blocklist'] }
  : process.env.REAL_GPU ? { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] } : {};
const PAGE = `<!DOCTYPE html><html><body style="margin:0"><canvas id=c width=960 height=540></canvas><script>
const cx = document.getElementById('c').getContext('2d');
function field(w, h, seed) { const c = document.createElement('canvas'); c.width = w; c.height = h; const k = c.getContext('2d'), d = k.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = (i * seed) & 255; d.data[i + 1] = (i >> 3) & 255; d.data[i + 2] = 200; d.data[i + 3] = 255; } k.putImageData(d, 0, 0); return c; }
const A = field(219, 82, 7), B = field(219, 82, 13), C = field(179, 82, 5);
window.EV = { plain: 120, color1: 240, color2: 360, colorNew: 480 }; window.F = []; let n = 0, last = 0;
(function f(t) { requestAnimationFrame(f); if (last) F.push([n, t - last]); last = t; n++;
  cx.fillStyle = '#234'; cx.fillRect(0, 0, 960, 540); for (let i = 0; i < 200; i++) { cx.fillStyle = i & 1 ? '#f80' : '#8cf'; cx.fillRect((i * 37) % 900, (i * 53) % 500, 30, 30); }
  if (n === EV.plain) cx.drawImage(B, 0, 0, 960, 300);
  if (n >= EV.color1) { cx.globalAlpha = 0.6; cx.globalCompositeOperation = 'color'; cx.drawImage(A, 0, 0, 960, 300); if (n >= EV.colorNew) cx.drawImage(C, 0, 300, 960, 240); cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1; }
})(0);
</script></body></html>`;
(async () => {
  const br = await chromium.launch(LAUNCH); const pg = await br.newPage({ viewport: { width: 960, height: 540 } });
  await pg.setContent(PAGE);
  console.log('GPU renderer: ' + await pg.evaluate(() => { const c = document.createElement('canvas').getContext('webgl'); if (!c) return 'no webgl'; const e = c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER); }));
  await pg.waitForFunction(() => window.F.length > 560, null, { timeout: 60000 });
  const r = await pg.evaluate(() => { const at = k => { const x = F.find(f => f[0] === EV[k] + 1); return x ? x[1].toFixed(1) : '?'; }; const ev = new Set(Object.values(EV).map(v => v + 1)); const others = F.filter(f => f[0] > 30 && !ev.has(f[0])).map(f => f[1]).sort((a, b) => a - b); return { plain: at('plain'), color1: at('color1'), color2: at('color2'), colorNew: at('colorNew'), p50: others[others.length >> 1].toFixed(1), worstOther: others[others.length - 1].toFixed(1) }; });
  console.log(`first plain draw of a new canvas: ${r.plain} ms | FIRST 'color' draw: ${r.color1} ms | a later 'color' frame: ${r.color2} ms | first 'color' draw of another new canvas: ${r.colorNew} ms | other frames p50 ${r.p50}, worst ${r.worstOther} ms`);
  await br.close();
})();
