// Prints which GPU the browser uses (proves a real graphics chip on the perf runner). One line.
'use strict';
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const r = await p.evaluate(() => { const c = document.createElement('canvas').getContext('webgl'); if (!c) return 'no webgl'; const e = c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER); });
  console.log('GPU renderer: ' + r + (/swiftshader|llvmpipe|software/i.test(r) ? ' (SOFTWARE: fps not valid)' : ''));
  await b.close();
})();
