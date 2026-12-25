// Stellt dist/ für Cloudflare zusammen: public/ als Wurzel, src/ unter /src, den Kern unter /vendor/truegames-core.
// Gleiche Aufteilung wie der Entwicklungs-Server. Kein Bündeln, kein Umschreiben.
import { cp, rm, mkdir, readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stamp } from './sw-hashes.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = root + 'dist';
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
await cp(root + 'public', dist, { recursive: true });
await cp(root + 'src', dist + '/src', { recursive: true, filter: (f) => !f.endsWith('worker.js') });
await cp(root + 'node_modules/truegames-core/src', dist + '/vendor/truegames-core', { recursive: true, filter: (f) => !f.includes('/server') });
// Fingerabdrücke zuletzt, wenn alle Dateien feststehen (truegames-core/docs/versionen.md)
await writeFile(dist + '/sw.js', stamp(await readFile(dist + '/sw.js', 'utf8'), (f) => readFileSync(`${dist}/${f}`)));
console.log('dist/ bereit');
