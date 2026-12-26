// itch cover: the 7 title-screen stripes large, edge to edge, SHAPE UP in a clear band. Renders with the game's own title.js pattern code.
const { chromium } = require('playwright'); const fs = require('fs');
const TITLE = process.argv[2], OUT = process.argv[3];
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 700, height: 560 }, deviceScaleFactor: 1 });
  await pg.setContent('<canvas id=c width=630 height=500></canvas>');
  await pg.addScriptTag({ content: fs.readFileSync(TITLE, 'utf8') });
  await pg.evaluate(() => document.fonts.load('900 90px "Arial Black"'));
  const url = await pg.evaluate(() => {
    const T = ShapeTitle, K = T.KIT, L = T.LOGO_CONFIG, OP = T.OP;
    const order = L.LEFT_STYLES.concat(L.RIGHT_STYLES);
    // cover layout (px): stripe width, length, band for the title, tilt
    const W = 630, H = 500, SW = 50, SL = 820, BAND = 124, TILT = -0.07;
    const c = document.getElementById('c'), g = c.getContext('2d');
    g.fillStyle = OP.BG; g.fillRect(0, 0, W, H);
    const top = 3, step = (H - BAND) / 7, rowsTop = step * top, stepT = step, stepB = step;
    order.forEach((id, i) => {
      const s = K.buildStroke(id, SL, SW, 300 + i, OP.STROKE_TIP);
      const cy = i < top ? stepT * (i + 0.5) : rowsTop + BAND + stepB * (i - top + 0.5);
      const off = (i % 2 ? -1 : 1) * 40;
      g.save(); g.translate(W / 2 + off, cy); g.rotate(TILT); g.scale(i % 2 ? -1 : 1, 1);
      g.drawImage(s, -s.width / 2, -s.height / 2); g.restore();
    });
    // dark title band, soft-edged, so the title never sits on pattern
    const y0 = rowsTop + 6, y1 = rowsTop + BAND - 6;
    g.save(); g.translate(W / 2, rowsTop + BAND / 2); g.rotate(TILT); g.fillStyle = OP.BG; g.fillRect(-W, -(y1 - y0) / 2, 2 * W, y1 - y0); g.restore();
    let px = 120; g.font = `900 ${px}px "Arial Black", Impact, sans-serif`;
    while (g.measureText(T.TEXT.GAME_TITLE).width > 560) { px -= 2; g.font = `900 ${px}px "Arial Black", Impact, sans-serif`; }
    g.save(); g.translate(W / 2, rowsTop + BAND / 2); g.rotate(TILT); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = L.INK; g.strokeText(T.TEXT.GAME_TITLE, 0, 4);
    g.fillStyle = OP.TEXT_COL; g.fillText(T.TEXT.GAME_TITLE, 0, 4); g.restore();
    return c.toDataURL('image/png');
  });
  fs.writeFileSync(OUT, Buffer.from(url.slice(url.indexOf('base64,') + 7), 'base64'));
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
