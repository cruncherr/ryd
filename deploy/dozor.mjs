// Codzienny dozór sklepu: otwiera wszystkie strony i zdjęcia, porównuje ceny i pilnuje promocji.
// Tylko czyta. Uruchomienie: node deploy/dozor.mjs [--dostawca]
//   --dostawca  porównuje też ceny materacy z cenami producenta (raz w tygodniu wystarczy)
//   ADRES       inny adres sklepu, np. ADRES=http://localhost:3000
// Bez pakietów z node_modules, więc działa zaraz po pobraniu repozytorium.
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const DAY = 86_400_000
const SUPPLIER = 'https://www.fdm.pl/produkt/'
/** Adresy, które u producenta brzmią inaczej niż w sklepie. */
const SUPPLIER_SLUGS = {
  'materac-piankowy-oria': 'materac-piankowy-oria-1',
  'materac-skladany-turystyczny-120x200': 'materac-turystyczny-120x200',
  'materac-skladany-turystyczny-80x200': 'materac-turystyczny-80x200',
}
const PAGES = ['/', '/sklep', '/szukaj', '/ulubione', '/tkaniny', '/koszyk', '/zamowienie', '/kontakt', '/regulamin', '/dostawa-i-platnosci', '/robots.txt', '/sitemap.xml', '/admin/login']
/** Tych danych nikt z zewnątrz nie może przeczytać. */
const PRIVATE = ['/api/orders', '/api/messages', '/api/withdrawals', '/api/discount-codes', '/api/employees', '/api/users', '/api/payouts', '/api/reports', '/api/invoices']

/** Cena, którą sklep powinien dziś pokazać. */
export function priceToday(product, now = new Date()) {
  const { price, salePrice, saleStartsAt, saleEndsAt } = product
  const active = salePrice != null && salePrice < price && (!saleStartsAt || new Date(saleStartsAt) <= now) && (!saleEndsAt || new Date(saleEndsAt) > now)
  return active ? salePrice : price
}

/** Ceny, od których może zaczynać się strona produktu: z dopłatą (w procentach) za tkaninę ze zdjęć i za rozmiar. */
export function possiblePrices(product, percents = new Map(), now = new Date()) {
  const base = priceToday(product, now)
  // Dopłata zaokrąglona do 10 zł, tak jak `fabricSurcharge` w src/lib/configurator.ts.
  const withFabric = [0, ...product.variants.map((variant) => Math.round((base * (percents.get(variant.fabricLink) ?? 0)) / 1000) * 10)]
  const withSize = product.sizes.length > 0 ? product.sizes.map((size) => size.priceDelta ?? 0) : [0]
  return new Set(withFabric.flatMap((fabric) => withSize.map((size) => base + fabric + size)))
}

/** Uwagi do promocji: bez końca, kończące się i takie, które już minęły. */
export function promotionNotes(products, now = new Date()) {
  return products.flatMap(({ title, salePrice, saleEndsAt }) => {
    if (salePrice == null) return []
    if (!saleEndsAt) return [`${title}: promocja ${salePrice} zł nie ma daty końca. Stała obniżka przestaje być promocją.`]
    const days = Math.ceil((new Date(saleEndsAt) - now) / DAY)
    if (days <= 0) return [`${title}: promocja się skończyła, sklep pokazuje cenę regularną. Usuń cenę promocyjną albo ustaw nowy termin.`]
    return days <= 5 ? [`${title}: promocja ${salePrice} zł kończy się za ${days} dni.`] : []
  })
}

/** Ceny z danych dla Google: `price` albo zakres wersji. */
export function structuredPrices(page) {
  const found = []
  const visit = (node) => {
    if (Array.isArray(node)) return node.forEach(visit)
    if (!node || typeof node !== 'object') return
    if (node.offers) for (const offer of [node.offers].flat()) for (const key of ['price', 'lowPrice', 'highPrice']) if (offer[key] != null) found.push(Number(offer[key]))
    if (node['@graph']) visit(node['@graph'])
    if (node.hasVariant) visit(node.hasVariant)
  }
  for (const [, json] of page.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) visit(JSON.parse(json))
  return found
}

/** Ceny wersji, które producent teraz sprzedaje; `null`, gdy strona wygląda inaczej niż zwykle. */
export function supplierPrices(page) {
  const start = page.indexOf('shopProductVariantList = ')
  if (start < 0) return null
  const from = page.indexOf('[', start)
  let depth = 0
  let quoted = false
  for (let i = from; i < page.length; i++) {
    const char = page[i]
    if (quoted) {
      if (char === '\\') i++
      else if (char === '"') quoted = false
    } else if (char === '"') quoted = true
    else if (char === '[') depth++
    else if (char === ']' && --depth === 0) {
      const variants = JSON.parse(page.slice(from, i + 1))
      return [...new Set(variants.filter((variant) => variant.forSale).map((variant) => Number(variant.priceGross)))].sort((a, b) => a - b)
    }
  }
  return null
}

async function inParallel(items, count, work) {
  const results = []
  let next = 0
  await Promise.all(
    Array.from({ length: count }, async () => {
      while (next < items.length) {
        const index = next++
        results[index] = await work(items[index])
      }
    }),
  )
  return results
}

