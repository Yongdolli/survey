// Renders the tower, enemy and hero portraits once and stores them in src/assets/thumbs.json, so
// players don't wait for them at every start. Run `npm run thumbs` after changing a model.
// Needs Playwright with Chromium.
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

let chromium;
try { ({ chromium } = await import('playwright')); } catch {
  ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'));
}
const server = await createServer({ server: { port: 5199 }, logLevel: 'warn' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  page.on('console', (m) => { if (m.type() !== 'debug' && !/GPU stall|WebGL-/.test(m.text())) console.log(m.text()); });
  await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>thumbs</title>' }));
  await page.goto('http://localhost:5199/blank.html');
  const out = await page.evaluate(async () => {
    await (await import('/src/render/assets.js')).loadAssets();
    return (await import('/src/render/thumbs.js')).makeThumbnails();
  });
  const n = Object.values(out).flatMap(Object.keys).length;
  if (!n) throw new Error('no portraits were rendered');
  const json = JSON.stringify(out, null, 1);
  writeFileSync(new URL('../src/assets/thumbs.json', import.meta.url), json);
  console.log(`${n} portraits, ${(json.length / 1024).toFixed(0)} KB`);
} finally {
  await browser.close();
  await server.close();
}
