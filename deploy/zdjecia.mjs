// Zdjęcia dołączone do projektu (seed/media) zamienia na gotowe pliki WebP w kilku szerokościach i kładzie w public/zdjecia.
// Dzięki temu sklep nie zależy od magazynu plików ani od limitów przeliczania zdjęć na hostingu.
// Działa sam przed `pnpm dev` i `pnpm build`. Gotowe pliki zostają w pamięci podręcznej, więc kolejne razy trwają chwilę.
// Po dodaniu zdjęć do seed/media: node deploy/zdjecia.mjs --lista (odświeża src/lib/photoList.json).
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import sharp from 'sharp'

const root = path.resolve(import.meta.dirname, '..')
const SOURCE = path.join(root, 'seed', 'media')
const TARGET = path.join(root, 'public', 'zdjecia')
const CACHE = path.join(root, 'node_modules', '.cache', 'zdjecia')
const LIST = path.join(root, 'src', 'lib', 'photoList.json')
/** Te same szerokości zna `photoLoader` w src/lib/photos.ts. Oprócz nich powstaje plik w pełnej szerokości zdjęcia. */
const WIDTHS = [256, 480, 828, 1200]
const QUALITY = 80

const started = performance.now()
const files = (await readdir(SOURCE, { recursive: true })).filter((file) => file.endsWith('.jpg')).sort()
const names = files.map((file) => path.basename(file))
const repeated = names.filter((name, index) => names.indexOf(name) !== index)
if (repeated.length > 0) throw new Error(`Dwa zdjęcia o tej samej nazwie: ${repeated.join(', ')}`)

// Szerokość i rozmiar pliku mówią sklepowi, że zdjęcie w bibliotece to nadal to samo zdjęcie, a nie podmienione w panelu.
const list = {}
const work = []
for (const [index, file] of files.entries()) {
  const input = await readFile(path.join(SOURCE, file))
  const { width } = await sharp(input).metadata()
  list[names[index]] = [width, input.length]
  work.push({ file: path.join(SOURCE, file), name: names[index].replace(/\.jpg$/, ''), width, hash: createHash('sha1').update(input).digest('hex').slice(0, 16) })
}

if (process.argv.includes('--lista')) {
  await writeFile(LIST, `{\n${Object.entries(list).map(([name, value]) => `  ${JSON.stringify(name)}: ${JSON.stringify(value)}`).join(',\n')}\n}\n`)
  console.log(`Lista zdjęć: ${names.length}`)
  process.exit(0)
}
if (JSON.stringify(list) !== JSON.stringify(JSON.parse(await readFile(LIST, 'utf8')))) throw new Error('Lista zdjęć jest nieaktualna. Uruchom: node deploy/zdjecia.mjs --lista')

await rm(TARGET, { recursive: true, force: true })
await mkdir(CACHE, { recursive: true })
for (const width of new Set([...WIDTHS, ...work.map((photo) => photo.width)])) await mkdir(path.join(TARGET, String(width)), { recursive: true })

let made = 0
async function prepare({ file, name, width, hash }) {
  await copyFile(file, path.join(TARGET, String(width), `${name}.jpg`))
  for (const size of [...WIDTHS.filter((step) => step < width), width]) {
    const cached = path.join(CACHE, `${hash}-${size}-q${QUALITY}.webp`)
    const target = path.join(TARGET, String(size), `${name}.webp`)
    try {
      await copyFile(cached, target)
    } catch {
      const part = `${cached}.${process.pid}`
      await sharp(file).resize({ width: size, withoutEnlargement: true }).webp({ quality: QUALITY }).toFile(part)
      await rename(part, cached)
      await copyFile(cached, target)
      made += 1
    }
  }
}
await Promise.all(
  Array.from({ length: Math.max(2, os.availableParallelism()) }, async () => {
    for (let photo = work.pop(); photo; photo = work.pop()) await prepare(photo)
  }),
)
console.log(`Zdjęcia sklepu: ${names.length}, nowych plików: ${made}, ${Math.round((performance.now() - started) / 100) / 10} s`)
