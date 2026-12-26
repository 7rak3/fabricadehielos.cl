import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const fav = readFileSync('public/favicon.svg');
for (const [n, s] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]]) {
  await sharp(fav, { density: 400 }).resize(s, s).png().toFile(`public/${n}.png`);
}
