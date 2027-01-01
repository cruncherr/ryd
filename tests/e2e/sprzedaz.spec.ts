import { expect, test, type Page } from '@playwright/test'

import { adminHeaders, collectPageErrors } from './helpers'

/** Każde urządzenie ma własną kategorię i własny produkt: przebiegi idą równolegle na tym samym sklepie. */
const SCOPE: Record<string, { category: string; manual: string }> = {
  komputer: { category: 'lawki', manual: 'panele-scienne' },
  telefon: { category: 'poduszki', manual: 'stoliki-i-stoly' },
}

test.describe('sprzedaż', () => {
  test.describe.configure({ mode: 'serial' })

  let campaign = 0
  let manual = { id: 0, slug: '' }

  /** Promocje w sklepie zależą od kalendarza, więc test sam włącza swoją kampanię i ręczną obniżkę. */
  test.beforeAll(async ({ request }, info) => {
    const headers = await adminHeaders(request)
    const scope = SCOPE[info.project.name] ?? SCOPE.komputer!
    const first = async (path: string) => ((await (await request.get(path, { headers })).json()) as { docs: Array<{ id: number; slug: string; price: number }> }).docs[0]!
    const category = await first(`/api/categories?where[slug][equals]=${scope.category}`)
    const created = await request.post('/api/campaigns', {
      headers,
      data: { name: `Próba ${info.project.name}`, startsAt: new Date(Date.now() - 3_600_000).toISOString(), endsAt: new Date(Date.now() + 10 * 86_400_000).toISOString(), percent: 15, categories: [category.id], active: true },
    })
    expect(created.status(), await created.text()).toBe(201)
    campaign = ((await created.json()) as { doc: { id: number } }).doc.id
    const place = await first(`/api/categories?where[slug][equals]=${scope.manual}`)
    const product = await first(`/api/products?where[and][0][category][equals]=${place.id}&where[and][1][_status][equals]=published&depth=0&limit=1`)
    manual = product
    expect((await request.patch(`/api/products/${product.id}`, { headers, data: { salePrice: Math.round(product.price * 0.8) } })).ok()).toBe(true)
  })

  test.afterAll(async ({ request }) => {
    const headers = await adminHeaders(request)
    await request.delete(`/api/campaigns/${campaign}`, { headers })
    await request.patch(`/api/products/${manual.id}`, { headers, data: { salePrice: null } })
  })

  const openSales = async (page: Page) => {
    await expect(async () => {
      await page.goto('/')
      await expect(page.locator('#promocje').getByText(/Promocja do|Kończy się za/).first()).toBeVisible({ timeout: 1500 })
    }).toPass({ timeout: 20_000 })
  }

  test('strona główna pokazuje promocje z terminem, a filtr „Promocje” zawęża listę', async ({ page }) => {
    await openSales(page)
    const errors = collectPageErrors(page)
    const promotions = page.locator('#promocje')
    await expect(promotions).toBeVisible()
    // Każda karta w promocji: przekreślona cena regularna i termin końca promocji.
    await expect(promotions.locator('s').first()).toBeVisible()
    await expect(promotions.getByText(/Promocja do|Kończy się za/).first()).toBeVisible()

    await promotions.getByRole('link', { name: 'Wszystkie promocje' }).click()
    await page.waitForURL('**/sklep?filtr=promocje')
    await expect(page.getByRole('heading', { level: 1, name: 'Promocje' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Filtry' }).getByRole('link', { name: /^Promocje/ })).toHaveAttribute('aria-current', 'true')
    const cards = page.locator('main article')
    const count = await cards.count()
    expect(count).toBeGreaterThan(0)
    for (let index = 0; index < count; index += 1) {
      await expect(cards.nth(index).locator('s')).toBeVisible()
      // Wymóg prawny: najniższa cena z 30 dni stoi przy każdej obniżce, także na liście.
      await expect(cards.nth(index).getByText(/Najniższa cena z 30 dni przed obniżką/)).toBeVisible()
    }

    // Sortowanie zachowuje filtr.
    await page.getByLabel('Sortuj:').selectOption('cena-rosnaco')
    await page.waitForURL(/sortuj=cena-rosnaco/)
    expect(page.url()).toContain('filtr=promocje')
    expect(errors).toEqual([])
  })

  test('strona produktu w promocji: oszczędność, najniższa cena z 30 dni i termin', async ({ page }, info) => {
    // Z działu objętego własną kampanią: na stronie głównej są też promocje drugiego urządzenia, które mogą się właśnie kończyć.
    const onSale = page.locator('main article').filter({ has: page.locator('s') })
    await expect(async () => {
      await page.goto(`/sklep/${(SCOPE[info.project.name] ?? SCOPE.komputer!).category}`)
      await expect(onSale.first()).toBeVisible({ timeout: 1500 })
    }).toPass({ timeout: 20_000 })
    await onSale.first().locator('a[href^="/produkt/"]').first().click()
    await page.waitForURL('**/produkt/**')
    await expect(page.getByText(/^Oszczędzasz /).first()).toBeVisible()
    await expect(page.getByText(/Najniższa cena z 30 dni przed obniżką/).first()).toBeVisible()
    await expect(page.getByText(/Promocja (trwa do|kończy się za)/).first()).toBeVisible()
  })

  test('promocja bez podanego terminu: jest obniżka, ale sklep nie wymyśla jej końca', async ({ page }) => {
    await page.goto(`/produkt/${manual.slug}`)
    await expect(page.getByText(/^Oszczędzasz /).first()).toBeVisible()
    await expect(page.getByText(/Najniższa cena z 30 dni przed obniżką/).first()).toBeVisible()
    await expect(page.getByText(/Promocja (trwa do|kończy się za)/)).toHaveCount(0)
  })

  test('koniec kampanii: ceny same wracają do zwykłych', async ({ request }) => {
    const headers = await adminHeaders(request)
    const onSale = async () => ((await (await request.get(`/api/products?where[campaign][equals]=${campaign}&depth=0`, { headers })).json()) as { totalDocs: number }).totalDocs
    expect(await onSale()).toBeGreaterThan(0)
    expect((await request.patch(`/api/campaigns/${campaign}`, { headers, data: { active: false } })).ok()).toBe(true)
    await expect.poll(onSale).toBe(0)
  })

  test('zapis do newslettera na stronie głównej', async ({ page }) => {
    const errors = collectPageErrors(page)
    await page.goto('/#newsletter')
    const band = page.locator('#newsletter')
    await band.getByRole('button', { name: 'Zapisz mnie' }).click()
    await expect(band.getByText('Podaj imię', { exact: false })).toBeVisible()
    await band.getByLabel('Imię').fill('Anna')
    await band.getByLabel('E-mail', { exact: true }).fill(`newsletter-${Date.now()}@example.com`)
    // Zgoda na marketing nie jest zaznaczona z góry i bez niej zapisu nie ma.
    const consent = band.getByRole('checkbox', { name: /Chcę otrzymywać/ })
    await expect(consent).not.toBeChecked()
    await band.getByRole('button', { name: 'Zapisz mnie' }).click()
    await expect(band.getByText('Zaznacz zgodę', { exact: false })).toBeVisible()
    await consent.check()
    await band.getByRole('button', { name: 'Zapisz mnie' }).click()
    await expect(band.getByText('Damy znać o kolejnych promocjach', { exact: false })).toBeVisible()
    expect(errors).toEqual([])
  })
})
