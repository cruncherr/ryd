// Przechodzi całą aplikację w przeglądarce, na komputerze i telefonie, z podstawioną bazą, zdjęciami i odczytem Claude.
// Użycie: pnpm test:app [katalog na zrzuty ekranu] [calosc|edytor|kreator]. Wymaga Playwrighta z Chromium zainstalowanego w systemie.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const dist = path.join(import.meta.dirname, '../dist')
const shots = process.argv[2]
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', wasm: 'application/wasm', woff2: 'font/woff2' }
/** Tak samo ciasno jak na stronie w Claude: żadnych połączeń na zewnątrz. */
const POLICY = "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src data: blob: 'self'; font-src 'self' data:; connect-src 'self' blob: data:; worker-src 'self' blob:"

const server = http.createServer((request, response) => {
  const file = path.join(dist, request.url === '/' ? 'index.html' : request.url.split('?')[0])
  if (!existsSync(file)) return response.writeHead(404).end()
  response.writeHead(200, { 'content-type': TYPES[file.split('.').pop()], 'content-security-policy': POLICY }).end(readFileSync(file))
})
await new Promise((resolve) => server.listen(0, resolve))
const address = `http://localhost:${server.address().port}/`

/** Baza strony: przyjmuje tylko czysty JSON do 256 KiB i jeden zapis dokumentu naraz, a oddaje zamrożone dane. */
function fakeClaude() {
  const busy = new Set()
  const read = (key) => JSON.parse(localStorage.getItem(key), (_, value) => Object.freeze(value))
  const snapshot = (key) => ({ exists: localStorage.getItem(key) !== null, data: () => read(key) ?? undefined })
  const clean = (value) => value === null || ['string', 'boolean'].includes(typeof value) || (typeof value === 'number' && Number.isFinite(value)) || (typeof value === 'object' && [Object.prototype, Array.prototype].includes(Object.getPrototypeOf(value)) && Object.values(value).every(clean))
  const write = async (key, run) => {
    if (busy.has(key)) throw Object.assign(new Error(key), { code: 'aborted' })
    busy.add(key)
    await new Promise((resolve) => setTimeout(resolve, 15))
    run()
    busy.delete(key)
  }
  const tools = {
    db: {
      doc: (key) => ({
        get: async () => snapshot(key),
        set: async (row) => {
          if (!clean(row) || JSON.stringify(row).length > 256 * 1024) throw Object.assign(new Error(key), { code: 'invalid_argument' })
          return write(key, () => localStorage.setItem(key, JSON.stringify(row)))
        },
        delete: () => write(key, () => localStorage.removeItem(key)),
      }),
      collection: (name) => ({ limit: () => ({ get: async () => ({ docs: Object.keys(localStorage).filter((key) => key.startsWith(`${name}/`)).map(snapshot) }) }) }),
    },
    assets: {
      upload: async (blob) => ({ id: await window.keepAsset([...new Uint8Array(await blob.arrayBuffer())]) }),
      delete: (id) => window.dropAsset(id),
    },
    downloads: { save: async ({ filename, data }) => window.keepFile(filename, [...new Uint8Array(await data.arrayBuffer())]) },
    sample: {
      limits: async () => ({ images: { maxCount: 8 } }),
      json: async (text, { images }) => {
        if (!images) {
          window.asked = [...(window.asked ?? []), text]
          await new Promise((resolve) => setTimeout(resolve, 200))
          if (window.refuse) throw Object.assign(new Error('limit'), { code: 'rate_limited' })
          if (text.includes('Program ułożył')) return text.includes('SŁUPEK') && text.includes('"oven":"pod-plyta"') ? { ok: false, changes: { oven: 'slupek' }, missing: [] } : { ok: true, changes: {}, missing: ['Zmywarka w wyspie: wyspy nie ma w projekcie.'] }
          if (text.includes('prosi o poprawkę')) return { changes: { uppers: 'klapy', lengthA: 'dużo' }, notes: ['Klapy są nad całym blatem.'] }
          return { changes: { lower: 'szuflady', handles: false }, notes: [] }
        }
        window.sentImages = images.length
        const cabinet = (data) => ({ template: 'dolna-1d', name: '', wall: 'A', offset: null, width: null, height: null, depth: null, elevation: null, doors: null, drawers: null, shelves: null, sure: true, ...data })
        return { copies: null, room: { width: 3000, depth: null, height: 2600, sure: true }, openings: [], cabinets: [cabinet({ width: 600 }), cabinet({ template: 'dolna-szuflady', sure: false })], notes: ['Uwaga z rysunku'] }
      },
    },
  }
  window.claude = { use: async (name) => tools[name] ?? null }
}

