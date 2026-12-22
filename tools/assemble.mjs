// Stellt dist/ für Cloudflare zusammen: public/ als Wurzel, src/ unter /src, den Kern unter /vendor/truegames-core.
// Gleiche Aufteilung wie der Entwicklungs-Server. Kein Bündeln, kein Umschreiben.
import { cp, rm, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = root + 'dist';
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
await cp(root + 'public', dist, { recursive: true });
await cp(root + 'src', dist + '/src', { recursive: true, filter: (f) => !f.endsWith('worker.js') });
await cp(root + 'node_modules/truegames-core/src', dist + '/vendor/truegames-core', { recursive: true, filter: (f) => !f.includes('/server') });
console.log('dist/ bereit');
