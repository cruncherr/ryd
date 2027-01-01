// Codzienny dozór sklepu: otwiera wszystkie strony i zdjęcia, porównuje ceny i pilnuje promocji.
// Uruchomienie: node deploy/dozor.mjs (inny adres sklepu: ADRES=http://localhost:3000)
// Czyta sklep, a na początku prosi go o uzgodnienie cen z harmonogramem kampanii (sklep robi to też sam, przy wizytach).
// Bez pakietów z node_modules, więc działa zaraz po pobraniu repozytorium.
import { pathToFileURL } from 'node:url'

import { FALLBACK_HOST, servingHost, STORE_HOST } from './adresy.mjs'

const PAGES = ['/', '/sklep', '/szukaj', '/ulubione', '/tkaniny', '/koszyk', '/zamowienie', '/kontakt', '/poradnik', '/regulamin', '/dostawa-i-platnosci', '/robots.txt', '/sitemap.xml', '/admin/login']
/** Tych danych nikt z zewnątrz nie może przeczytać. */
const PRIVATE = ['/api/orders', '/api/messages', '/api/withdrawals', '/api/discount-codes', '/api/employees', '/api/users', '/api/payouts', '/api/reports', '/api/invoices', '/api/campaigns', '/api/proposals', '/api/audit-log', '/api/absences', '/api/plan-steps', '/api/work-days']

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

const plural = (count) => (count === 1 ? 'produkt' : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14) ? 'produkty' : 'produktów')

/** Uwagi do promocji: bez końca, kończące się i takie, które już minęły. Kampania obejmuje wiele produktów, więc liczymy je razem. */
export function promotionNotes(products, now = new Date()) {
  const notes = []
  const groups = new Map()
  for (const { title, price, salePrice, saleStartsAt, saleEndsAt } of products) {
    if (salePrice == null || salePrice >= price) continue
    if (!saleEndsAt) notes.push(`${title}: promocja ${salePrice} zł nie ma daty końca. Stała obniżka przestaje być promocją.`)
    else {
      const key = `${saleStartsAt ?? ''}|${saleEndsAt}`
      groups.set(key, { from: saleStartsAt, to: saleEndsAt, count: (groups.get(key)?.count ?? 0) + 1 })
    }
  }
  const day = (value) => new Date(value).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', timeZone: 'Europe/Warsaw' })
  for (const { from, to, count } of groups.values()) {
    const what = `${count} ${plural(count)}`
    if (new Date(to) <= now) notes.push(`Promocja do ${day(to)} już minęła, a ${what} wciąż ma wpisaną cenę promocyjną.`)
    else if (from && new Date(from) > now) notes.push(`Od ${day(from)} promocja obejmie ${what}.`)
    else notes.push(`Trwa promocja do ${day(to)}: ${what}.`)
  }
  return notes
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
  const own = new Map()
  const paths = [...PAGES, ...categories.map(({ slug }) => `/sklep/${slug}`), ...products.map(({ slug }) => `/produkt/${slug}`)]
  const bySlug = new Map(products.map((product) => [`/produkt/${product.slug}`, product]))
  const pages = await inParallel(paths, 8, async (path) => {
    const page = await open(base + path)
    if (page.status !== 200) problems.push(`${path}: strona nie działa (kod ${page.status}).`)
    for (const [src] of page.body.matchAll(/\/_next\/image\?url=[^" ]+?w=640[^" ]*/g)) images.add(src.replaceAll('&amp;', '&'))
    // Zdjęcia z projektu mają kilka gotowych szerokości; sprawdzamy najmniejszą, żeby nie zużywać transferu.
    for (const [, width, name] of page.body.matchAll(/\/zdjecia\/(\d+)\/([\w-]+)\.webp/g)) own.set(name, Math.min(Number(width), own.get(name) ?? Infinity))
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
    inParallel([...images, ...[...own].map(([name, width]) => `/zdjecia/${width}/${name}.webp`)], 8, async (src) => ({ src, page: await open(base + src) })),
    inParallel(PRIVATE, 4, async (path) => ({ path, page: await open(base + path) })),
  ])
  for (const { src, page } of pictures) if (page.status !== 200 || !page.type.startsWith('image')) problems.push(`Zdjęcie nie działa: ${decodeURIComponent(src)}`)
  for (const { path, page } of closed) if (page.status === 200) problems.push(`PILNE: ${path} jest dostępne bez logowania.`)
  pages.sort((a, b) => b.ms - a.ms)
  return { products, problems, pages: pages.length, images: pictures.length, slowest: pages.slice(0, 3) }
}

async function main() {
  // Gdy domena przestanie prowadzić do sklepu, sprawdzamy adres startowy i zgłaszamy domenę jako problem.
  const host = process.env.ADRES ? null : await servingHost(STORE_HOST)
  const base = process.env.ADRES ?? `https://${host ?? FALLBACK_HOST}`
  const campaigns = await fetch(`${base}/api/harmonogram`, { method: 'POST' }).then((response) => response.json()).catch(() => null)
  const shop = await checkShop(base)
  const report = await open(`${base}/api/raport`)
  if (!process.env.ADRES && !host) shop.problems.unshift(`PILNE: domena ${STORE_HOST} nie otwiera sklepu.`)
  const result = {
    adres: base,
    sprawdzono: { produkty: shop.products.length, strony: shop.pages, zdjecia: shop.images },
    problemy: shop.problems,
    harmonogram: campaigns ?? 'nie udało się uruchomić harmonogramu kampanii',
    promocje: promotionNotes(shop.products),
    najwolniejszeStrony: shop.slowest,
    raport: report.status === 200 ? JSON.parse(report.body) : `brak dostępu (kod ${report.status}): właściciel nie zapisał jeszcze klucza do raportu`,
  }
  console.log(JSON.stringify(result, null, 2))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
