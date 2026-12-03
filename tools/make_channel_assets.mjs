#!/usr/bin/env node
// Renders the channel artwork in channel/ from channel/src/assets.html.
//   node tools/make_channel_assets.mjs
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const file = path.normalize(path.join(ROOT, decodeURIComponent(req.url.split('?')[0])));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch();
const jobs = [
  { asset: 'profile', w: 800, h: 800, out: 'profile-800.png' },
  { asset: 'banner', w: 2560, h: 1440, out: 'banner-2560x1440.png' },
  { asset: 'watermark', w: 150, h: 150, out: 'watermark-150.png', transparent: true },
];
for (const j of jobs) {
  const page = await browser.newPage({ viewport: { width: j.w, height: j.h }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => { console.error('[page error]', e.message); process.exitCode = 1; });
  await page.goto(`http://localhost:${port}/channel/src/assets.html?asset=${j.asset}`);
  await page.waitForFunction('window.__ready === true', null, { timeout: 30000 });
  await page.screenshot({ path: path.join(ROOT, 'channel', j.out), omitBackground: !!j.transparent });
  console.log('wrote channel/' + j.out);
  await page.close();
}
await browser.close();
server.close();
