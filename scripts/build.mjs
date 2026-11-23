import { build } from 'esbuild';
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const carpeta = root + 'public/assets';
await mkdir(carpeta, { recursive: true });
const entradas = [...(await readdir(root + 'public/js')).filter(n => n.endsWith('.js')).map(n => 'js/' + n),
    ...(await readdir(root + 'public')).filter(n => n.endsWith('.css'))];
const archivos = [];
for (const entrada of entradas) {
    const nombre = entrada.split('/').pop().replace(/\.(js|css)$/, '.min.$1');
    const resultado = await build({ entryPoints: [root + 'public/' + entrada], minify: true,
        target: 'es2020', write: false, legalComments: 'none' });
    const bytes = resultado.outputFiles[0].contents;
    const original = await readFile(root + 'public/' + entrada);
    await writeFile(carpeta + '/' + nombre, bytes);
    archivos.push({ original: '/' + entrada, salida: '/assets/' + nombre, bytes_original: original.length,
        bytes_min: bytes.length, bytes_gzip: gzipSync(bytes).length,
        sha256: createHash('sha256').update(bytes).digest('hex') });
}
await writeFile(carpeta + '/manifest.json', JSON.stringify({ generado_en: new Date().toISOString(), archivos }, null, 2));
console.log('Minificación completada:', archivos.length, 'archivos.');
