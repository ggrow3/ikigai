// Checks of a finished build. The build for the public address must leave out demo mode, the stand-in, the
// simulated players and the gallery (IKI-51-R17), and every build must be servable from a static host with unknown
// routes falling back to the page (IKI-30-R8). These functions take text and give back problems, so that they can
// be tested; tools/checkProduction.mjs runs them over the dist folder.

/** Every single-quoted text in a source file, in order. */
export function quotedTexts(source) {
  const texts = [];
  for (const match of source.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) texts.push(match[1].replace(/\\(.)/g, '$1'));
  return texts;
}

const demoFile = /(Gallery|StyleGuide|PreviewFrame|WidthSwitch|DemoPanel|DemoMarker|demoMatchServer|sampleTexts)/;

/**
 * What a build for the public address still holds of demo mode: a file of the gallery or of the demo controls, or
 * a text that only the simulated players write. `files` are the build's files as { name, text }.
 */
export function findDemoLeftovers(files, sampleTexts) {
  const problems = [];
  for (const file of files) {
    const base = file.name.split('/').pop();
    if (demoFile.test(base)) problems.push(`${file.name} is part of the gallery or of demo mode`);
    const sample = sampleTexts.find((text) => file.text.includes(text));
    if (sample) problems.push(`${file.name} holds a sample text of the simulated players: "${sample}"`);
  }
  return problems;
}

/** What stops a build from being served by Azure Static Web Apps with client-side routes. */
export function findStaticHostProblems(names, configText) {
  const problems = [];
  if (!names.includes('index.html')) problems.push('index.html is missing');
  if (!names.includes('staticwebapp.config.json') || configText === null) return [...problems, 'staticwebapp.config.json is missing'];
  const fallback = JSON.parse(configText).navigationFallback;
  if (fallback?.rewrite !== '/index.html') problems.push('staticwebapp.config.json does not send unknown routes to /index.html');
  else if (!fallback.exclude?.includes('/assets/*')) problems.push('staticwebapp.config.json must not send requests for /assets/* to the page');
  return problems;
}
