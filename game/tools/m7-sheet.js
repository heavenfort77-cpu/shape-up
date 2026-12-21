// Q1 (M7) play-size sheet: the game page with VIEW.M7_FRAMES on (temp copy), one row per fighter:
// walk0-3, block, jumpUp, jumpDown, hit, then the attack frames lightHit, specHit, superHit for comparison.
// Frames come from the game's own decoded MFR canvases, drawn at play size (stance 200 px tall, foot anchors on one ground line).
// Usage: node tools/m7-sheet.js <out.png>
'use strict';
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const out = process.argv[2] || path.join(__dirname, '..', 'reports', 'q1', 'm7-sheet.png');
  const src = path.join(__dirname, '..', 'index.html'), page = path.join(__dirname, '..', '.m7sheet_' + process.pid + '.html');
  fs.writeFileSync(page, fs.readFileSync(src, 'utf8').replace('M7_FRAMES: false,', 'M7_FRAMES: true,'));
  const b = await chromium.launch();
  try {
    const pg = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await pg.goto('file://' + page);
    await pg.waitForFunction(() => MFR.every(fr => fr.every(o => o.img || !o.w)), null, { timeout: 60000 });
    const url = await pg.evaluate(() => {
      const NAMES = ['walk0', 'walk1', 'walk2', 'walk3', 'block', 'jumpUp', 'jumpDown', 'hit', 'lightHit', 'specHit', 'superHit'];
      const IDX = NAMES.map(n => MOVE_POSES.indexOf(n)), CW = 215, RH = 250, LW = 120, TOP = 40;
      const c = document.createElement('canvas'); c.width = LW + CW * NAMES.length + 80; c.height = TOP + RH * P.length; const q = c.getContext('2d');
      q.fillStyle = '#2a2a33'; q.fillRect(0, 0, c.width, c.height);
      q.fillStyle = '#3a3a46'; q.fillRect(LW + CW * 8 + 10, 0, CW * 3 + 10, c.height);
      q.font = '16px sans-serif'; q.fillStyle = '#ddd'; q.textAlign = 'center';
      NAMES.forEach((n, i) => q.fillText(n + (i >= 8 ? ' (attack)' : ''), LW + CW * i + CW / 2 + (i >= 8 ? 15 : 0), 26));
      P.forEach((p, r) => {
        const fr = MFR[r], s = 200 / fr[0].h, gy = TOP + r * RH + 225;
        q.textAlign = 'left'; q.fillStyle = '#ddd'; q.fillText(p.name || p.id, 10, gy - 100);
        q.strokeStyle = '#555'; q.beginPath(); q.moveTo(LW, gy + 0.5); q.lineTo(c.width, gy + 0.5); q.stroke();
        IDX.forEach((fi, i) => {
          const o = fr[fi]; if (!o.img) return;
          const x = LW + CW * i + CW / 2 + (i >= 8 ? 15 : 0);
          q.drawImage(o.img, x - o.ax * s, gy - o.ay * s, o.w * s, o.h * s);
        });
      });
      return c.toDataURL('image/png');
    });
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
    console.log('M7 SHEET: wrote ' + out);
  } finally { await b.close(); fs.unlinkSync(page); }
})();
