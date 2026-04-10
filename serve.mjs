/**
 * serve.mjs — Static dev server with HTTP range support for video streaming
 * Usage: node serve.mjs
 */
import { createServer } from 'http';
import { createReadStream } from 'fs';
import { readFile, stat } from 'fs/promises';
import { extname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const PORT = 3000;

const MIME = {
  '.html':  'text/html; charset=utf-8',
  '.css':   'text/css; charset=utf-8',
  '.js':    'application/javascript',
  '.mjs':   'application/javascript',
  '.json':  'application/json',
  '.mp4':   'video/mp4',
  '.webm':  'video/webm',
  '.ogg':   'video/ogg',
  '.png':   'image/png',
  '.jpg':   'image/jpeg',
  '.jpeg':  'image/jpeg',
  '.gif':   'image/gif',
  '.svg':   'image/svg+xml',
  '.webp':  'image/webp',
  '.ico':   'image/x-icon',
  '.woff':  'font/woff',
  '.woff2': 'font/woff2',
  '.ttf':   'font/ttf',
  '.otf':   'font/otf',
  '.pdf':   'application/pdf',
};

const VIDEO_EXTS = new Set(['.mp4', '.webm', '.ogg']);

createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    return res.end();
  }

  let urlPath = req.url.split('?')[0].split('#')[0];
  if (urlPath === '/') urlPath = '/index.html';

  const filePath = join(__dirname, decodeURIComponent(urlPath));
  const ext = extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';

  // Security: prevent path traversal
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403); return res.end('Forbidden');
  }

  try {
    const info = await stat(filePath);
    if (!info.isFile()) { res.writeHead(404); return res.end('Not Found'); }

    const fileSize = info.size;

    // ── Video: support Range requests for seeking ──
    if (VIDEO_EXTS.has(ext)) {
      const range = req.headers.range;

      if (range) {
        const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
        const start = parseInt(startStr, 10);
        const end   = endStr ? parseInt(endStr, 10) : Math.min(start + 1024 * 1024, fileSize - 1);
        const chunk = end - start + 1;

        res.writeHead(206, {
          'Content-Range':  `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges':  'bytes',
          'Content-Length': chunk,
          'Content-Type':   contentType,
          'Cache-Control':  'no-cache',
        });
        if (req.method === 'HEAD') return res.end();
        createReadStream(filePath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          'Content-Length': fileSize,
          'Content-Type':   contentType,
          'Accept-Ranges':  'bytes',
          'Cache-Control':  'no-cache',
        });
        if (req.method === 'HEAD') return res.end();
        createReadStream(filePath).pipe(res);
      }
      return;
    }

    // ── All other files ──
    const data = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type':   contentType,
      'Content-Length': data.length,
      'Cache-Control':  ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    if (req.method === 'HEAD') return res.end();
    res.end(data);

  } catch (err) {
    if (err.code === 'ENOENT') {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end(`404 — Not Found: ${urlPath}`);
    } else {
      console.error('Server error:', err);
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('500 — Internal Server Error');
    }
  }
}).listen(PORT, () => {
  console.log(`\n  ┌─────────────────────────────────────────┐`);
  console.log(`  │  CODE ROYAL  —  Dev Server Running      │`);
  console.log(`  │                                         │`);
  console.log(`  │  http://localhost:${PORT}                  │`);
  console.log(`  └─────────────────────────────────────────┘\n`);
});
