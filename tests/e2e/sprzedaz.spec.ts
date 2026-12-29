import { expect, test } from '@playwright/test'

import { collectPageErrors } from './helpers'

test.describe('sprzedaż', () => {
  test('strona główna pokazuje promocje z terminem, a filtr „Promocje” zawęża listę', async ({ page }) => {
    const errors = collectPageErrors(page)
    await page.goto('/')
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

  test('strona produktu w promocji: oszczędność, najniższa cena z 30 dni i termin', async ({ page }) => {
    await page.goto('/')
    const dated = page.locator('#promocje article').filter({ hasText: /Promocja do|Kończy się za/ })
    await dated.first().locator('a[href^="/produkt/"]').first().click()
    await page.waitForURL('**/produkt/**')
    await expect(page.getByText(/^Oszczędzasz /).first()).toBeVisible()
    await expect(page.getByText(/Najniższa cena z 30 dni przed obniżką/).first()).toBeVisible()
    await expect(page.getByText(/Promocja (trwa do|kończy się za)/).first()).toBeVisible()
  })

  test('promocja bez podanego terminu: jest obniżka, ale sklep nie wymyśla jej końca', async ({ page }) => {
    await page.goto('/produkt/naroznik-auris-max')
    await expect(page.getByText(/^Oszczędzasz /).first()).toBeVisible()
    await expect(page.getByText(/Najniższa cena z 30 dni przed obniżką/).first()).toBeVisible()
    await expect(page.getByText(/Promocja (trwa do|kończy się za)/)).toHaveCount(0)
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
