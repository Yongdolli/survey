// Turns the Vite build into one self-contained HTML file (dist/single/index.html),
// so the game runs from a single page with no extra file requests.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'dist';
let html = readFileSync(join(dist, 'index.html'), 'utf8');

html = html.replace(/<script type="module" crossorigin src="\.\/assets\/[^"]+\.js"><\/script>/, '').replace(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+\.css)">/, (_, file) => {
  return `<style>${readFileSync(join(dist, file), 'utf8')}</style>`;
});

// Put the script at the end of <body> so the page's markup exists when it runs.
const jsFile = readFileSync(join(dist, 'index.html'), 'utf8').match(/src="\.\/(assets\/[^"]+\.js)"/)[1];
const js = readFileSync(join(dist, jsFile), 'utf8').replace(/<\/script/gi, '<\\/script');
html = html.replace('</body>', () => `<script type="module">${js}</script>\n</body>`);

if (/src="\.\/assets|href="\.\/assets/.test(html)) throw new Error('Unresolved asset reference left in HTML');
mkdirSync(join(dist, 'single'), { recursive: true });
writeFileSync(join(dist, 'single', 'index.html'), html);
console.log(`dist/single/index.html written (${(html.length / 1024).toFixed(0)} KB)`);
