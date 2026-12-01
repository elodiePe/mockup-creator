// Packs the web app (index.html, styles.css, app.js, favicon.svg) into a single
// ui.html for the Figma plugin. Run from the project root: node figma-plugin/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const read = (name) => readFileSync(join(root, name), 'utf8');

const swap = (text, from, to) => {
  if (!text.includes(from)) throw new Error(`Missing in index.html: ${from}`);
  return text.split(from).join(to);
};

const logo = `data:image/svg+xml;base64,${Buffer.from(read('favicon.svg')).toString('base64')}`;
const bridgeBefore = read('figma-plugin/bridge-before.js');
const bridgeAfter = read('figma-plugin/bridge-after.js');

let html = read('index.html');
html = swap(html, '<link rel="stylesheet" href="styles.css" />', `<style>\n${read('styles.css')}\n</style>`);
html = swap(html, '<link rel="icon" type="image/svg+xml" href="favicon.svg" />', '');
html = swap(html, '<img src="favicon.svg" alt="" />', `<img src="${logo}" alt="" />`);
html = swap(html, '<script src="app.js"></script>',
  `<script>\n${bridgeBefore}\n</script>\n<script>\n${read('app.js')}\n</script>\n<script>\n${bridgeAfter}\n</script>`);

writeFileSync(join(here, 'ui.html'), html);
console.log(`figma-plugin/ui.html written (${Math.round(html.length / 1024)} KB)`);
