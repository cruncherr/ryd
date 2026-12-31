// Buduje aplikację do katalogu plików, które można położyć na dowolnym serwerze albo na stronie w Claude.
// Użycie: node build.mjs <katalog wyjściowy>
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'

import tailwind from '@tailwindcss/postcss'
import { build } from 'esbuild'
import postcss from 'postcss'

const root = import.meta.dirname
const out = path.resolve(process.argv[2] ?? 'dist')
const pdf = path.dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))
const css = path.join(root, 'src/app.css')

await rm(path.join(out, 'app'), { recursive: true, force: true })
await mkdir(out, { recursive: true })
const [, styles] = await Promise.all([
  build({
    absWorkingDir: root,
    entryPoints: { app: 'src/start.tsx' },
    outdir: out,
    bundle: true,
    // Widok 3D, czytnik PDF i zapis PDF dociągają się dopiero, gdy są potrzebne.
    splitting: true,
    chunkNames: 'app/[name]-[hash]',
    format: 'esm',
    minify: true,
    jsx: 'automatic',
    target: 'es2022',
    legalComments: 'none',
    define: { 'process.env.NODE_ENV': '"production"' },
  }),
  postcss([tailwind({ base: root, optimize: true })]).process(await readFile(css, 'utf8'), { from: css }),
])
await Promise.all([
  writeFile(path.join(out, 'app.css'), styles.css),
  copyFile(path.join(root, 'index.html'), path.join(out, 'index.html')),
  copyFile(path.join(pdf, 'build/pdf.worker.min.mjs'), path.join(out, 'pdf.worker.min.js')),
  ...['jbig2.wasm', 'openjpeg.wasm'].map((name) => copyFile(path.join(pdf, 'wasm', name), path.join(out, name))),
  ...['fraunces-roman', 'fraunces-italic', 'inter-roman'].map((name) => copyFile(path.join(root, `fonts/${name}.woff2`), path.join(out, `${name}.woff2`))),
])
