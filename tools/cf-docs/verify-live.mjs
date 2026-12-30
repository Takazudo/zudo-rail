import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// A new custom domain needs a few minutes for DNS and its certificate, and assets take time to propagate.
const attempts = 30;
const delayMs = 10_000;

const origin = process.argv[2];
if (!origin) throw new Error('Usage: node verify-live.mjs <origin>');
const dist = fileURLToPath(new URL('../../doc/dist/', import.meta.url));

const pages = ['/', '/docs/project/', '/docs/catalog/'];
// search-index.json changes with content; models are compared because the catalog's 3D views depend on them.
const files = [
  '/search-index.json',
  ...readdirSync(`${dist}models`, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.slice(dist.length - 1)),
];

async function check(path, compare) {
  const response = await fetch(origin + path, { cache: 'no-store', signal: AbortSignal.timeout(30_000) });
  const body = Buffer.from(await response.arrayBuffer());
  if (response.status !== 200) return `${path}: HTTP ${response.status}`;
  if (compare && !body.equals(readFileSync(dist + path.slice(1)))) return `${path}: differs from the build`;
}

const targets = [...pages.map((path) => [path, false]), ...files.map((path) => [path, true])];
for (let attempt = 1; ; attempt++) {
  const results = await Promise.all(
    targets.map(([path, compare]) => check(path, compare).catch((error) => `${path}: ${error.cause?.code ?? error.message}`)),
  );
  const failures = results.filter(Boolean);
  if (failures.length === 0) break;
  console.log(`Attempt ${attempt}/${attempts}: ${failures.length} of ${targets.length} failed\n  ${failures.slice(0, 5).join('\n  ')}`);
  if (attempt === attempts) process.exit(1);
  await new Promise((done) => setTimeout(done, delayMs));
}
console.log(`Verified ${pages.length} pages and ${files.length} files at ${origin}`);
