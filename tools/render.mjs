#!/usr/bin/env node
// Frame renderer: drives engine/player.html in headless Chromium and writes one image per frame.
//
//   node tools/render.mjs <episode-id> [options]
//
//   --layer scene|captions|all   which layer to render (default: scene)
//   --from N --to N              frame range, inclusive-exclusive (default: whole episode)
//   --stills 0.5,3.2,10          render single frames at these times (seconds) into build/stills/
//   --every S                    with --stills omitted: render a still every S seconds (QA contact sheets)
//   --workers N                  parallel browser processes (default 4 = one per CPU core)
//   --scale F                    resolution scale, e.g. 0.5 for 540x960 previews (default 1)
//   --format png|jpeg            frame image format (default png; jpeg is ~30% faster, for drafts)
//   --sounds                     write the scene's sound events to build/sounds.json and exit
//   --thumb T                    write final/<ep>.thumb.png/.jpg: the frame at T seconds with the hook card on,
//                                labels and captions off (the Shorts thumbnail / cover frame)
//   --force                      re-render frames that already exist
//   --out DIR                    override output directory
//
// Every frame is a pure function of its frame number, so frames can be rendered in any order,
// in parallel, and re-rendered selectively.
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const ep = argv.find((a) => !a.startsWith('--'));
const opt = (name, dflt) => {
  const i = argv.indexOf('--' + name);
  if (i < 0) return dflt;
  const v = argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
if (!ep) {
  console.error('usage: node tools/render.mjs <episode-id> [--layer scene|captions|all] [--stills t1,t2] ...');
  process.exit(2);
}
const epDir = path.join(ROOT, 'episodes', ep);
if (!fs.existsSync(epDir)) { console.error('no such episode: ' + epDir); process.exit(2); }

const layer = opt('layer', 'scene');
const scale = parseFloat(opt('scale', '1'));
const format = layer === 'captions' ? 'png' : opt('format', 'png');   // captions need alpha
const workers = parseInt(opt('workers', '4'), 10);
const force = !!opt('force', false);
const stillsArg = opt('stills', null);
const everyArg = opt('every', null);
const thumbArg = opt('thumb', null);

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.hdr': 'application/octet-stream',
};
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]);
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found: ' + rel); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  });
}).listen(0);
const port = server.address().port;

const W = Math.round(1080 * scale), H = Math.round(1920 * scale);

// Stamp of everything a frame depends on. If any input changes, cached frames are thrown away —
// a render can never mix frames from two versions of the narration, scene or engine.
function inputStamp() {
  const h = crypto.createHash('sha1');
  const files = [];
  const walk = (dir) => { for (const f of fs.readdirSync(dir).sort()) { const p = path.join(dir, f); if (fs.statSync(p).isDirectory()) walk(p); else files.push(p); } };
  walk(path.join(ROOT, 'engine'));
  for (const f of ['scene.js', 'build/timings.json', 'build/captions.json']) { const p = path.join(epDir, f); if (fs.existsSync(p)) files.push(p); }
  for (const p of files) { h.update(path.relative(ROOT, p)); h.update(fs.readFileSync(p)); }
  h.update(JSON.stringify({ layer, scale, format, W, H }));
  return h.digest('hex');
}
const timingsSha = () => { const p = path.join(epDir, 'build', 'timings.json'); return fs.existsSync(p) ? crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex') : null; };
// One browser PROCESS per worker: Chromium's software GL runs in a single GPU process per browser, so
// several pages in one browser render one after another. Separate browsers use all CPU cores (~3x faster).
const browsers = [];

async function openPage() {
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  browsers.push(browser);
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => { console.error('[page error]', e.message); process.exitCode = 1; });
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver Message/.test(t))) console.error('[page ' + m.type() + ']', t);
    else if (t.startsWith('[hiw]')) console.log(t);
  });
  await page.goto(`http://localhost:${port}/engine/player.html?ep=${encodeURIComponent(ep)}&layer=${layer}&scale=${scale}${thumbArg !== null ? '&thumb=1' : ''}`);
  await page.waitForFunction('window.__ready === true || window.__error', null, { timeout: 120000 });
  const err = await page.evaluate('window.__error || null');
  if (err) throw new Error('player failed: ' + err);
  return page;
}

async function shoot(page, frame, file) {
  await page.evaluate((f) => window.__renderFrame(f), frame);
  await page.screenshot({ path: file, type: format === 'jpeg' ? 'jpeg' : 'png', ...(format === 'jpeg' ? { quality: 96 } : {}), omitBackground: layer === 'captions' });
}

const first = await openPage();
const info = await first.evaluate('window.__info');
const { fps, frames: totalFrames, duration } = info;
console.log(`[render] ${ep} layer=${layer} ${W}x${H} fps=${fps} frames=${totalFrames} duration=${duration.toFixed(2)}s gl="${info.gl}"`);

