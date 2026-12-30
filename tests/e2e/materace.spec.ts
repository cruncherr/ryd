import { expect, test } from '@playwright/test'

import { addToCart, adminHeaders, collectPageErrors, expectAccessible, ready } from './helpers'

/** Materac kupowany gotowy: jeden produkt, wiele rozmiarów z własną ceną. */

test('rozmiar materaca zmienia cenę, a w koszyku i panelu jest zapisany słowami', async ({ page, request }, info) => {
  const headers = await adminHeaders(request)
  const api = async (path: string) => (await (await request.get(path, { headers })).json()) as { docs: Array<Record<string, unknown> & { id: number }> }
  const pattern = (await api('/api/products?where[slug][equals]=materac-kieszeniowy-family&depth=0')).docs[0]!
  const variant = (pattern.variants as Array<{ swatchColor: string; images: number[] }>)[0]!
  const slug = `materac-probny-${info.project.name}-${Date.now()}`
  const title = `Materac próbny ${info.project.name}`
  const size = (width: number, priceDelta: number, available = true) => ({ width, length: 200, priceDelta, available })
  const created = await request.post('/api/products', {
    headers,
    data: {
      _status: 'published', title, slug, category: pattern.category, price: 800, availability: 'made_to_order', leadTime: 'Realizacja zamówienia: 1–2 tygodnie', resale: true, sampleData: true,
      manufacturer: { name: 'Fabryka Próbna', address: 'ul. Próbna 1, 00-001 Warszawa' },
      variants: [{ name: 'Biały', swatchColor: variant.swatchColor, images: variant.images, available: true }],
      dimensions: { height: 24 }, sizes: [size(90, 0), size(120, 150, false), size(160, 400)],
      fillings: [{ part: 'Wierzch', material: 'pianka termoelastyczna, 3 cm' }, { part: 'Środek', material: 'sprężyny kieszeniowe' }],
    },
  })
  expect(created.status(), await created.text()).toBe(201)
  const id = ((await created.json()) as { doc: { id: number } }).doc.id

  try {
    // Gotowy towar nie dostaje karty warsztatowej, a dwóch takich samych rozmiarów nie da się zapisać.
    expect((await api(`/api/workshop-cards?where[product][equals]=${id}`)).docs).toHaveLength(0)
    expect((await request.patch(`/api/products/${id}`, { headers, data: { sizes: [size(90, 0), size(90, 10)] } })).status()).toBe(400)

    const errors = collectPageErrors(page)
    await page.goto('/sklep/materace?materac=160x200')
    const card = page.getByRole('article').filter({ hasText: title })
    await expect(card).toContainText('160 × 200 cm')
    await expect(card).toContainText(/1\s200\szł/)
    await page.goto('/sklep/materace')
    await expect(card).toContainText('2 rozmiary')
    await expect(card).toContainText(/od\s*800\szł/)
    await page.goto('/sklep/materace?materac=120x200')
    await expect(page.getByRole('article').filter({ hasText: title })).toHaveCount(0)

    await page.goto(`/produkt/${slug}`)
    const price = page.locator('[data-price]').first()
    await expect(price).toHaveAttribute('data-price', '800')
    await expect(page.getByRole('radio', { name: /120 × 200 cm/ })).toBeDisabled()
    await (await ready(page.getByRole('radio', { name: /160 × 200 cm/ }))).check({ force: true })
    await expect(price).toHaveAttribute('data-price', '1200')
    await expect(page.getByText('Fabryka Próbna').first()).toBeAttached()
    const offer = await page.locator('script[type="application/ld+json"]').first().textContent()
    expect(offer).toContain('"price":"800.00"')
    expect(offer).toContain('"price":"1200.00"')
    // Odnośnik z listy i z reklamy otwiera stronę od razu z tym rozmiarem.
    await page.goto(`/produkt/${slug}?rozmiar=160x200`)
    await expect(price).toHaveAttribute('data-price', '1200')
    await expectAccessible(page, 'materac z rozmiarami')

    await addToCart(page)
    const drawer = page.getByRole('dialog')
    await expect(drawer).toContainText('160 × 200 cm')
    await expect(drawer).toContainText(/1\s200\szł/)
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await page.getByRole('radio', { name: /90 × 200 cm/ }).check({ force: true })
    await addToCart(page)
    await expect(drawer).toContainText('90 × 200 cm')

    // Rozmiar wycofany po dodaniu do koszyka nie przejdzie dalej.
    expect((await request.patch(`/api/products/${id}`, { headers, data: { _status: 'published', sizes: [size(90, 0), size(160, 400, false)] } })).ok()).toBe(true)
    await page.goto('/koszyk')
    await expect(page.getByText('Ta konfiguracja nie jest już dostępna').filter({ visible: true }).first()).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await request.delete(`/api/products/${id}`, { headers })
  }
})

test('wysokość i pokrowiec wybiera się osobno, a koszyk pamięta jedno i drugie', async ({ page }) => {
  const errors = collectPageErrors(page)
  await page.goto('/produkt/materac-multipocketowy-ivrea?rozmiar=160x200')
  const price = page.locator('[data-price]').first()
  const low = Number(await price.getAttribute('data-price'))
  await (await ready(page.getByRole('radio', { name: /^28 cm/ }))).check({ force: true })
  await expect.poll(async () => Number(await price.getAttribute('data-price'))).toBeGreaterThan(low)
  const high = await price.getAttribute('data-price')
  // Zmiana rozmiaru zostawia wybraną wysokość.
  await page.getByRole('radio', { name: /^140 × 200 cm/ }).check({ force: true })
  await expect(page.getByRole('radio', { name: /^28 cm/ })).toBeChecked()
  await page.getByRole('radio', { name: /^160 × 200 cm/ }).check({ force: true })
  await expect(price).toHaveAttribute('data-price', high!)
  await page.getByRole('radio', { name: 'Aloevera' }).check({ force: true })
  await expect(price).toHaveAttribute('data-price', high!)
  await expectAccessible(page, 'materac z wysokością i pokrowcem')

  await addToCart(page)
  const drawer = page.getByRole('dialog')
  await expect(drawer).toContainText(/160\s×\s200\scm, wysokość\s28\scm/)
  await expect(drawer).toContainText('Aloevera')
  expect(errors).toEqual([])
})

test('długa lista otwiera się po 24 produkty', async ({ page }) => {
  await page.goto('/sklep/materace')
  const cards = page.getByRole('main').getByRole('article')
  await expect(cards).toHaveCount(24)
  await page.getByRole('link', { name: 'Pokaż 24 więcej' }).click()
  await expect(cards).toHaveCount(48)
  await expect(page).toHaveURL(/strona=2$/)
  // Po zmianie kolejności lista zaczyna się od początku.
  await (await ready(page.getByRole('combobox', { name: /Sortuj/ }))).selectOption({ index: 1 })
  await expect(page).not.toHaveURL(/strona=/)
  await expect(cards).toHaveCount(24)
})
