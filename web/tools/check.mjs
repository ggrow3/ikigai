// Runs the build checks over every source file and fails the build if any finds a problem.
//   node tools/check.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findLayerViolations, findLiteralStyles } from './checks.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(ts|vue|css)$/.test(name) && !/\.spec\.ts$/.test(name)) yield path;
  }
}

const problems = [];
let count = 0;
for (const path of files(join(root, 'src'))) {
  const file = relative(root, path).replace(/\\/g, '/');
  const source = readFileSync(path, 'utf8');
  problems.push(...findLayerViolations(file, source), ...findLiteralStyles(file, source));
  count++;
}

for (const p of problems) console.log(`${p.file}:${p.line}  ${p.message}`);
console.log(`check: ${count} files, ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
process.exit(problems.length === 0 ? 0 : 1);