/** Pobiera adres; przy błędzie sieci lub serwera próbuje jeszcze raz, żeby nie robić fałszywego alarmu. */
async function open(url, { retry = true } = {}) {
  const started = performance.now()
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: 'follow' })
    const body = response.headers.get('content-type')?.startsWith('image') ? (await response.arrayBuffer(), '') : await response.text()
    if (response.status >= 500 && retry) return open(url, { retry: false })
    return { status: response.status, type: response.headers.get('content-type') ?? '', body, ms: Math.round(performance.now() - started) }
  } catch (error) {
    return retry ? open(url, { retry: false }) : { status: 0, type: '', body: '', ms: Math.round(performance.now() - started), error: error.message }
  }
}

async function checkShop(base) {
  const list = async (name) => {
    const { status, body } = await open(`${base}/api/${name}?limit=1000&depth=0`)
    if (status !== 200) throw new Error(`Sklep nie odpowiada: ${name}, kod ${status}`)
    return JSON.parse(body).docs
  }
  const [all, categories, fabrics] = await Promise.all([list('products'), list('categories'), list('fabrics')])
  const percents = new Map(fabrics.map((fabric) => [fabric.id, fabric.surchargePercent ?? 0]))
  const products = all.filter((product) => product._status !== 'draft')
  const problems = []
  const images = new Set()
  const paths = [...PAGES, ...categories.map(({ slug }) => `/sklep/${slug}`), ...products.map(({ slug }) => `/produkt/${slug}`)]
  const bySlug = new Map(products.map((product) => [`/produkt/${product.slug}`, product]))
  const pages = await inParallel(paths, 8, async (path) => {
    const page = await open(base + path)
    if (page.status !== 200) problems.push(`${path}: strona nie działa (kod ${page.status}).`)
    for (const [src] of page.body.matchAll(/\/_next\/image\?url=[^" ]+?w=640[^" ]*/g)) images.add(src.replaceAll('&amp;', '&'))
    const product = bySlug.get(path)
    if (product && page.status === 200) {
      const allowed = possiblePrices(product, percents)
      const google = structuredPrices(page.body)
      // Produkty bez wyboru koloru i rozmiaru nie mają atrybutu z ceną, więc bierzemy ją z danych dla Google.
      const shown = Number(/data-price="([\d.]+)"/.exec(page.body)?.[1] ?? google[0])
      if (!allowed.has(shown)) problems.push(`${path}: na stronie ${shown || 'brak ceny'}, a z panelu wychodzi ${[...allowed].join(' lub ')} zł.`)
      if (!google.includes(shown)) problems.push(`${path}: dane dla Google nie mają ceny ze strony (${shown || 'brak'}).`)
    }
    return { path, ms: page.ms }
  })
  const [pictures, closed] = await Promise.all([
    inParallel([...images], 8, async (src) => ({ src, page: await open(base + src) })),
    inParallel(PRIVATE, 4, async (path) => ({ path, page: await open(base + path) })),
  ])
  for (const { src, page } of pictures) if (page.status !== 200 || !page.type.startsWith('image')) problems.push(`Zdjęcie nie działa: ${decodeURIComponent(src)}`)
  for (const { path, page } of closed) if (page.status === 200) problems.push(`PILNE: ${path} jest dostępne bez logowania.`)
  pages.sort((a, b) => b.ms - a.ms)
  return { products, problems, pages: pages.length, images: pictures.length, slowest: pages.slice(0, 3) }
}

async function checkSupplier(products) {
  const mine = new Set(JSON.parse(await readFile(new URL('../src/seed/mattresses.json', import.meta.url), 'utf8')).map((item) => item.slug))
  const notes = await inParallel(products.filter((product) => mine.has(product.slug)), 3, async (product) => {
    const page = await open(SUPPLIER + (SUPPLIER_SLUGS[product.slug] ?? product.slug))
    const theirs = page.status === 200 ? supplierPrices(page.body) : null
    if (page.status === 404) return `${product.title}: producent usunął ten model.`
    if (!theirs) return `${product.title}: nie udało się odczytać ceny producenta (kod ${page.status}).`
    if (theirs.length === 0) return `${product.title}: producent chwilowo go nie sprzedaje.`
    const ours = product.sizes.map((size) => product.price + (size.priceDelta ?? 0))
    const added = theirs.filter((price) => !ours.includes(price))
    return added.length > 0 ? `${product.title}: u producenta ${theirs[0]}–${theirs.at(-1)} zł, w sklepie ${Math.min(...ours)}–${Math.max(...ours)} zł. Nowe ceny: ${added.slice(0, 6).join(', ')}.` : null
  })
  return { checked: notes.length, notes: notes.filter(Boolean) }
}

async function main() {
  const base = process.env.ADRES ?? 'https://sklep-veluro.vercel.app'
  const shop = await checkShop(base)
  const [supplier, report] = await Promise.all([process.argv.includes('--dostawca') ? checkSupplier(shop.products) : null, open(`${base}/api/raport`)])
  const result = {
    adres: base,
    sprawdzono: { produkty: shop.products.length, strony: shop.pages, zdjecia: shop.images },
    problemy: shop.problems,
    promocje: promotionNotes(shop.products),
    najwolniejszeStrony: shop.slowest,
    producent: supplier ?? 'pominięto (uruchom z --dostawca)',
    raport: report.status === 200 ? JSON.parse(report.body) : `brak dostępu (kod ${report.status}): właściciel nie zapisał jeszcze klucza do raportu`,
  }
  console.log(JSON.stringify(result, null, 2))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