async function editor({ page, look, open, button, phone }) {
  await button('Dodaj projekt pokazowy').click()
  await page.waitForSelector('canvas')
  const views = page.getByRole('group', { name: 'Widok', exact: true })
  const tools = page.getByRole('group', { name: 'Zakładki narzędzi' })
  const list = page.getByRole('list', { name: 'Elementy projektu' })
  for (const [label, title] of [['Rzut z góry', 'plan'], ['Cztery okna', 'cztery-okna'], ['Widok ściany A', 'sciana']]) {
    await views.getByRole('button', { name: label }).click()
    await page.waitForTimeout(900)
    await look(title)
  }

  // Edytor szafki: pusty korpus, przegroda i półka wskazane w widoku, drzwi, formuła, ukrycie, odrzucenie zmian.
  await tools.getByRole('button', { name: 'Wstaw' }).click()
  await button('Pusta dolna').click()
  const count = await list.locator('li').count()
  await tools.getByRole('button', { name: 'Edytuj' }).click()
  await button('Edytuj szafkę').first().click()
  const tree = page.getByRole('group', { name: 'Drzewo elementów' })
  const scene = page.getByRole('group', { name: 'Widok szafki' })
  const middle = async () => {
    await scene.locator('canvas').waitFor()
    await page.waitForTimeout(900)
    await scene.scrollIntoViewIfNeeded()
    const box = await scene.boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  }
  await button('Przegroda').click()
  await middle()
  await tree.getByRole('button', { name: /Przegroda.*przegroda/ }).first().waitFor()
  await look('edytor-przegroda')
  await button('Podwójne').click()
  await page.getByRole('status').filter({ hasText: 'zasłonią drzwi' }).waitFor()
  await page.waitForTimeout(500)
  await look('edytor-wskaz')
  await button('Anuluj dodawanie').click()
  await button('Formatka').click()
  await page.getByLabel('Długość', { exact: true }).fill('szerokość/2 +')
  await page.getByLabel('Długość', { exact: true }).press('Enter')
  await tree.getByText('błąd').waitFor()
  await page.getByLabel('Długość', { exact: true }).fill('szerokość/2')
  await page.getByLabel('Długość', { exact: true }).press('Enter')
  await tree.getByText('błąd').waitFor({ state: 'detached' })
  await page.getByLabel('Nazwa na liście').fill('Deska próbna')
  await page.getByLabel('Nazwa na liście').press('Enter')
  await look('edytor-formatka')
  const zakladka = page.getByRole('group', { name: 'Zakładki narzędzi' })
  await zakladka.getByRole('button', { name: 'Widok' }).click()
  for (const label of ['Nawierty', 'Okleina']) {
    await button(label).click()
    await page.waitForTimeout(600)
    await look(`edytor-${label}`)
  }
  await button('Zatwierdź').click()
  assert.equal(await list.locator('li').count(), count)
  // Odrzucenie wraca do stanu sprzed wejścia.
  await button('Edytuj szafkę').first().click()
  await tree.getByRole('button', { name: /^Deska próbna/ }).click()
  await button('Usuń element').click()
  await tree.getByText('Deska próbna').waitFor({ state: 'detached' })
  await button('Odrzuć').click()
  await page.waitForTimeout(200)
  await button('Odrzuć').click()
  await page.waitForSelector('canvas', { state: 'detached' })
  // Szablon po rozłożeniu daje te same formatki.
  await list.locator('li button').first().click()
  const total = page.locator('p').filter({ hasText: /szaf(ka|ki|ek) .*formatek.*arkusz/ })
  const whole = await total.innerText()
  await button('Edytuj szafkę').first().click()
  await button('Rozłóż teraz').click()
  await page.waitForTimeout(900)
  await look('edytor-szablon')
  await button('Zatwierdź').click()
  assert.equal(await total.innerText(), whole)
  // Działanie w polu liczby i obrót spacją.
  const width = page.getByLabel(/^Szerokość/).first()
  const old = Number(await width.inputValue())
  await width.fill('+20')
  await width.press('Enter')
  assert.equal(Number(await width.inputValue()), old + 20)
  await button('Cofnij').click()
  if (!phone) {
    await page.locator('body').press('Control+a')
    await page.getByText(`Zaznaczone: ${count}`).waitFor()
    await look('zaznaczone')
    await page.locator('body').press('Escape')
    await views.getByRole('button', { name: 'Widok 3D' }).click()
    await page.waitForTimeout(900)
    const room = page.getByRole('group', { name: 'Wizualizacja 3D projektu' })
    const area = await room.boundingBox()
    await room.click({ button: 'right', position: { x: area.width * 0.58, y: area.height * 0.28 } })
    await page.getByRole('menuitem', { name: 'Zastąp innym meblem' }).click()
    await page.getByText('Wybierz mebel, który zastąpi').waitFor()
    await look('zastap')
    await button('Anuluj', { exact: true }).last().click()
  }
  await page.waitForTimeout(400)
  await page.reload()
  await page.waitForSelector('canvas, svg[role=group]')
  await open('Rozpiska')
  await page.getByText('Deska próbna').first().waitFor()
}

