import AxeBuilder from '@axe-core/playwright'
import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test'
import { mkdir, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** Błędy JavaScript na stronie — test kończy się niepowodzeniem, jeśli jakiś się pojawi. */
export function collectPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

/** Otwiera pierwszy produkt z listy sklepu i zwraca jego nazwę. */
export async function openFirstProduct(page: Page): Promise<string> {
  await page.goto('/sklep')
  const firstProduct = page.locator('a[href^="/produkt/"]').first()
  await expect(firstProduct).toBeVisible()
  await firstProduct.click()
  await page.waitForURL('**/produkt/**')
  const title = (await page.getByRole('heading', { level: 1 }).innerText()).replace(/\s+/g, ' ').trim()
  expect(title.length).toBeGreaterThan(2)
  return title
}

/** Czeka, aż skrypty strony przejmą dany element — na obciążonym komputerze test bywa szybszy niż przeglądarka. */
export async function ready(locator: Locator): Promise<Locator> {
  await expect.poll(() => locator.evaluate((node) => Object.keys(node).some((key) => key.startsWith('__reactProps')))).toBe(true)
  return locator
}

export async function addToCart(page: Page): Promise<void> {
  await (await ready(page.getByRole('button', { name: 'Dodaj do koszyka' }).first())).click()
  await expect(page.getByRole('dialog').getByRole('heading', { name: /Koszyk/ })).toBeVisible()
}

export type Customer = {
  email: string
  firstName: string
  lastName: string
  phone: string
  street: string
  postalCode: string
  city: string
}

export function testCustomer(label: string): Customer {
  return {
    email: `test-${label}-${Date.now()}@example.com`,
    firstName: 'Anna',
    lastName: 'Testowa',
    phone: '600 100 200',
    street: 'ul. Długa 12/4',
    postalCode: '00950',
    city: 'Warszawa',
  }
}

export async function fillCheckout(page: Page, customer: Customer): Promise<void> {
  await page.getByLabel('E-mail', { exact: true }).fill(customer.email)
  await page.getByLabel('Imię', { exact: true }).fill(customer.firstName)
  await page.getByLabel('Nazwisko', { exact: true }).fill(customer.lastName)
  await page.getByLabel('Telefon', { exact: true }).fill(customer.phone)
  await page.getByLabel('Ulica, numer domu i mieszkania').fill(customer.street)
  await page.getByLabel('Kod pocztowy').pressSequentially(customer.postalCode)
  await page.getByLabel('Miejscowość').fill(customer.city)
}

/**
 * Automatyczna kontrola dostępności bieżącej strony (reguły WCAG 2.1 A i AA): kontrast,
 * etykiety pól, nazwy przycisków, poprawność atrybutów ARIA.
 */
export async function expectAccessible(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    // Niewidoczne strażniki fokusu z biblioteki menu: od razu przekazują fokus dalej, więc nikt na nich nie staje.
    .exclude('[data-base-ui-focus-guard]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  const summary = results.violations.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.slice(0, 4).map((node) => node.target.join(' ')),
  }))
  expect(summary, `Problemy z dostępnością na stronie: ${label}`).toEqual([])
}

/** Jedno logowanie naraz, także między osobnymi przebiegami testów: katalog tworzy się tylko raz, więc działa jak zamek. */
async function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const lock = join(tmpdir(), 'veluro-e2e-logowanie')
  await expect(async () => {
    // Zamek po przerwanym przebiegu nie może blokować następnych.
    const age = await stat(lock).then((info) => Date.now() - info.mtimeMs, () => 0)
    if (age > 20_000) await rm(lock, { recursive: true, force: true })
    await mkdir(lock)
  }).toPass({ timeout: 60_000, intervals: [100] })
  try {
    return await work()
  } finally {
    await rm(lock, { recursive: true, force: true })
  }
}

/**
 * Loguje administratora i sprawdza, czy sesja się utrzymała: dwa równoległe przebiegi testów (komputer i telefon),
 * które zalogują się w tej samej chwili na to samo konto, mogą nadpisać sobie sesję.
 */
export async function signInAdmin(request: APIRequestContext): Promise<string> {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
  let token = ''
  await oneAtATime(() =>
    expect(async () => {
      const response = await request.post('/api/users/login', { data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } })
      expect(response.ok()).toBe(true)
      token = ((await response.json()) as { token: string }).token
      const me = await request.get('/api/users/me', { headers: { Authorization: `JWT ${token}` } })
      expect(((await me.json()) as { user: unknown }).user).toBeTruthy()
    }).toPass({ timeout: 15_000 }),
  )
  return token
}

/** Nagłówki do API panelu — tylko w testach na lokalnym sklepie (dane administratora z .env). */
export async function adminHeaders(request: APIRequestContext): Promise<Record<string, string>> {
  return { Authorization: `JWT ${await signInAdmin(request)}` }
}

/** Składa zamówienie z przelewem na wskazany produkt; zwraca adres strony zamówienia i jej klucz. */
export async function placeOrder(page: Page, productPath: string, customer: Customer): Promise<{ url: string; token: string }> {
  await page.goto(productPath)
  await addToCart(page)
  await page.getByRole('dialog').getByRole('link', { name: 'Przejdź do zamówienia' }).click()
  await page.waitForURL('**/zamowienie')
  await fillCheckout(page, customer)
  await page.getByRole('radio', { name: /Przelew tradycyjny/ }).check({ force: true })
  await page.getByRole('checkbox', { name: /Akceptuję/ }).check()
  await page.getByRole('button', { name: 'Zamawiam z obowiązkiem zapłaty' }).click()
  await page.waitForURL('**/zamowienie/potwierdzenie/**')
  const url = page.url()
  return { url, token: new URL(url).pathname.split('/').pop() ?? '' }
}
