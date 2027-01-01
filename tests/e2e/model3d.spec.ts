import { expect, test } from '@playwright/test'

import { collectPageErrors, expectAccessible, ready, signInAdmin } from './helpers'

/** Model liczy karta graficzna, a w testach robi to procesor, więc na pierwszy obraz czekamy dłużej. */
const DRAWN = { timeout: 40_000 }

test('klient ogląda mebel w 3D, zmienia ustawienie i wraca do zdjęć', async ({ page }) => {
  const errors = collectPageErrors(page)
  const models: string[] = []
  page.on('request', (request) => request.url().includes('/modele/') && models.push(request.url()))
  await page.goto('/produkt/naroznik-auris-max')
  // Ciężki plik pobiera się dopiero na życzenie.
  expect(models).toEqual([])

  await (await ready(page.getByRole('button', { name: 'Obejrzyj w 3D' }))).click()
  const stage = page.getByRole('application', { name: /Model 3D: Narożnik .*Auris Max/ })
  await expect(stage).toHaveAttribute('data-model3d', 'ready', DRAWN)
  await page.getByRole('group', { name: 'Ustawienie mebla' }).getByRole('button', { name: 'Do spania' }).click()
  await expect(stage).toHaveAttribute('data-model3d', 'ready', DRAWN)
  expect(models.length).toBeGreaterThanOrEqual(2)
  await stage.press('ArrowRight')
  await expectAccessible(page, 'model 3D')

  await page.getByRole('button', { name: 'Wróć do zdjęć' }).click()
  await expect(page.getByRole('region', { name: /Zdjęcia: Narożnik .*Auris Max/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('nowy model ma pokaz funkcji na prawdziwych zdjęciach, bez podglądu 3D', async ({ page }) => {
  const errors = collectPageErrors(page)
  await page.goto('/produkt/sofa-bianca')
  await expect(page.getByRole('heading', { level: 1, name: 'Sofa rozkładana Bianca' })).toBeVisible()
  await expect(page.getByText('wizualizac', { exact: false })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Obejrzyj w 3D' })).toHaveCount(0)
  const sleeping = page.getByRole('tab', { name: 'Spanie' })
  await (await ready(sleeping)).click()
  await expect(sleeping).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tabpanel', { name: 'Spanie' })).toContainText('Siedzisko wyjeżdża do przodu')
  expect(errors).toEqual([])
})

test('szef ustawia model i pobiera go jako plik', async ({ page }) => {
  await signInAdmin(page.context().request)
  await page.goto('/praca/wymiary/sofa-retro')
  await expect(page.locator('[data-model3d]')).toHaveAttribute('data-model3d', 'ready', DRAWN)
  await (await ready(page.getByLabel('Szerokość', { exact: true }))).fill('230')
  await page.getByLabel('Kolekcja').selectOption({ index: 1 })
  await expect(page.getByText(/^Wybrany: /)).toBeVisible()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Pobierz model 3D' }).click()])
  expect(file.suggestedFilename()).toBe('sofa-retro-230x95x90.glb')
})
