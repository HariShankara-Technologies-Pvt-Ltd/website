// Local only: serves the website on this computer, without hidden files or this folder.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };

createServer(async (req, res) => {
  try {
    let path = normalize(decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (path.endsWith(sep)) path += 'index.html';
    const blocked = path.split(sep).some((part) => part.startsWith('.') || part.toLowerCase().startsWith('payment-worker')) || path.includes(':');
    if (blocked) throw new Error('blocked');
    const file = await readFile(join(root, path));
    res.writeHead(200, { 'Content-Type': types[extname(path).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(file);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(5500, '127.0.0.1', () => console.log('Website: http://localhost:5500/payment-test.html'));
