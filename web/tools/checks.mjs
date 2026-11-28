// The build checks that keep the layers apart (IKI-30-R2, IKI-34-R14, IKI-34-R15) and keep every colour and size
// a design token (IKI-53-R3). Each function looks at one file's text and returns the problems it finds.

/**
 * The layer a source file belongs to: "domain/<context>", "application", "infrastructure", "presentation" or
 * "data". The start-up files directly in src/ wire the layers together and have none.
 * @param {string} file @returns {string | null}
 */
export function layerOf(file) {
  const parts = file.replace(/\\/g, '/').split('/');
  const at = parts.lastIndexOf('src');
  const [layer, context, more] = parts.slice(at + 1);
  if (!context) return null;
  return layer === 'domain' && more ? `domain/${context}` : layer;
}

/** What each layer may import from, besides itself. */
const allowed = {
  'domain/shared': [],
  'domain/reflection': ['domain/shared', 'data'],
  'domain/match': ['domain/shared'],
  'domain/identity': ['domain/shared'],
  // The Print context is a supporting one: it reads the shared kernel and the card data only (IKI-34).
  'domain/print': ['domain/shared', 'data'],
  application: ['domain/shared', 'domain/reflection', 'domain/match', 'domain/identity', 'domain/print', 'data'],
  infrastructure: ['domain/shared', 'domain/reflection', 'domain/match', 'domain/identity', 'domain/print', 'application'],
  presentation: ['application'],
  data: [],
};

const frameworks = ['vue', 'pinia', 'vue-router', '@microsoft/signalr'];
const outsideWorld = ['fetch', 'window', 'document', 'localStorage', 'sessionStorage', 'navigator', 'XMLHttpRequest', 'WebSocket'];

/**
 * @param {string} file @param {string} source
 * @returns {{file: string, line: number, message: string}[]}
 */
export function findLayerViolations(file, source) {
  const layer = layerOf(file);
  if (!layer) return [];
  const found = [];
  const lines = source.split('\n');
  const from = file.replace(/\\/g, '/');
  lines.forEach((text, index) => {
    const report = (message) => found.push({ file, line: index + 1, message });
    const match = /^\s*import\s+(type\s+)?(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/.exec(text);
    if (match) {
      const [, typeOnly, target] = match;
      if (!target.startsWith('.') && !target.startsWith('@/')) {
        if (layer.startsWith('domain') || layer === 'data') { if (frameworks.includes(target)) report(`${layer} may not import ${target}`); }
        return;
      }
      const resolved = target.startsWith('@/') ? 'src/' + target.slice(2) : resolve(from, target);
      const other = layerOf(resolved);
      if (!other || other === layer) return;
      if (layer === 'presentation' && other.startsWith('domain/')) {
        if (!typeOnly) report(`presentation may import only types from the domain (${other})`);
      } else if (!allowed[layer].includes(other)) report(`${layer} may not import from ${other}`);
      return;
    }
    if (layer.startsWith('domain') || layer === 'presentation') {
      const code = text.replace(/\/\/.*$/, '').replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '""');
      const names = layer.startsWith('domain') ? outsideWorld : ['fetch', 'XMLHttpRequest', 'WebSocket'];
      for (const name of names)
        if (new RegExp(`(^|[^\\w.$])${name}\\s*[.(]`).test(code)) report(`${layer} may not use ${name}`);
    }
  });
  return found;
}

function resolve(from, target) {
  const parts = from.split('/').slice(0, -1);
  for (const step of target.split('/')) {
    if (step === '..') parts.pop();
    else if (step !== '.') parts.push(step);
  }
  return parts.join('/');
}

const colourWords = ['red', 'white', 'black', 'blue', 'green', 'yellow', 'orange', 'pink', 'purple', 'grey', 'gray', 'brown', 'silver', 'gold'];

/**
 * Colours, sizes, fonts and durations written directly in a style instead of taken from a token.
 * Looks at <style> blocks and style attributes of .vue files and at .css files. Files in the tokens folder,
 * where the values are defined, are skipped.
 * @param {string} file @param {string} source
 * @returns {{file: string, line: number, message: string}[]}
 */
export function findLiteralStyles(file, source) {
  const path = file.replace(/\\/g, '/');
  if (path.includes('/tokens/')) return [];
  const found = [];
  let inStyle = path.endsWith('.css');
  source.split('\n').forEach((text, index) => {
    let css = '';
    if (path.endsWith('.vue')) {
      if (/<style[\s>]/.test(text)) { inStyle = true; return; }
      if (/<\/style>/.test(text)) { inStyle = false; return; }
      css = inStyle ? text : [...text.matchAll(/\sstyle="([^"]*)"/g)].map((m) => m[1]).join('; ');
    } else if (inStyle) css = text;
    if (!css || /^\s*@media\b/.test(css)) return;
    css = css.replace(/var\([^)]*\)/g, 'VAR').replace(/\/\*.*?\*\//g, '');
    const report = (message) => found.push({ file, line: index + 1, message });
    for (const m of css.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) report(`colour ${m[0]} is not a token`);
    for (const m of css.matchAll(/\b(rgba?|hsla?|oklch|color-mix)\(/g)) report(`colour ${m[1]}( is not a token`);
    for (const m of css.matchAll(/(?:^|[;{\s])[\w-]*(?:color|background|border|outline|fill|stroke|shadow)[\w-]*\s*:\s*([^;}]*)/g))
      for (const word of m[1].split(/[\s,]+/)) if (colourWords.includes(word.toLowerCase())) report(`colour ${word} is not a token`);
    for (const m of css.matchAll(/(?<![\w.-])(\d*\.?\d+)(px|rem|em|pt)\b/g)) if (Number(m[1]) !== 0) report(`size ${m[0]} is not a token`);
    if (/(?:^|[;{\s])font(-family)?\s*:\s*(?!\s|VAR|inherit)/.test(css)) report('font-family is not a token');
    for (const m of css.matchAll(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/g)) if (Number(m[1]) !== 0) report(`duration ${m[0]} is not a token`);
  });
  return found;
}
