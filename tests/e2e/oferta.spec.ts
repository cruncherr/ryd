import { expect, test } from '@playwright/test'

import { addToCart, adminHeaders, collectPageErrors, expectAccessible, fillCheckout, ready, testCustomer } from './helpers'

// Własny adres, żeby zamówienia z tego pliku nie liczyły się do limitu pozostałych testów.
test.use({ extraHTTPHeaders: { 'x-forwarded-for': `203.0.113.${Math.floor(Math.random() * 250) + 1}` } })

const amount = (text: string | null) => Number((text ?? '').replace(/[^\d,]/g, '').replace(',', '.'))

test.describe('znajdowanie produktów', () => {
  test('menu prowadzi do kategorii i pomieszczeń', async ({ page, isMobile }) => {
    const errors = collectPageErrors(page)
    await page.goto('/')
    if (isMobile) {
      await (await ready(page.getByRole('button', { name: 'Otwórz menu' }))).click()
      const menu = page.getByRole('dialog')
      await expect(menu.getByRole('link', { name: 'Salon' }).first()).toBeVisible()
      await page.waitForTimeout(500)
      await expectAccessible(page, 'menu w telefonie')
      await menu.getByRole('link', { name: 'Fotele' }).click()
    } else {
      await (await ready(page.getByRole('navigation', { name: 'Główna' }).getByRole('button', { name: 'Produkty' }))).click()
      const panel = page.locator('.menu-popup')
      await expect(panel.getByRole('link', { name: 'Salon' })).toBeVisible()
      await page.waitForTimeout(400)
      await expectAccessible(page, 'menu produktów')
      await panel.getByRole('link', { name: /^Fotele/ }).click()
    }
    await page.waitForURL('**/sklep/fotele')
    await expect(page.getByRole('heading', { level: 1, name: 'Fotele' })).toBeVisible()
    expect(await page.locator('main article').count()).toBeGreaterThan(1)

    await page.goto('/pomieszczenie/sypialnia')
    await expect(page.getByRole('heading', { level: 1, name: 'Sypialnia' })).toBeVisible()
    const categories = page.getByRole('navigation', { name: 'Kategorie' })
    await expect(categories.getByRole('link', { name: 'Łóżka tapicerowane' })).toBeVisible()
    await expect(categories.getByRole('link', { name: 'Narożniki' })).toHaveCount(0)
    expect((await page.goto('/pomieszczenie/kosmos'))?.status()).toBe(404)
    expect(errors).toEqual([])
  })

  test('wyszukiwarka podpowiada mimo braku polskich znaków', async ({ page }) => {
    const errors = collectPageErrors(page)
    await page.goto('/')
    await (await ready(page.getByRole('button', { name: 'Szukaj' }).first())).click()
    const dialog = page.getByRole('dialog')
    const field = dialog.getByLabel('Czego szukasz?')
    await expect(field).toBeFocused()
    await field.fill('zielone lozko')
    await expect(dialog.getByRole('link', { name: /Łóżko tapicerowane Molde/ })).toBeVisible()
    await expect(dialog.getByRole('link', { name: /Narożnik/ })).toHaveCount(0)
    await page.waitForTimeout(300)
    await expectAccessible(page, 'wyszukiwarka')
    await field.fill('zzzz')
    await expect(dialog.getByText(/Nic nie znaleźliśmy/)).toBeVisible()

    // Enter prowadzi do pełnej listy wyników.
    await field.fill('fotel')
    await field.press('Enter')
    await page.waitForURL('**/szukaj?q=fotel')
    await expect(page.getByRole('heading', { level: 1, name: /fotel/ })).toBeVisible()
    expect(await page.locator('main article').count()).toBeGreaterThan(2)
    await page.goto('/szukaj?q=zzzz')
    await expect(page.getByText(/Nic nie znaleźliśmy/)).toBeVisible()
    expect(errors).toEqual([])
  })

  test('filtry zawężają listę i zostają w adresie', async ({ page }) => {
    const errors = collectPageErrors(page)
    await page.goto('/sklep')
    const cards = page.locator('main article')
    // Lista pokazuje po 24 produkty, więc porównujemy liczbę podaną nad nią, a nie liczbę kart.
    const total = async () => Number.parseInt((await page.getByText(/^\d+\sprodukt(y|ów)?$/).first().innerText()), 10)
    const all = await total()
    const filters = page.getByRole('navigation', { name: 'Filtry' })
    await (await ready(filters.getByRole('button', { name: /^Cena/ }))).click()
    await page.getByRole('link', { name: /^do 500 zł/ }).click()
    await page.waitForURL(/cena=do-500/)
    await expect.poll(total).toBeLessThan(all)
    for (const text of await cards.locator('p.tabular').allInnerTexts()) if (/zł/.test(text)) expect(amount(text)).toBeLessThan(500)

    await page.getByLabel('Sortuj:').selectOption('cena-rosnaco')
    await page.waitForURL(/sortuj=cena-rosnaco/)
    expect(page.url()).toContain('cena=do-500')
    await expectAccessible(page, 'lista z filtrem')
    await filters.getByRole('link', { name: 'Wyczyść filtry' }).click()
    await expect.poll(total).toBe(all)

    await page.goto('/sklep?materac=160x200')
    const shown = await cards.allInnerTexts()
    expect(shown.length).toBeGreaterThan(1)
    for (const text of shown) expect(text).toMatch(/160/)
    expect(errors).toEqual([])
  })

  test('ulubione zostają w przeglądarce', async ({ page }) => {
    const errors = collectPageErrors(page)
    await page.goto('/sklep/fotele')
    const card = page.locator('main article').first()
    const title = (await card.getByRole('heading').innerText()).replace(/\s+/g, ' ').trim()
    await (await ready(card.getByRole('button', { name: /Dodaj do ulubionych/ }))).click()
    await expect(card.getByRole('button', { name: /Usuń z ulubionych/ })).toBeVisible()
    await page.getByRole('link', { name: 'Ulubione: 1' }).click()
    await page.waitForURL('**/ulubione')
    const saved = page.locator('main article')
    await expect(saved).toHaveCount(1)
    await expect(saved.first()).toContainText(title.split(' ').pop() ?? title)
    await expectAccessible(page, 'ulubione')
    await page.reload()
    await expect(saved).toHaveCount(1)
    await saved.getByRole('button', { name: /Usuń z ulubionych/ }).click()
    await expect(page.getByText('Nie masz jeszcze ulubionych.', { exact: false })).toBeVisible()
    expect(errors).toEqual([])
  })
})

