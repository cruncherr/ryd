import 'dotenv/config'

import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

import { collectPageErrors, expectAccessible, fillCheckout, testCustomer } from './helpers'

const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)/.test(process.env.E2E_BASE_URL || 'http://localhost:3000')

async function adminHeaders(request: APIRequestContext): Promise<Record<string, string>> {
  const response = await request.post('/api/users/login', { data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } })
  expect(response.ok()).toBe(true)
  return { Authorization: `JWT ${((await response.json()) as { token: string }).token}` }
}

/** Wypełnienie gwiazdek zgadza się z oceną wszędzie na stronie: ocena 4 nie może wyglądać jak 5. */
async function expectHonestStars(page: Page): Promise<void> {
  const stars = await page.locator('[data-stars]').evaluateAll((elements) =>
    elements.map((element) => {
      const [track, fill] = Array.from(element.children)
      const last = track?.lastElementChild?.getBoundingClientRect()
      const start = track?.getBoundingClientRect().left ?? 0
      const starsWidth = (last?.right ?? 0) - start
      return { value: Number(element.getAttribute('data-stars')), shown: ((fill?.getBoundingClientRect().width ?? 0) / starsWidth) * 5 }
    }),
  )
  expect(stars.length).toBeGreaterThan(0)
  for (const { value, shown } of stars) expect(Math.abs(shown - value)).toBeLessThan(0.1)
}

test.describe('opinie klientów', () => {
  // Test publikuje opinię — nigdy na prawdziwym sklepie, bo byłaby to zmyślona opinia.
  test.skip(!isLocal || !ADMIN_EMAIL || !ADMIN_PASSWORD, 'Tylko lokalnie, z danymi administratora w .env')

  test('kupujący wystawia opinię po dostawie, a sklep pokazuje ją dopiero po publikacji', async ({ page, request, playwright, baseURL }, testInfo) => {
    const errors = collectPageErrors(page)
    const productPath = '/produkt/sofa-rozkladana-visby'
    const text = `Wygodna do siedzenia i do spania, tkanina miła w dotyku. Test ${testInfo.project.name} ${Date.now()}.`

    // Zakup.
    await page.goto(productPath)
    await page.getByRole('button', { name: 'Dodaj do koszyka' }).first().click()
    await page.getByRole('dialog').getByRole('link', { name: 'Przejdź do zamówienia' }).click()
    await page.waitForURL('**/zamowienie')
    await fillCheckout(page, testCustomer(`opinia-${testInfo.project.name}`))
    await page.getByRole('radio', { name: /Przelew tradycyjny/ }).check({ force: true })
    await page.getByRole('checkbox', { name: /Akceptuję/ }).check()
    await page.getByRole('button', { name: 'Zamawiam z obowiązkiem zapłaty' }).click()
    await page.waitForURL('**/zamowienie/potwierdzenie/**')
    const orderUrl = page.url()
    const token = new URL(orderUrl).pathname.split('/').pop() ?? ''

    // Przed wysyłką nie ma czego oceniać.
    await expect(page.getByRole('heading', { name: 'Jak oceniasz zakup?' })).toHaveCount(0)

    // Sprzedawca oznacza zamówienie jako zrealizowane.
    const headers = await adminHeaders(request)
    const found = await request.get(`/api/orders?where[accessToken][equals]=${token}&depth=0&limit=1`, { headers })
    const orderId = ((await found.json()) as { docs: Array<{ id: number }> }).docs[0]?.id
    expect((await request.patch(`/api/orders/${orderId}`, { headers, data: { status: 'completed' } })).ok()).toBe(true)

    // Pusty formularz pokazuje, czego brakuje; potem ocena i treść.
    // Klient wraca z odnośnika w e-mailu, czyli otwiera stronę od nowa (sama zmiana kotwicy by jej nie przeładowała).
    await page.goto('about:blank')
    await page.goto(`${orderUrl}#opinie`)
    const form = page.getByRole('form', { name: /^Opinia: / })
    await form.getByRole('button', { name: 'Wyślij opinię' }).click()
    await expect(form.getByText('Zaznacz ocenę', { exact: false })).toBeVisible()
    await expectAccessible(page, 'formularz opinii')
    await form.getByRole('radio', { name: /^4 gwiazdki/ }).check({ force: true })
    await form.getByLabel('Opinia', { exact: true }).fill(text)
    await expect(form.getByLabel('Podpis')).toHaveValue('Anna T.')
    await form.getByRole('button', { name: 'Wyślij opinię' }).click()
    await expect(page.getByText('Dziękujemy za opinię!', { exact: false })).toBeVisible()

    // Opinia czeka na sprawdzenie: nie ma jej w sklepie, a drugiej do tego zakupu wystawić się nie da.
    await page.reload()
    await expect(page.getByText('Opinia czeka na sprawdzenie', { exact: false })).toBeVisible()
    await page.goto(productPath)
    await expect(page.getByText(text)).toHaveCount(0)

    // Bez logowania opinii nie da się odczytać ani opublikować.
    const anonymous = await playwright.request.newContext({ baseURL })
    expect((await anonymous.get('/api/reviews')).status()).toBe(403)
    await anonymous.dispose()

    // Sprzedawca publikuje — opinia, gwiazdki przy nazwie i dane dla wyszukiwarek pojawiają się od razu.
    const pending = await request.get(`/api/reviews?where[order][equals]=${orderId}&depth=0`, { headers })
    const reviewId = ((await pending.json()) as { docs: Array<{ id: number }> }).docs[0]?.id
    expect((await request.patch(`/api/reviews/${reviewId}`, { headers, data: { status: 'published', reply: 'Dziękujemy za opinię!' } })).ok()).toBe(true)

    await expect(async () => {
      await page.goto(productPath)
      await expect(page.getByText(text)).toBeVisible({ timeout: 2_000 })
    }).toPass({ timeout: 20_000 })
    await expect(page.locator('#opinie').getByText('Zweryfikowany zakup').first()).toBeVisible()
    await expect(page.locator('a[href="#opinie"]')).toContainText(/opini/)
    const jsonLd = (await page.locator('script[type="application/ld+json"]').allTextContents()).join('')
    expect(jsonLd).toContain('"aggregateRating"')
    await expectAccessible(page, 'produkt z opiniami')
    await expectHonestStars(page)

    await page.goto('/')
    await expect(page.locator('#opinie').getByRole('heading', { name: /Co mówią/ })).toBeVisible()
    await expectHonestStars(page)
    expect(errors).toEqual([])
  })
})