const t0 = Date.now();
if (opt('sounds', false)) {
  // Dump the scene's sound events (computed from the same motion functions as the picture).
  const sounds = await first.evaluate('window.__sounds || []');
  fs.mkdirSync(path.join(epDir, 'build'), { recursive: true });
  fs.writeFileSync(path.join(epDir, 'build', 'sounds.json'), JSON.stringify(sounds.sort((a, b) => a.t - b.t), null, 1));
  console.log(`[render] ${sounds.length} sound events -> episodes/${ep}/build/sounds.json`);
} else if (thumbArg !== null) {
  const t = parseFloat(thumbArg);
  const outDir = path.join(epDir, 'final');
  fs.mkdirSync(outDir, { recursive: true });
  await first.evaluate((f) => window.__renderFrame(f), Math.min(totalFrames - 1, Math.round(t * fps)));
  await first.screenshot({ path: path.join(outDir, `${ep}.thumb.png`), type: 'png' });
  await first.screenshot({ path: path.join(outDir, `${ep}.thumb.jpg`), type: 'jpeg', quality: 92 });
  console.log(`[render] thumbnail at ${t}s -> episodes/${ep}/final/${ep}.thumb.png + .jpg`);
} else if (stillsArg || everyArg) {
  let times;
  if (stillsArg) times = String(stillsArg).split(',').map(Number);
  else { const s = parseFloat(everyArg); times = []; for (let t = 0; t < duration; t += s) times.push(+t.toFixed(3)); }
  const outDir = path.resolve(opt('out', path.join(epDir, 'build', 'stills')));
  fs.mkdirSync(outDir, { recursive: true });
  const pages = [first];
  for (let k = 1; k < Math.min(workers, times.length); k++) pages.push(await openPage());
  await Promise.all(pages.map(async (page, k) => {
    for (let i = k; i < times.length; i += pages.length) {
      const t = times[i];
      const f = Math.min(totalFrames - 1, Math.round(t * fps));
      const file = path.join(outDir, `${layer}_${t.toFixed(2).padStart(6, '0')}.${format === 'jpeg' ? 'jpg' : 'png'}`);
      await shoot(page, f, file);
    }
  }));
  console.log(`[render] ${times.length} stills -> ${path.relative(ROOT, outDir)} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
} else {
  const from = parseInt(opt('from', '0'), 10);
  const to = Math.min(totalFrames, parseInt(opt('to', String(totalFrames)), 10));
  const outDir = path.resolve(opt('out', path.join(epDir, 'build', 'frames', layer)));
  const ext = format === 'jpeg' ? 'jpg' : 'png';
  const stamp = inputStamp();
  const metaFile = path.join(outDir, 'render.json');
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch {}
  if (fs.existsSync(outDir) && (!prev || prev.stamp !== stamp)) {
    const stale = fs.readdirSync(outDir).filter((f) => /^\d{5}\./.test(f));
    if (stale.length) console.log(`[render] inputs changed — discarding ${stale.length} cached frames`);
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(metaFile, JSON.stringify({ ep, layer, W, H, fps, frames: totalFrames, ext, stamp, timings: timingsSha(), complete: false }, null, 1));
  const todo = [];
  for (let f = from; f < to; f++) {
    const file = path.join(outDir, String(f).padStart(5, '0') + '.' + ext);
    if (force || !fs.existsSync(file)) todo.push([f, file]);
  }
  console.log(`[render] ${todo.length} frames to render (${to - from - todo.length} cached)`);
  const pages = [first];
  for (let k = 1; k < Math.min(workers, todo.length); k++) pages.push(await openPage());
  let done = 0;
  await Promise.all(pages.map(async (page, k) => {
    for (let i = k; i < todo.length; i += pages.length) {
      const [f, file] = todo[i];
      const tmp = file + '.tmp';
      await page.evaluate((fr) => window.__renderFrame(fr), f);
      const buf = await page.screenshot({ type: format === 'jpeg' ? 'jpeg' : 'png', ...(format === 'jpeg' ? { quality: 96 } : {}), omitBackground: layer === 'captions' });
      fs.writeFileSync(tmp, buf); fs.renameSync(tmp, file);
      done++;
      if (done % 50 === 0 || done === todo.length) {
        const el = (Date.now() - t0) / 1000;
        console.log(`[render] ${done}/${todo.length}  ${(el / done * 1000).toFixed(0)} ms/frame  eta ${((todo.length - done) * el / done).toFixed(0)}s`);
      }
    }
  }));
  fs.writeFileSync(metaFile, JSON.stringify({ ep, layer, W, H, fps, frames: totalFrames, ext, stamp, timings: timingsSha(), complete: true }, null, 1));
  console.log(`[render] done -> ${path.relative(ROOT, outDir)} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
await Promise.all(browsers.map((b) => b.close()));
server.close();
