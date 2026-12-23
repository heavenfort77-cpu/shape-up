// Test helper: serves the game folder over http (the painted art loads with fetch, which file:// pages may not do), the page itself at "/".
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg' };
// page: full path of the html file; files come from the game folder (root). Resolves to { url, close }
module.exports = function serve(page, root = path.join(__dirname, '..')) {
  const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/' ? page : path.join(root, u);
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); });
  return new Promise(ok => s.listen(0, () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => { s.closeAllConnections(); s.close(); } })));
};
