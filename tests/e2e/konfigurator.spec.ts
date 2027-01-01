import { expect, test } from '@playwright/test'

import { collectPageErrors, expectAccessible, fillCheckout, testCustomer } from './helpers'

test.describe('konfigurator', () => {
  test('tkanina z próbnika: cena, brak zwrotu i zamówienie się zgadzają', async ({ page }, testInfo) => {
    const errors = collectPageErrors(page)
    await page.goto('/produkt/naroznik-auris-max')

    // Cena za wybraną konfigurację (atrybut przy kwocie, która płynnie się przewija).
    const priceText = () => page.locator('[data-price]').first().getAttribute('data-price')
    const base = Number((await priceText()) ?? 0)
    expect(base).toBeGreaterThan(0)

    // Wymiar jest stały — nie ma czego wybierać. Na start: kolor ze zdjęć, z prawem do zwrotu.
    await expect(page.getByRole('group', { name: /Wymiar/ })).toHaveCount(0)
    await expect(page.getByText('280 × 200 × 100 cm')).toBeVisible()
    await expect(page.getByText('Kolor ze zdjęć — 14 dni na zwrot')).toBeVisible()
    await expect(page.getByRole('radio', { name: /Kolor ze zdjęć/ })).toBeChecked()

    // Tkanina z dopłatą procentową podnosi cenę, a sklep od razu mówi, że takiego mebla nie można zwrócić.
    await page.locator('label.choice', { hasText: 'Baloo' }).click()
    await expect.poll(async () => Number((await priceText()) ?? 0)).toBeGreaterThan(base)
    await expect(page.getByText('Szyjemy na Twoje zamówienie')).toBeVisible()
    await page.getByRole('button', { name: /Wróć do koloru ze zdjęć/ }).click()
    await expect.poll(async () => Number((await priceText()) ?? 0)).toBe(base)
    await page.locator('label.choice', { hasText: 'Baloo' }).click()
    await page.locator('label.choice', { hasText: 'Po lewej' }).click()
    await expect(page.getByText('Na zdjęciach inny kolor tkaniny', { exact: false })).toBeVisible()
    const finalPrice = Number((await priceText()) ?? 0)

    await page.getByRole('button', { name: 'Dodaj do koszyka' }).first().click()
    const drawer = page.getByRole('dialog')
    await expect(drawer).toContainText('Szyte na zamówienie, bez zwrotu')
    await expect(drawer).toContainText('Baloo')
    await expect(drawer).toContainText('szezlong po lewej')

    // Serwer liczy kwotę sam — zamówienie przechodzi tylko wtedy, gdy zgadza się z tym, co widział klient.
    await drawer.getByRole('link', { name: 'Przejdź do zamówienia' }).click()
    await page.waitForURL('**/zamowienie')
    await fillCheckout(page, testCustomer(`konfigurator-${testInfo.project.name}`))
    await page.getByRole('radio', { name: /Przelew tradycyjny/ }).check({ force: true })
    await page.getByRole('checkbox', { name: /Akceptuję/ }).check()
    // Bez potwierdzenia, że mebla nie można zwrócić, zamówienie nie przejdzie.
    await page.getByRole('button', { name: 'Zamawiam z obowiązkiem zapłaty' }).click()
    await expect(page.getByText('Zaznacz to pole, aby zamówić mebel w tkaninie z próbnika.')).toBeVisible()
    await page.getByRole('checkbox', { name: /nie można zwrócić/ }).check()
    await page.getByRole('button', { name: 'Zamawiam z obowiązkiem zapłaty' }).click()
    await page.waitForURL('**/zamowienie/potwierdzenie/**')

    const summary = page.getByRole('complementary', { name: 'Podsumowanie zamówienia' })
    await expect(summary).toContainText('Szyte na zamówienie, bez zwrotu')
    await expect(summary).toContainText('Baloo')
    await expect(summary).toContainText(new Intl.NumberFormat('pl-PL', { useGrouping: 'always' } as Intl.NumberFormatOptions).format(finalPrice).replace(/\s/g, ' '))

    // Nie ma czego zwracać, więc strona zamówienia nie proponuje odstąpienia, a formularz to wyjaśnia.
    await expect(page.getByRole('main').getByRole('link', { name: 'Odstąp od umowy tutaj' })).toHaveCount(0)
    const token = new URL(page.url()).pathname.split('/').pop()
    await page.goto(`/odstapienie?zamowienie=${token}`)
    await expect(page.getByRole('heading', { name: 'Tych mebli nie można zwrócić' })).toBeVisible()
    await expectAccessible(page, 'odstąpienie — bez zwrotu')
    expect(errors).toEqual([])
  })

  test('karta produktu: wymiary elementów, czyszczenie i użytkowanie', async ({ page, isMobile }) => {
    const errors = collectPageErrors(page)
    await page.goto('/produkt/naroznik-auris-max')
    await page.getByRole('link', { name: 'Karta produktu' }).click()
    await page.waitForURL('**/naroznik-auris-max/karta')
    await expect(page.getByRole('heading', { level: 1, name: /Auris Max/ })).toBeVisible()
    await expect(page.getByText('ok. 12 cm').first()).toBeVisible()
    await expect(page.getByRole('img', { name: /Widok z przodu/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Użytkowanie' })).toBeVisible()
    // Nikt nie podał wypełnienia, więc karta nie udaje, że je zna.
    await expect(page.getByRole('heading', { name: 'Wypełnienie' })).toHaveCount(0)
    await expectAccessible(page, 'karta produktu')
    if (!isMobile) {
      await page.emulateMedia({ media: 'print' })
      await expect(page.locator('footer')).toBeHidden()
      await expect(page.getByRole('button', { name: /Drukuj/ })).toBeHidden()
      await page.emulateMedia({ media: null })
    }
    expect((await page.goto('/produkt/sofa-altezza'))?.status()).toBe(404)
    expect(errors.filter((error) => !error.includes('404'))).toEqual([])
  })

  test('łóżka: kategoria, wymiary materaca i kolor ze zdjęć z prawem do zwrotu', async ({ page }) => {
    const errors = collectPageErrors(page)
    await page.goto('/sklep/lozka')
    await expect(page.getByRole('heading', { level: 1, name: 'Łóżka tapicerowane' })).toBeVisible()
    // Liczba łóżek rośnie z ofertą, więc sprawdzamy tylko, że lista nie jest skrócona.
    expect(await page.locator('main article').count()).toBeGreaterThanOrEqual(10)
    await expectAccessible(page, 'kategoria łóżek')

    await page.locator('main article a', { hasText: 'Molde' }).first().click()
    await page.waitForURL('**/produkt/lozko-tapicerowane-molde-160x200')
    await expect(page.getByText('160 × 200 cm').first()).toBeVisible()
    await expect(page.getByText('Kolor ze zdjęć — 14 dni na zwrot')).toBeVisible()
    await expectAccessible(page, 'strona łóżka')
    // Pod produktem najpierw inne łóżka.
    await expect(page.locator('main article').first()).toContainText('Łóżko')

    // Mebel w wersji standardowej nie wymaga dodatkowej zgody przy zamówieniu.
    await page.getByRole('button', { name: 'Dodaj do koszyka' }).first().click()
    const drawer = page.getByRole('dialog')
    await expect(drawer).toContainText('Molde')
    await expect(drawer).not.toContainText('bez zwrotu')
    await drawer.getByRole('link', { name: 'Przejdź do zamówienia' }).click()
    await page.waitForURL('**/zamowienie')
    await expect(page.getByRole('checkbox', { name: /Akceptuję/ })).toBeVisible()
    await expect(page.getByRole('checkbox', { name: /nie można zwrócić/ })).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('próbnik: klient zamawia bezpłatne próbki', async ({ page }) => {
    const errors = collectPageErrors(page)
    await page.goto('/tkaniny')
    const firstColor = page.locator('label', { hasText: 'Zamów próbkę' }).first()
    await firstColor.click()
    await page.locator('label', { hasText: 'Zamów próbkę' }).nth(5).click()
    await expect(page.getByText('2 z')).toBeVisible()

    await page.getByLabel('Imię i nazwisko').fill('Anna Testowa')
    await page.getByLabel('E-mail', { exact: true }).fill(`probki-${Date.now()}@example.com`)
    await page.getByLabel('Ulica i numer').fill('Prosta 1')
    await page.getByLabel('Kod pocztowy').fill('00950')
    await page.getByLabel('Miejscowość').fill('Warszawa')
    await page.getByRole('button', { name: /Zamów próbki \(2\)/ }).click()
    await expect(page.getByRole('heading', { name: 'Próbki są w drodze do realizacji' })).toBeVisible()
    expect(errors).toEqual([])
  })
})
