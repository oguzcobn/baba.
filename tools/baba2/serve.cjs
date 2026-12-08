#!/usr/bin/env node
/* BABA. 2.0 test sunucusu — depoyu GitHub Pages'e benzer biçimde sunar (yalnızca 127.0.0.1).
   - Metin dosyalarını gzip ile sıkıştırır (Pages davranışına yakın ölçüm için).
   - Range isteklerini destekler (video).
   - Test kancası: POST/GET /__baba2/sw-bump?n=1 → sw.js içindeki CACHE adını "-bumpN" ekiyle sunar;
     böylece gerçek dosyayı değiştirmeden service worker güncellemesi simüle edilir.
   Kullanım: node tools/baba2/serve.cjs [port]  (varsayılan 4173) */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ROOT = path.resolve(__dirname, '..', '..');
const PORT = Number(process.argv[2] || process.env.PORT || 4173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.cjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.hdr': 'application/octet-stream', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
const COMPRESS = /^(text\/|application\/(json|manifest\+json|javascript)|image\/svg)/;
let swBump = 0;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname === '/__baba2/sw-bump') { swBump = Number(url.searchParams.get('n') || swBump + 1); res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end(String(swBump)); }
  let p;
  try { p = decodeURIComponent(url.pathname); } catch (_) { res.writeHead(400); return res.end(); }
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT + path.sep) && file !== ROOT) { res.writeHead(403); return res.end(); }
  let target = file, st;
  try { st = fs.statSync(target); if (st.isDirectory()) { if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' + url.search }); return res.end(); } target = path.join(target, 'index.html'); st = fs.statSync(target); } }
  catch (_) { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end('<h1>404</h1>'); }
  if (path.relative(ROOT, target).split(path.sep)[0] === '.git') { res.writeHead(404); return res.end(); }
  const type = TYPES[path.extname(target).toLowerCase()] || 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Cache-Control': 'max-age=600', 'Accept-Ranges': 'bytes', 'Last-Modified': st.mtime.toUTCString() };
  if (path.relative(ROOT, target) === 'sw.js' && swBump) {
    const body = Buffer.from(fs.readFileSync(target, 'utf8').replace(/const CACHE='(baba-v\d+)'/, (_, v) => `const CACHE='${v}-bump${swBump}'`));
    res.writeHead(200, { ...headers, 'Content-Length': body.length, 'Cache-Control': 'no-cache' }); return res.end(req.method === 'HEAD' ? undefined : body);
  }
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (range) {
    const start = range[1] ? Number(range[1]) : Math.max(0, st.size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
    if (start >= st.size || start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(target, { start, end }).pipe(res);
  }
  const gzip = COMPRESS.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '') && st.size > 1024;
  if (gzip) {
    res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(target).pipe(zlib.createGzip({ level: 6 })).pipe(res);
  }
  res.writeHead(200, { ...headers, 'Content-Length': st.size });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(target).pipe(res);
});
server.listen(PORT, '127.0.0.1', () => console.log(`BABA. test sunucusu: http://127.0.0.1:${PORT}/`));
