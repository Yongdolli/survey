// Vite plugin: `import pack from 'virtual:model-pack'` gives every .glb under src/assets/kenney/
// as one gzipped, base64 string. Layout once unzipped: a 4-byte length, a JSON list of
// [pack, name, byteLength], then the files one after another.
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const ID = 'virtual:model-pack';
export function modelPack(root) {
  return {
    name: 'model-pack',
    resolveId: (id) => (id === ID ? '\0' + ID : null),
    load(id) {
      if (id !== '\0' + ID) return null;
      const list = [], files = [];
      for (const pack of ['td', 'chars']) {
        for (const f of readdirSync(`${root}/${pack}`).filter((n) => n.endsWith('.glb')).sort()) {
          const data = readFileSync(`${root}/${pack}/${f}`);
          list.push([pack, f.slice(0, -4), data.length]);
          files.push(data);
        }
      }
      const head = Buffer.from(JSON.stringify(list));
      const len = Buffer.alloc(4);
      len.writeUInt32LE(head.length);
      const gz = gzipSync(Buffer.concat([len, head, ...files]), { level: 9 });
      return `export default ${JSON.stringify(gz.toString('base64'))};`;
    },
  };
}