async function planner({ page, look, open, button }) {
  await page.getByRole('link', { name: 'Kreator kuchni' }).click()
  await button('L w prawo').click()
  await page.getByLabel(/^Główna ściana/).fill('3417')
  await page.getByLabel(/^Główna ściana/).press('Enter')
  await page.getByLabel(/^Prawa ściana/).fill('2650')
  await page.getByLabel(/^Prawa ściana/).press('Enter')
  const result = page.getByRole('region', { name: 'Projekt kuchni' })
  const cabinets = async () => (await result.locator('dd').allInnerTexts()).join(' / ')
  await result.getByText('Szafki wypełniają podaną długość').waitFor()
  assert.match(await cabinets(), /Narożna/)
  await look('kreator-wymiary')

  // Opis: AI ustawia założenia, sprawdza wynik i samo dokłada pominięty słupek.
  await page.getByLabel('Czego oczekujesz?').fill('Dużo szuflad, piekarnik SŁUPEK')
  await button('Zrób projekt z opisu').click()
  await page.getByText('AI znalazło różnicę między projektem a opisem i ją poprawiło.').waitFor()
  assert.equal(await page.evaluate(() => window.asked.length), 3)
  assert.match(await cabinets(), /Słupek z piekarnikiem 600/)
  await page.getByText('Zmywarka w wyspie').waitFor()
  await page.waitForTimeout(1200)
  await look('kreator-opis')
  for (const [label, title] of [['Z góry', 'kreator-rzut'], ['Ściana A', 'kreator-sciana'], ['Ściana B', 'kreator-bok']]) {
    await result.getByRole('button', { name: label }).click()
    await page.waitForTimeout(300)
    await look(title)
  }
  // Poprawka zdaniem; wymiar spoza zakresu nie psuje projektu.
  await page.getByLabel('Co poprawić?').fill('Górne szafki z klapami')
  await button('Popraw projekt').click()
  await page.getByText('Klapy są nad całym blatem.').waitFor()
  assert.equal(await page.getByLabel(/^Główna ściana/).inputValue(), '3417')
  await button('Wariant 2').click()
  await result.getByText('Szafki po kolei').scrollIntoViewIfNeeded()
  await look('kreator-poprawka')
  await button('Cofnij zmianę').click()
  await page.getByText('Klapy są nad całym blatem.').waitFor({ state: 'detached' })
  // Bez AI opis czytają słowa kluczowe.
  await page.evaluate(() => (window.refuse = true))
  await page.getByLabel('Co poprawić?').fill('bez szafek górnych')
  await button('Popraw projekt').click()
  await page.getByText(/Limit użycia Claude .* po słowach kluczowych/).waitFor()
  assert.doesNotMatch(await cabinets(), /górne/)
  await button('Cofnij zmianę').click()
  const order = await cabinets()
  await button('Zapisz jako projekt').click()
  for (const [label, value] of [['Imię klienta', 'Ewa'], ['Nazwisko klienta', 'Testowa'], ['Ulica, numer', 'Krótka 2'], ['Kod pocztowy', '00-950'], ['Miejscowość', 'Warszawa']]) await page.getByLabel(label).fill(value)
  await look('kreator-klient')
  await button('Utwórz projekt').click()
  await page.getByRole('group', { name: 'Wizualizacja 3D projektu' }).waitFor()
  await page.waitForTimeout(1200)
  await look('kreator-edytor')
  assert.equal(await page.getByText(/nachodzi na|wychodzi poza/).count(), 0)

  // W edytorze kreator pamięta założenia, a wstawienie można cofnąć.
  const list = page.getByRole('list', { name: 'Elementy projektu' })
  const before = await list.locator('li').count()
  await page.getByRole('group', { name: 'Zakładki narzędzi' }).getByRole('button', { name: 'Wstaw' }).click()
  await button('Kreator kuchni').click()
  assert.equal(await cabinets(), order)
  await button('Prosta').click()
  await button('Wstaw do projektu').click()
  await list.waitFor()
  assert.notEqual(await list.locator('li').count(), before)
  await button('Cofnij').click()
  assert.equal(await list.locator('li').count(), before)
  await page.waitForTimeout(1000)
  await page.reload()
  await page.waitForSelector('canvas')
  assert.equal(await list.locator('li').count(), before)
  await open('Rozpiska')
  await page.getByText('Zawias z prowadnikiem').first().waitFor()
  await look('kreator-rozpiska')
}

