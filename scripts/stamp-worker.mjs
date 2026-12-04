import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';

const marker = '/* BUILD_CONFIG */ null';
const examples = ['永', '水', '好', '行', '龍'];

export async function stampWorker(root, dataVersion) {
  const worker = new URL('sw.js', root);
  const source = await readFile(worker, 'utf8');
  if (source.split(marker).length !== 2) throw new Error('Invalid service worker build marker');

  const assets = (await readdir(new URL('assets/', root))).sort().map(file => `assets/${file}`);
  const shell = [
    'index.html', 'manifest.webmanifest', 'piggymi.webp', 'app-192.png', 'app-512.png', 'apple-touch-icon.png',
    ...assets, ...examples.map(character => `hanzi/${character.codePointAt(0).toString(16)}.json`),
  ];

  const hash = createHash('sha256').update(dataVersion).update(source);
  for (const path of shell) {
    hash.update(path).update(await readFile(new URL(path, root)));
  }
  const release = hash.digest('hex').slice(0, 20);
  const build = JSON.stringify({ release, dataVersion, shell });
  await writeFile(worker, source.replace(marker, build));
}
