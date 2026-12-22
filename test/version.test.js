import { test } from 'node:test';
import { execFileSync } from 'node:child_process';

test('Versions-Schema: version.txt, package.json, CHANGELOG.md und Service Worker passen zusammen', () => {
  execFileSync(process.execPath, ['tools/check-version.mjs'], { stdio: 'pipe' });
});
