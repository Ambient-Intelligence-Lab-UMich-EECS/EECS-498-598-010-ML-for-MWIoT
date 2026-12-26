// Local preview only. Single byte ranges allow the film to seek on desktop
// and mobile even when the browser has downloaded only the first chapter.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';

const root = await realpath(new URL('../docs/', import.meta.url));
const port = Number(process.env.PORT || 8743);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.ics': 'text/calendar; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.json': 'application/json',
  '.ply': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
};
createServer(async (req, res) => {
  const finish = (code, headers = {}) => res.writeHead(code, headers).end();
  if (!['GET', 'HEAD'].includes(req.method)) return finish(405, { Allow: 'GET, HEAD' });
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    const name = decodeURIComponent(url.pathname);
    let file = await realpath(join(root, name, name.endsWith('/') ? 'index.html' : ''));
    if (!file.startsWith(root + sep)) return finish(404);
    const info = await stat(file);
    if (info.isDirectory()) return finish(301, { Location: encodeURI(name + '/') + url.search });
    const type = types[extname(file)];
    if (!info.isFile() || !type) return finish(404);
    const { size } = info;
    const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
    const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
    let start = 0,
      end = size - 1;
    if (range) {
      start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      if (range[2] && range[1]) end = Math.min(Number(range[2]), size - 1);
      if (start > end) return finish(416, { 'Content-Range': 'bytes */' + size });
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size;
    }
    res.writeHead(range ? 206 : 200, { ...headers, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD' || size === 0) return res.end();
    await pipeline(createReadStream(file, { start, end }), res);
  } catch {
    if (!res.headersSent) finish(404);
    else res.destroy();
  }
}).listen(port, '127.0.0.1', () => console.log('Course preview at http://127.0.0.1:' + port + '/'));
