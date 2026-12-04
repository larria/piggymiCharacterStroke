import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const dataManifest = require.resolve('hanzi-writer-data/package.json');
const dataRoot = dirname(dataManifest);
const target = new URL('../public/hanzi/', import.meta.url);
const licenses = new URL('../public/licenses/', import.meta.url);

await mkdir(target, { recursive: true });
await mkdir(licenses, { recursive: true });
await Promise.all([
  copyFile(join(dataRoot, 'ARPHICPL.TXT'), new URL('ARPHICPL.TXT', licenses)),
  copyFile(join(dirname(require.resolve('pinyin-pro/package.json')), 'LICENSE'), new URL('pinyin-pro.txt', licenses)),
  copyFile(join(dirname(require.resolve('lucide-static/package.json')), 'LICENSE'), new URL('lucide.txt', licenses)),
]);

const files = (await readdir(dataRoot)).filter(name => /^[\p{Unified_Ideograph}〇]\.json$/u.test(name));
for (let start = 0; start < files.length; start += 150) {
  await Promise.all(files.slice(start, start + 150).map((name) => {
    const file = new URL(`${name.codePointAt(0).toString(16)}.json`, target);
    return copyFile(join(dataRoot, name), file);
  }));
}
console.log(`笔顺数据已就绪（${files.length.toLocaleString('en-US')} 字）`);