/** `part`: 'edytor' sprawdza edytor, 'kreator' układanie kuchni, 'calosc' resztę aplikacji. Idą równolegle, każda w swojej przeglądarce. */
async function walk(device, part, options) {
  const name = `${device}-${part}`
  const browser = await chromium.launch()
  const context = await browser.newContext(options)
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  const problems = []
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
  page.on('pageerror', (error) => problems.push(error.message))
  const assets = new Map()
  const files = new Map()
  await page.exposeFunction('keepAsset', (bytes) => (assets.set(`a${assets.size + 1}`, Buffer.from(bytes)), `a${assets.size}`))
  await page.exposeFunction('dropAsset', (id) => void assets.delete(id))
  await page.exposeFunction('keepFile', (filename, bytes) => void files.set(filename, Buffer.from(bytes)))
  await page.route('**/_blob/*', (route) => {
    const body = assets.get(route.request().url().split('/').pop())
    return body ? route.fulfill({ body, contentType: 'image/jpeg' }) : route.fulfill({ status: 404 })
  })
  await page.addInitScript(fakeClaude)

  const look = async (title) => {
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(extra <= 0, `${title}: strona wystaje o ${extra} px`)
    const unused = await page.evaluate(() => document.documentElement.clientWidth - document.querySelector('header').offsetWidth)
    assert.equal(unused, 0, `${title}: strona nie wypełnia okna`)
    if (shots) await page.screenshot({ path: path.join(shots, `${name}-${title}.png`) })
  }
  const open = (title) => page.getByRole('navigation', { name: 'Projekt' }).getByRole('link', { name: title }).click()
  const button = (title) => page.getByRole('button', { name: title })
  const file = async (filename) => {
    for (let count = 0; !files.has(filename) && count < 150; count += 1) await page.waitForTimeout(100)
    assert.ok(files.has(filename), `brak pliku ${filename}`)
    return files.get(filename)
  }

  try {
    await page.goto(address)
    await button('Dodaj projekt pokazowy').waitFor()
    await look('pusta-lista')
    if (part !== 'calosc') {
      await (part === 'edytor' ? editor : planner)({ page, look, open, button, phone: device === 'telefon' })
      assert.deepEqual(problems, [])
      console.log(`${name}: dobrze`)
      return files
    }

    // Cennik: producent płyty, akcesorium, system szuflad i dane firmy.
    await page.getByRole('link', { name: 'Cennik i producenci' }).first().click()
    await page.getByLabel('Producent i kolekcja').selectOption({ label: 'Alvic Luxe, Zenit' })
    await page.getByLabel('Dekor: numer i nazwa').fill('Biel mat')
    await button(/^Dodaj$/).click()
    await page.getByText('Format typowy, do potwierdzenia.').waitFor()
    await page.getByLabel('Zawias z prowadnikiem').fill('Blum CLIP top')
    await page.getByLabel('Rodzaj szuflad').selectOption('Blum TANDEMBOX antaro')
    await button('Dodaj akcesorium').click()
    await page.getByPlaceholder('producent i model').last().fill('Rejs cargo')
    await look('cennik')
    await button('Zapisz cennik').click()
    await page.getByText('Wszystko zapisane.').waitFor()
    await page.getByLabel('Nazwa firmy').fill('Stolarnia Próbna')
    await button('Zapisz dane firmy').click()
    await page.getByText('Zapisano dane firmy.').waitFor()
    await page.getByRole('link', { name: 'Wszystkie projekty' }).click()

    // Projekt pokazowy na wszystkich stronach.
    await button('Dodaj projekt pokazowy').click()
    await page.waitForSelector('canvas')
    await page.waitForTimeout(1200)
    await look('3d')
    for (const title of ['Rozpiska', 'Wycena', 'Zadania', 'Klient']) {
      await open(title)
      await page.locator('nav [aria-current=page]', { hasText: title }).waitFor()
      await page.waitForTimeout(250)
      await look(title)
    }
    await page.goBack()
    await page.locator('nav [aria-current=page]', { hasText: 'Zadania' }).waitFor()
    await open('Rozpiska')
    await button(/Homag/).click()
    assert.equal((await file('projekt-1-homag.zip')).subarray(0, 2).toString(), 'PK')
    await button(/Excel/).click()
    assert.ok((await file('projekt-1-formatki.csv')).toString().includes('Bok lewy'))
    await button('Pobierz PDF').click()
    assert.equal((await file('projekt-1-rozpiska.pdf')).subarray(0, 5).toString(), '%PDF-')
    await open('Wycena')
    await button('Pobierz aktualny cennik').click()
    await button('Pobierz aktualny cennik').click()
    await page.getByText('Wycena jest niepełna.').waitFor()
    await page.getByRole('link', { name: 'Oferta dla klienta' }).click()
    await page.getByText('Stolarnia Próbna').waitFor()
    await look('oferta')
    await button('Pobierz PDF').click()
    const offer = await file('oferta-1.pdf')

    // Nowy projekt z PDF, odczyt rysunku i zapis po odświeżeniu.
    await page.getByRole('link', { name: 'Projekty na wymiar' }).click()
    await page.getByRole('link', { name: 'Nowy projekt' }).click()
    for (const [label, value] of [['Nazwa projektu', 'Garderoba'], ['Imię klienta', 'Jan'], ['Nazwisko klienta', 'Testowy'], ['Ulica, numer', 'Długa 1'], ['Kod pocztowy', '00-950'], ['Miejscowość', 'Warszawa']]) await page.getByLabel(label).fill(value)
    await button('Utwórz projekt').click()
    const input = page.locator('input[type=file][multiple]')
    await input.waitFor({ state: 'attached' })
    await input.setInputFiles({ name: 'plan.pdf', mimeType: 'application/pdf', buffer: offer })
    await page.getByLabel('Strona 1', { exact: false }).first().check()
    await button(/^Dodaj zaznaczone/).click()
    const canvas = page.locator('svg.cursor-crosshair')
    await canvas.waitFor()
    await canvas.click({ position: { x: 40, y: 60 } })
    await canvas.click({ position: { x: 200, y: 60 } })
    await page.getByLabel('Długość odcinka').fill('2450')
    await button(/^Zapisz$/).click()
    await page.getByText('1. 2450 mm').waitFor()
    // Obraz ma się wczytać także z magazynu, nie tylko z pamięci tuż po dodaniu.
    await page.waitForTimeout(300)
    await page.reload()
    await page.getByText('1. 2450 mm').waitFor()
    await look('zdjecie')
    await button('Odczytaj i zrób projekt').click()
    await page.getByText('Uwaga z rysunku').waitFor()
    assert.equal(await page.evaluate(() => window.sentImages), 5)
    await look('odczyt')
    await button(/Utwórz|Zrób|Zatwierd|projekt/).last().click()
    await page.waitForSelector('canvas')
    const summary = page.locator('p').filter({ hasText: /szaf(ka|ki|ek) .*formatek.*arkusz/ })
    await button('Materiały').click()
    await page.getByLabel('Dodaj z cennika').selectOption({ label: 'Rejs cargo' })
    await page.getByLabel(/^Fronty/).selectOption({ label: 'Alvic Luxe, Zenit Biel mat 18' })
    await page.getByLabel(/^Rejs cargo/).waitFor()
    await page.waitForTimeout(1200)
    await look('materialy')
    const before = await summary.innerText()
    await page.reload()
    await page.waitForSelector('canvas')
    assert.equal(await summary.innerText(), before)
    await open('Rozpiska')
    for (const text of ['Dno szuflady', 'Rejs cargo', 'Zawias z prowadnikiem: Blum CLIP top', 'format 2750 × 1220']) await page.getByText(text).first().waitFor()

    // Drugie okno nie nadpisze nowszej wersji.
    await open('Projekt 3D')
    await page.waitForSelector('canvas')
    await page.evaluate(() => {
      const row = JSON.parse(localStorage.getItem('designs/2'))
      localStorage.setItem('designs/2', JSON.stringify({ ...row, revision: row.revision + 5 }))
    })
    await button('Materiały').click()
    await page.getByLabel(/^Rejs cargo/).fill('4')
    await page.getByLabel(/^Rejs cargo/).press('Enter')
    await page.getByText(/zmieniono w innym oknie/).first().waitFor()
    await page.reload()
    await page.waitForSelector('canvas')

    // Usunięcie projektu zabiera też szafki i zdjęcia.
    await open('Klient')
    await button('Usuń projekt').click()
    await page.waitForTimeout(200)
    await button('Usuń projekt').click()
    await page.getByLabel('Szukaj po').waitFor()
    assert.equal(await page.locator('main ul > li').count(), 1)
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).sort()), ['designs/1', 'projects/1', 'settings/catalog', 'settings/company'])
    assert.equal(assets.size, 0)
    await page.getByLabel('Szukaj po').fill('przykładowa klonowa')
    await button('Szukaj').click()
    await page.getByText('Kuchnia pokazowa').waitFor()
    await look('lista')
    await page.getByLabel('Szukaj po').fill('nikt taki')
    await button('Szukaj').click()
    await page.getByText('Nic nie pasuje').waitFor()
    assert.deepEqual(problems, [])
    console.log(`${name}: dobrze`)
    return files
  } catch (error) {
    if (shots) await page.screenshot({ path: path.join(shots, `${name}-blad.png`) })
    console.error(`${name}: ${error.message}`, problems)
    process.exitCode = 1
    return files
  } finally {
    await browser.close()
  }
}

const SCREENS = [['komputer', { viewport: { width: 1440, height: 950 } }], ['telefon', { ...devices['iPhone 14'], deviceScaleFactor: 1 }]]
const [files] = await Promise.all((process.argv[3] ? [process.argv[3]] : ['calosc', 'edytor', 'kreator']).flatMap((part) => SCREENS.map(([device, options]) => walk(device, part, options))))
if (shots) {
  const { writeFileSync } = await import('node:fs')
  for (const [filename, data] of files) writeFileSync(path.join(shots, filename), data)
}
server.close()
