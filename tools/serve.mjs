// Entwicklungs-Server: liefert public/ als Wurzel, src/ unter /src und den Kern
// (node_modules/truegames-core/src) unter /vendor/truegames-core aus.
// /api/* (auch WebSocket) geht an den Worker in Miniflare: Online-Partien lokal, ohne Cloudflare-Konto.
//   PORT=8080 node tools/serve.mjs        OFFLINE=1 schaltet Miniflare ab
import { createServer, request as httpRequest } from 'node:http';
import { connect } from 'node:net';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.PORT || 8080);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };

// Worker in Miniflare starten. Bare Imports löst Miniflare nicht auf, daher ein Einstieg mit relativen Pfaden.
let api = null;
let mf = null;
if (!process.env.OFFLINE) {
  try {
    const { Miniflare } = await import('miniflare');
    await mkdir(join(root, '.wrangler'), { recursive: true });
    await writeFile(join(root, '.wrangler/dev-worker.js'), [
      "import plugin from '../src/plugin/index.js';",
      "import { createGameRoom, createGameWorker, Gate } from '../node_modules/truegames-core/src/server/index.js';",
      'export class GameRoom extends createGameRoom(plugin) {}',
      'export { Gate };',
      "export default createGameWorker({ plugin, salt: 'dev' });",
      '',
    ].join('\n'));
    mf = new Miniflare({
      modules: true,
      scriptPath: join(root, '.wrangler/dev-worker.js'),
      modulesRoot: root,
      modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }],
      compatibilityDate: '2025-12-01',
      durableObjects: { ROOM: { className: 'GameRoom', useSQLite: true }, GATE: { className: 'Gate', useSQLite: true } },
      bindings: process.env.SESSION_SECRET ? { SESSION_SECRET: process.env.SESSION_SECRET } : {}, // für test/e2e/save.mjs
      port: 0,
    });
    api = new URL(await mf.ready);
  } catch (e) {
    console.log('Miniflare nicht verfügbar, nur lokal:', e.message);
  }
}

const server = createServer(async (req, res) => {
  // Ohne Miniflare: Anmeldung ausgeschaltet melden, statt 404 (sonst Fehler in der Konsole).
  if (!api && req.url === '/api/v1/auth/config') {
    res.writeHead(200, { 'content-type': 'application/json' }).end('{"enabled":false,"idUrl":null,"client":"kaesekaestchen"}');
    return;
  }
  if (api && req.url.startsWith('/api/')) {
    const up = httpRequest({ host: api.hostname, port: api.port, path: req.url, method: req.method, headers: { ...req.headers, host: api.host } }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    up.on('error', () => res.writeHead(502).end());
    req.pipe(up);
    return;
  }
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const safe = normalize(path).replace(/^(\.\.[/\\])+/, '');
  const file = safe.startsWith('/src/') ? join(root, safe)
    : safe.startsWith('/vendor/truegames-core/') ? join(root, 'node_modules/truegames-core/src', safe.slice('/vendor/truegames-core/'.length))
      : join(root, 'public', safe);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});

// WebSocket-Upgrade roh an Miniflare durchreichen.
server.on('upgrade', (req, socket, head) => {
  if (!api || !req.url.startsWith('/api/')) { socket.destroy(); return; }
  const up = connect(Number(api.port), api.hostname, () => {
    const lines = [`${req.method} ${req.url} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const k = req.rawHeaders[i];
      lines.push(`${k}: ${k.toLowerCase() === 'host' ? api.host : req.rawHeaders[i + 1]}`);
    }
    up.write(lines.join('\r\n') + '\r\n\r\n');
    if (head?.length) up.write(head);
    up.pipe(socket);
    socket.pipe(up);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});

server.listen(port, () => console.log(`http://localhost:${port}/${api ? ' (online über Miniflare)' : ''}`));
const stop = async () => { server.close(); await mf?.dispose(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
