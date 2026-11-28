// Looks at the finished build in dist and fails if it is not fit to publish.
//   node tools/checkProduction.mjs          the build for the public address: no demo mode in it (IKI-51-R17)
//   node tools/checkProduction.mjs --demo   a demo-mode build, as used for previews: only the static host checks
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findDemoLeftovers, findStaticHostProblems, quotedTexts } from './production.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const demo = process.argv.includes('--demo');

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* walk(path);
    else yield path;
  }
}

if (!existsSync(dist)) {
  console.log('check: there is no dist folder. Build first.');
  process.exit(1);
}

const files = [...walk(dist)].map((path) => ({
  name: relative(dist, path).replace(/\\/g, '/'),
  text: /\.(js|css|html|json)$/.test(path) ? readFileSync(path, 'utf8') : '',
}));
const names = files.map((file) => file.name);
const config = files.find((file) => file.name === 'staticwebapp.config.json')?.text ?? null;
const problems = findStaticHostProblems(names, config);

if (!demo) {
  // A sample text is one only the simulated players write: long enough to be told apart, and not also a card or a
  // message of the game itself.
  const gameTexts = [...walk(join(root, 'src', 'data')), join(root, 'src', 'presentation', 'i18n', 'messages.en.ts')]
    .filter((path) => path.endsWith('.ts')).map((path) => readFileSync(path, 'utf8')).join('\n');
  const samples = quotedTexts(readFileSync(join(root, 'src', 'infrastructure', 'demo', 'sampleTexts.ts'), 'utf8'))
    .filter((text) => text.length >= 12 && text.includes(' ') && !text.includes('/') && !gameTexts.includes(text));
  if (samples.length < 10) problems.push('too few sample texts were found to check the build against');
  problems.push(...findDemoLeftovers(files, samples));
}

for (const problem of problems) console.log(problem);
console.log(`check: ${demo ? 'demo' : 'public'} build, ${files.length} files, ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
process.exit(problems.length === 0 ? 0 : 1);
