// Copies the Kenney models the game uses out of the unzipped asset packs into src/assets/kenney/.
// Textures are stripped from each model (the game applies one shared colormap per pack),
// and the characters keep only the animations the game plays.
//
//   node tools/prepare-assets.mjs <tower-defense-kit folder> <mini-characters folder>
import { NodeIO } from '@gltf-transform/core';
import { prune } from '@gltf-transform/functions';
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const [tdDir, charDir] = process.argv.slice(2);
if (!tdDir || !charDir) {
  console.error('usage: node tools/prepare-assets.mjs <tower-defense-kit folder> <mini-characters folder>');
  process.exit(1);
}

const TD = [
  'tile', 'tile-dirt', 'spawn-round',
  'tower-round-bottom-a', 'tower-round-bottom-b', 'tower-round-middle-a', 'tower-round-middle-b',
  'tower-round-top-a', 'tower-round-top-b', 'tower-round-crystals',
  'tower-square-bottom-a', 'tower-square-middle-a', 'tower-square-roof-a',
  'weapon-ballista', 'weapon-cannon', 'weapon-ammo-arrow', 'weapon-ammo-cannonball',
  'detail-tree', 'detail-tree-large', 'detail-rocks', 'detail-crystal',
  'wood-structure', 'wood-structure-high',
];
const CHARS = [
  'character-zombie', 'character-robot', 'character-raider', 'character-knight',
  'character-alien', 'character-worker', 'character-female-c',
];
const KEEP_ANIMS = new Set(['idle', 'walk', 'sprint', 'die']);

const io = new NodeIO();
const out = new URL('../src/assets/kenney/', import.meta.url).pathname;

async function convert(src, dst, isChar) {
  const doc = await io.read(src);
  const root = doc.getRoot();
  for (const m of root.listMaterials()) {
    m.setBaseColorTexture(null);
  }
  for (const t of root.listTextures()) t.dispose();
  if (isChar) for (const a of root.listAnimations()) if (!KEEP_ANIMS.has(a.getName())) a.dispose();
  // Nothing references the texture transform extension once the textures are gone.
  for (const ext of root.listExtensionsUsed()) ext.dispose();
  await doc.transform(prune({ keepAttributes: true }));
  await io.write(dst, doc);
  return statSync(dst).size;
}

let total = 0;
for (const [pack, dir, names, isChar] of [['td', tdDir, TD, false], ['chars', charDir, CHARS, true]]) {
  const glb = join(dir, 'Models', 'GLB format');
  mkdirSync(join(out, pack), { recursive: true });
  for (const n of names) total += await convert(join(glb, `${n}.glb`), join(out, pack, `${n}.glb`), isChar);
  copyFileSync(join(glb, 'Textures', 'colormap.png'), join(out, pack, 'colormap.png'));
  copyFileSync(join(dir, 'License.txt'), join(out, pack, 'License.txt'));
}
console.log(`wrote ${TD.length + CHARS.length} models, ${(total / 1024).toFixed(0)} KB`);
