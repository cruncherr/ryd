// Buduje wersję próbną działu Projekty: ten sam kod co w panelu, ale z danymi w pamięci przeglądarki zamiast bazy sklepu.
// Użycie: node deploy/proba/build.mjs <katalog wyjściowy>
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '../..')
const out = path.resolve(process.argv[2] ?? 'proba-dist')
const require = createRequire(path.join(root, 'package.json'))
const fromVite = createRequire(require.resolve('vitest/package.json'))
const load = (name) => {
  try {
    return require(name)
  } catch {
    return createRequire(fromVite.resolve('vite'))(name)
  }
}
const esbuild = load('esbuild')
const tailwind = require('@tailwindcss/postcss')
const postcss = createRequire(require.resolve('@tailwindcss/postcss'))('postcss')

const here = (file) => path.join(import.meta.dirname, file)
/** Co w przeglądarce trzeba podmienić: serwer, baza, pliki i nawigacja Next.js. */
const SWAPS = {
  'next/link': 'next.tsx',
  'next/navigation': 'next.tsx',
  'next/dynamic': 'dynamic.tsx',
  'next/cache': 'next.tsx',
  '@/lib/payload': 'baza.ts',
  '@/lib/queries': 'baza.ts',
  '@/lib/production/session': 'baza.ts',
  '@/lib/production/lock': 'baza.ts',
  '@/lib/production/actions': 'praca.ts',
  '@/components/office/PrintButton': 'druk.tsx',
  './photos': 'zdjecia.ts',
  './photoUrl': 'zdjecia.ts',
  './reading': 'odczyt.ts',
  crypto: 'node.ts',
  util: 'node.ts',
}
const swap = {
  name: 'wersja-probna',
  setup(build) {
    build.onResolve({ filter: /.*/ }, ({ path: name }) => (SWAPS[name] ? { path: here(SWAPS[name]) } : undefined))
    // Pliki czytnika PDF leżą obok strony.
    build.onLoad({ filter: /components\/projects\/pdf\.ts$/ }, async ({ path: file }) => ({
      contents: (await readFile(file, 'utf8')).replace(/new URL\('pdfjs-dist\/[^']*\/([^'/]+)', import\.meta\.url\)/g, (_, name) => `new URL('${name.replace(/\.mjs$/, '.js')}', document.baseURI)`),
      loader: 'ts',
    }))
  },
}

await mkdir(out, { recursive: true })
const css = path.join(root, 'src/app/(frontend)/globals.css')
const [, styles] = await Promise.all([
  esbuild.build({
    absWorkingDir: root,
    entryPoints: { app: here('start.tsx') },
    outdir: out,
    bundle: true,
    format: 'esm',
    minify: true,
    jsx: 'automatic',
    target: 'es2022',
    legalComments: 'none',
    tsconfig: path.join(root, 'tsconfig.json'),
    define: { 'process.env.NODE_ENV': '"production"', 'process.env.AI_GATEWAY_MODEL': '"proba"' },
    plugins: [swap],
  }),
  postcss([tailwind({ base: root, optimize: true })]).process(await readFile(css, 'utf8'), { from: css }),
])
const pdf = path.dirname(require.resolve('pdfjs-dist/package.json'))
await Promise.all([
  writeFile(path.join(out, 'app.css'), styles.css.replaceAll('/fonts/', './')),
  copyFile(here('index.html'), path.join(out, 'index.html')),
  copyFile(path.join(pdf, 'build/pdf.worker.min.mjs'), path.join(out, 'pdf.worker.min.js')),
  ...['jbig2.wasm', 'openjpeg.wasm'].map((name) => copyFile(path.join(pdf, 'wasm', name), path.join(out, name))),
  ...['fraunces-roman', 'fraunces-italic', 'inter-roman'].map((name) => copyFile(path.join(root, `public/fonts/${name}.woff2`), path.join(out, `${name}.woff2`))),
])
