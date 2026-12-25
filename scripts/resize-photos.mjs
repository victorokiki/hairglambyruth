// Makes the photo sizes the site serves, from the originals in src/assets/photos.
// The widths must match deviceSizes in next.config.mjs. Runs by itself before `npm run dev` and `npm run build`.
import { mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const WIDTHS = [500, 750, 1000, 1500];
const from = 'src/assets/photos';
const to = 'public/photos';

await mkdir(to, { recursive: true });

let made = 0;
for (const file of await readdir(from)) {
  if (path.extname(file) !== '.webp') continue;
  const source = path.join(from, file);
  const sourceTime = (await stat(source)).mtimeMs;

  for (const width of WIDTHS) {
    const target = path.join(to, `${path.basename(file, '.webp')}-${width}.webp`);
    const existing = await stat(target).catch(() => null);
    if (existing && existing.mtimeMs >= sourceTime) continue;

    // A photo narrower than a width keeps its own size, so every width has a file to serve.
    await sharp(source).resize({ width, withoutEnlargement: true }).webp({ quality: 75 }).toFile(target);
    made++;
  }
}
console.log(made ? `Made ${made} photo sizes.` : 'Photo sizes are up to date.');