test.describe('komplety i rabaty', () => {
  test('komplet z rabatem, a potem korzystniejszy kod — kwoty zgadzają się aż do panelu', async ({ page, request }, testInfo) => {
    const errors = collectPageErrors(page)
    const headers = await adminHeaders(request)
    const code = `TEST${testInfo.project.name.slice(0, 1).toUpperCase()}${Date.now().toString().slice(-8)}`
    const created = await request.post('/api/discount-codes', { headers, data: { code, kind: 'percent', value: 20, active: true, maxUses: 1 } })
    expect(created.ok()).toBe(true)
    const codeId = ((await created.json()) as { doc: { id: number } }).doc.id

    await page.goto('/produkt/fotel-uszak-falun')
    const set = page.getByRole('region', { name: 'Dobierz do kompletu' })
    // Nic nie jest zaznaczone z góry.
    for (const box of await set.getByRole('checkbox', { name: /Dodaj do kompletu/ }).all()) await expect(box).not.toBeChecked()
    const footstool = set.getByRole('checkbox', { name: /Podnóżek Falun/ })
    await ready(footstool)
    await set.getByRole('listitem').filter({ hasText: 'Podnóżek Falun' }).click({ position: { x: 50, y: 60 } })
    await expect(footstool).toBeChecked()
    await expect(set.getByText('oszczędzasz 34,90 zł')).toBeVisible()
    await expectAccessible(page, 'produkt z kompletem')
    await set.getByRole('button', { name: 'Dodaj komplet do koszyka' }).click()

    const drawer = page.getByRole('dialog')
    await expect(drawer).toContainText('Podnóżek Falun')
    await expect(drawer).toContainText('Rabat na kolejne produkty (−10%)')
    await expect(drawer).toContainText(/Dostawa od 99\s*zł za całe zamówienie/)
    await drawer.getByRole('link', { name: 'Przejdź do zamówienia' }).click()
    await page.waitForURL('**/zamowienie')
    const totals = page.getByRole('complementary', { name: 'Podsumowanie zamówienia' })
    await expect(totals.getByText('−34,90 zł')).toBeVisible()

    // Zły kod: jasny komunikat, rabat na kolejne produkty zostaje.
    await page.getByRole('button', { name: 'Mam kod rabatowy' }).click()
    const field = page.getByLabel('Kod rabatowy')
    await field.fill('nie-ma-takiego')
    await field.press('Enter')
    await expect(page.locator('#kod-rabatowy-blad')).toBeVisible()
    // Dobry kod (także małymi literami) jest korzystniejszy, więc zastępuje poprzedni rabat: 20% z 1639 zł.
    await field.fill(code.toLowerCase())
    await page.getByRole('button', { name: 'Zastosuj' }).click()
    await expect(totals.getByText('−327,80 zł')).toBeVisible()
    await expect(totals.getByText('−34,90 zł')).toHaveCount(0)
    await expectAccessible(page, 'zamówienie z kodem')

    const customer = testCustomer(`komplet-${testInfo.project.name}`)
    await fillCheckout(page, customer)
    await page.getByRole('radio', { name: /Przelew tradycyjny/ }).check({ force: true })
    await page.getByRole('checkbox', { name: /Akceptuję/ }).check()
    await page.getByRole('button', { name: 'Zamawiam z obowiązkiem zapłaty' }).click()
    await page.waitForURL('**/zamowienie/potwierdzenie/**')
    await expect(totals).toContainText(`Kod ${code}`)
    await expect(totals).toContainText('327,80')
    // Dostawa fotela jest osobno płatna i nie wchodzi do rabatu: 1639 − 327,80 + 99.
    await expect(totals).toContainText(/1[\s\u00a0\u202f]410,20/)

    // Świeże logowanie: testy w telefonie i na komputerze idą równolegle na tym samym koncie.
    const fresh = await adminHeaders(request)
    const orders = await request.get(`/api/orders?where[discountCode][equals]=${code}&depth=0`, { headers: fresh })
    expect(orders.ok()).toBe(true)
    const order = ((await orders.json()) as { docs: Array<{ subtotal: number; discountTotal: number; shippingCost: number; total: number }> }).docs[0]
    expect(order).toMatchObject({ subtotal: 1639, discountTotal: 327.8, shippingCost: 99, total: 1410.2 })

    // Kod był na jedno użycie — drugi raz już nie zadziała.
    await page.goto('/produkt/fotel-uszak-falun')
    await addToCart(page)
    await page.getByRole('dialog').getByRole('link', { name: 'Przejdź do zamówienia' }).click()
    await page.waitForURL('**/zamowienie')
    await page.getByRole('button', { name: 'Mam kod rabatowy' }).click()
    await page.getByLabel('Kod rabatowy').fill(code)
    await page.getByRole('button', { name: 'Zastosuj' }).click()
    await expect(page.locator('#kod-rabatowy-blad')).toBeVisible()
    await request.delete(`/api/discount-codes/${codeId}`, { headers: fresh })
    expect(errors).toEqual([])
  })

  test('koszyk podaje cenę dostawy według największej rzeczy i podpowiada dodatki', async ({ page }) => {
    const errors = collectPageErrors(page)
    await page.goto('/produkt/poduszki-dekoracyjne-magic-velvet')
    await addToCart(page)
    const drawer = page.getByRole('dialog')
    await expect(drawer).toContainText(/Dostawa od 19\s*zł za całe zamówienie/)
    const suggestions = drawer.getByRole('region', { name: 'Pasuje do Twojego koszyka' })
    await suggestions.getByRole('button', { name: /^Dodaj do koszyka/ }).first().click()
    await expect(drawer).toContainText('Rabat na kolejne produkty (−10%)')
    await expect(drawer).toContainText(/Dostawa od (99|249)\s*zł za całe zamówienie/)
    expect(errors).toEqual([])
  })

  test('kodów rabatowych nie da się podejrzeć bez zalogowania', async ({ request }) => {
    expect((await request.get('/api/discount-codes')).status()).toBe(403)
  })
})
