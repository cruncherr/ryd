import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import sharp from 'sharp'

import { collectPageErrors, expectAccessible, ready, signInAdmin } from './helpers'

/** Projekty na wymiar: od danych klienta i zdjęcia, przez szafki i rozpiskę, do oferty. */

const quiet = async (page: Page, label: string) => {
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  await expectAccessible(page, label)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, `${label}: przewijanie w bok`).toBeLessThanOrEqual(0)
}

test.describe('projekty na wymiar', () => {
  test.describe.configure({ mode: 'serial' })
  let owner: BrowserContext
  let path = ''
  const surname = `Testowa${Date.now()}`
  const open = (browser: Browser, info: { project: { use: object } }) => browser.newContext({ ...info.project.use })

  test.beforeAll(async ({ browser }, info) => {
    owner = await open(browser, info)
    await signInAdmin(owner.request)
  })
  test.afterAll(() => owner.close())

  test('bez logowania nie ma dostępu do projektów ani plików', async ({ page, request }) => {
    await page.goto('/praca/projekty')
    await expect(page.getByRole('heading', { name: 'Projekty na wymiar' })).toHaveCount(0)
    for (const url of ['/praca/projekty/1/pliki/formatki', '/praca/projekty/1/pliki/homag', '/praca/projekty/1/zdjecia-pliki/1']) {
      expect([401, 403, 404], url).toContain((await request.get(url, { maxRedirects: 0 })).status())
    }
    expect((await request.post('/praca/projekty/1/zdjecia-pliki', { data: Buffer.from('x') })).status()).toBe(401)
    expect((await request.get('/api/projects')).status()).toBe(403)
  })

  test('nowy projekt wymaga danych klienta i przyjmuje zdjęcie z wymiarem', async () => {
    const page = await owner.newPage()
    const errors = collectPageErrors(page)
    await page.goto('/praca/projekty/nowy')
    await (await ready(page.getByRole('button', { name: 'Utwórz projekt' }))).click()
    await expect(page).toHaveURL(/nowy$/)
    for (const [label, value] of [['Nazwa projektu', 'Kuchnia'], ['Imię klienta', 'Anna'], ['Nazwisko klienta', surname], ['Ulica, numer', 'Długa 1'], ['Kod pocztowy', '00-950'], ['Miejscowość', 'Warszawa']] as const) await page.getByLabel(label).fill(value)
    await quiet(page, 'nowy projekt')
    await page.getByRole('button', { name: 'Utwórz projekt' }).click()
    await page.waitForURL(/projekty\/\d+\/zdjecia$/)
    path = new URL(page.url()).pathname.replace('/zdjecia', '')
    await expect(page.getByRole('heading', { level: 1 })).toContainText(surname)

    const input = page.locator('input[type=file][multiple]')
    await ready(input)
    await input.setInputFiles({ name: 'zepsute.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nic') })
    await expect(page.getByText('Tego pliku nie da się otworzyć')).toBeVisible()
    await input.setInputFiles({ name: 'pokoj.jpg', mimeType: 'image/jpeg', buffer: await sharp({ create: { width: 900, height: 600, channels: 3, background: '#cccccc' } }).jpeg().toBuffer() })
    const drawing = page.locator('svg.cursor-crosshair')
    await expect(drawing).toBeVisible()
    await drawing.click({ position: { x: 40, y: 60 } })
    await drawing.click({ position: { x: 200, y: 60 } })
    await page.getByLabel('Długość odcinka (mm)').fill('2450')
    await page.getByRole('button', { name: 'Zapisz', exact: true }).click()
    await expect(page.getByText('1. 2450 mm')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Usuń wymiar 2450 mm' })).toBeEnabled()
    await page.reload()
    await expect(page.getByText('1. 2450 mm')).toBeVisible()
    await quiet(page, 'zdjęcia')
    expect(errors).toEqual([])
    await page.close()
  })

  test('szafki z biblioteki zapisują się same i dają się cofnąć', async () => {
    const page = await owner.newPage()
    const errors = collectPageErrors(page)
    await page.goto(path)
    await expect(page.locator('canvas')).toBeVisible()
    await (await ready(page.getByRole('button', { name: /^Dolna 3 szuflady/ }))).click()
    await page.getByRole('textbox', { name: /^Szerokość/ }).fill('700')
    await page.getByRole('textbox', { name: /^Szerokość/ }).blur()
    await page.getByRole('button', { name: 'Wszystkie szafki' }).click()
    await page.getByRole('button', { name: /^Górna 2 drzwi/ }).click()
    await expect(page.getByText(/^2 szafki ·/)).toBeVisible()
    await page.getByRole('button', { name: 'Cofnij' }).click()
    await expect(page.getByText(/^1 szafka ·/)).toBeVisible()
    await page.getByRole('button', { name: 'Ponów' }).click()
    await expect(page.getByText(/^2 szafki ·/)).toBeVisible()
    // Przejście od razu do rozpiski: ostatnia zmiana musi już w niej być.
    await page.getByRole('link', { name: 'Rozpiska' }).click()
    await expect(page.getByRole('heading', { name: 'Formatki' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Lista szafek' })).toContainText('700')
    await expect(page.getByRole('region', { name: 'Lista szafek' })).toContainText('Górna 2 drzwi')
    await quiet(page, 'rozpiska')
    await page.goto(path)
    await expect(page.locator('canvas')).toBeVisible()
    await quiet(page, 'edytor')
    await (await ready(page.getByRole('button', { name: 'Widok ściany A (na wprost)' }))).click()
    await page.getByRole('button', { name: '1. Dolna 3 szuflady', exact: true }).click()
    await expect(page.getByLabel('Nazwa szafki')).toHaveValue('Dolna 3 szuflady')
    await quiet(page, 'szafka')
    expect(errors).toEqual([])
    await page.close()
  })

  test('drugie okno nie nadpisuje nowszej wersji', async () => {
    const [first, second] = [await owner.newPage(), await owner.newPage()]
    await first.goto(path)
    await second.goto(path)
    for (const page of [first, second]) await ready(page.getByRole('button', { name: /^Regał otwarty/ }))
    await first.getByRole('button', { name: /^Regał otwarty/ }).click()
    await expect(first.getByText('Zapisano', { exact: true })).toBeVisible()
    await expect(first.getByText('Zapisuję…')).toHaveCount(0)
    await first.getByRole('link', { name: 'Zadania', exact: true }).last().click()
    await first.waitForURL('**/zadania')
    await second.getByRole('button', { name: /^Dolna 2 drzwi/ }).click()
    await expect(second.getByText('zmieniono w innym oknie')).toBeVisible()
    await second.close({ runBeforeUnload: false })
    await first.goto(`${path}/rozpiska`)
    await expect(first.getByRole('region', { name: 'Lista szafek' })).toContainText('Regał otwarty')
    await expect(first.getByRole('region', { name: 'Lista szafek' })).not.toContainText('Dolna 2 drzwi')
    await first.close()
  })

  test('zadania, wycena i oferta', async () => {
    const page = await owner.newPage()
    const errors = collectPageErrors(page)
    await page.goto(`${path}/zadania`)
    const task = page.getByRole('checkbox', { name: 'Pomiar u klienta' })
    await (await ready(task)).click()
    await expect(task).toBeChecked()
    await page.reload()
    await expect(task).toBeChecked()
    await quiet(page, 'zadania')
    await page.goto(`${path}/wycena`)
    await quiet(page, 'wycena')
    await page.goto(`${path}/oferta`)
    await expect(page.getByRole('article')).toContainText(`Anna ${surname}`)
    await expect(page.getByRole('article')).not.toContainText('Marża:')
    await quiet(page, 'oferta')
    await page.goto('/praca/projekty/cennik')
    await quiet(page, 'cennik')
    await page.goto(`/praca/projekty?q=${surname}`)
    await expect(page.getByRole('link', { name: new RegExp(surname) })).toHaveCount(1)
    await quiet(page, 'lista')
    expect(errors).toEqual([])
    await page.close()
  })

  test('pliki: lista formatek i paczka Homag', async () => {
    const list = await owner.request.get(`${path}/pliki/formatki`)
    expect(await list.text()).toContain('Bok lewy')
    const zip = await owner.request.get(`${path}/pliki/homag`)
    expect((await zip.body()).subarray(0, 2).toString()).toBe('PK')
  })

  test('usunięcie projektu usuwa go z listy', async () => {
    const page = await owner.newPage()
    page.on('dialog', (dialog) => dialog.accept())
    await page.goto(`${path}/klient`)
    await quiet(page, 'klient')
    await (await ready(page.getByRole('button', { name: 'Usuń projekt' }))).click()
    await page.waitForURL(/projekty$/)
    await page.goto(`/praca/projekty?q=${surname}`)
    await expect(page.getByText('Nic nie pasuje')).toBeVisible()
    await page.close()
  })
})
