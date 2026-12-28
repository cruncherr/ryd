import 'dotenv/config'

import { expect, test } from '@playwright/test'

import { adminHeaders, collectPageErrors, expectAccessible, placeOrder, testCustomer } from './helpers'

const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)/.test(process.env.E2E_BASE_URL || 'http://localhost:3000')

test.describe('odstąpienie od umowy', () => {
  test('ze strony zamówienia: dane są wpisane, a oświadczenie trafia do panelu', async ({ page, request }, testInfo) => {
    const errors = collectPageErrors(page)
    const customer = testCustomer(`odstapienie-${testInfo.project.name}`)
    await placeOrder(page, '/produkt/sofa-rozkladana-bergen', customer)

    await page.getByRole('main').getByRole('link', { name: 'Odstąp od umowy tutaj' }).click()
    await page.waitForURL('**/odstapienie?zamowienie=**')
    await expect(page.getByLabel('Imię i nazwisko')).toHaveValue(`${customer.firstName} ${customer.lastName}`)
    const orderNumber = await page.getByLabel('Numer zamówienia').inputValue()
    expect(orderNumber).toMatch(/\d{4,}/)
    await expectAccessible(page, 'odstąpienie — krok 1')

    // Bez wskazania produktu nie da się przejść dalej.
    const item = page.getByRole('checkbox', { name: /Sofa rozkładana Bergen/ })
    await item.uncheck()
    await page.getByRole('button', { name: 'Dalej' }).click()
    await expect(page.getByText('Wskaż, czego dotyczy odstąpienie.')).toBeVisible()
    await item.check()
    await page.getByRole('button', { name: 'Dalej' }).click()

    // Drugi krok: podsumowanie i jednoznaczny przycisk.
    await expect(page.getByRole('heading', { name: 'Sprawdź i potwierdź' })).toBeFocused()
    await expect(page.getByText(customer.email)).toBeVisible()
    await expectAccessible(page, 'odstąpienie — krok 2')
    await page.getByRole('button', { name: 'Potwierdź odstąpienie' }).click()
    await expect(page.getByRole('heading', { name: 'Przyjęliśmy Twoje oświadczenie' })).toBeVisible()
    await expect(page.getByText(/Oświadczenie złożone .*\d{2}:\d{2}:\d{2}/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Wydrukuj potwierdzenie' })).toBeVisible()
    expect(errors).toEqual([])

    if (!isLocal || !process.env.ADMIN_EMAIL) return
    const headers = await adminHeaders(request)
    const found = await request.get(`/api/withdrawals?where[orderNumber][equals]=${orderNumber}&depth=0`, { headers })
    const { docs } = (await found.json()) as { docs: Array<{ order: number | null; items: string; status: string; confirmation: string }> }
    expect(docs).toHaveLength(1)
    expect(docs[0]).toMatchObject({ status: 'new', items: expect.stringContaining('Całe zamówienie') })
    expect(docs[0]?.order).toEqual(expect.any(Number))
  })

  test('bez odnośnika, ze stopki: nieznane zamówienie też zostaje przyjęte i nic nie zdradza', async ({ page, playwright, baseURL }) => {
    await page.goto('/')
    await page.getByRole('contentinfo').getByRole('link', { name: 'Odstąp od umowy tutaj' }).click()
    await page.waitForURL('**/odstapienie')
    await page.getByRole('button', { name: 'Dalej' }).click()
    await expect(page.getByLabel('Imię i nazwisko')).toBeFocused()

    await page.getByLabel('Imię i nazwisko').fill('Jan Testowy')
    await page.getByLabel('Numer zamówienia').fill(`VEL-9${Date.now()}`)
    await page.getByLabel('E-mail', { exact: true }).fill(`odstapienie-${Date.now()}@example.com`)
    await page.getByRole('radio', { name: 'Tylko część produktów' }).check()
    await page.getByLabel('Które produkty?').fill('Sofa Visby, 1 sztuka')
    await page.getByRole('button', { name: 'Dalej' }).click()
    await expect(page.getByText('Sofa Visby, 1 sztuka')).toBeVisible()
    await page.getByRole('button', { name: 'Potwierdź odstąpienie' }).click()
    await expect(page.getByRole('heading', { name: 'Przyjęliśmy Twoje oświadczenie' })).toBeVisible()

    const anonymous = await playwright.request.newContext({ baseURL })
    expect((await anonymous.get('/api/withdrawals')).status()).toBe(403)
    await anonymous.dispose()
  })
})
