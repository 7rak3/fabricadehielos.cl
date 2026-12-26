// Comprime los cuadros del vaso para computador (d-NN) y celular (m-NN).
// Uso: node scripts/vaso/codifica.mjs <carpeta con v-NN.png> [destino]
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import sharp from 'sharp';

const [de, a = 'public/vaso'] = process.argv.slice(2);
mkdirSync(a, { recursive: true });
const cuadros = readdirSync(de).filter((f) => /^v-\d\d\.png$/.test(f));
const peso = { d: 0, m: 0 };
let k = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (k < cuadros.length) {
    const f = cuadros[k++], n = f.slice(2, 4);
    for (const [t, w, h, quality] of [['d', 720, 900, 52], ['m', 480, 600, 50]]) {
      const ruta = `${a}/${t}-${n}.avif`;
      await sharp(`${de}/${f}`).resize(w, h).avif({ quality, effort: 4, chromaSubsampling: '4:2:0' }).toFile(ruta);
      peso[t] += statSync(ruta).size;
    }
  }
}));
console.log(`${cuadros.length} cuadros: ${Math.round(peso.d / 1024)} KB computador, ${Math.round(peso.m / 1024)} KB celular`);
