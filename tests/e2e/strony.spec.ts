import { expect, test } from '@playwright/test'

import { collectPageErrors } from './helpers'

test.describe('witryna', () => {
  test('strona główna pokazuje ofertę i prowadzi do sklepu', async ({ page }) => {
    const errors = collectPageErrors(page)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('a[href^="/produkt/"]').first()).toBeVisible()
    // Strona nie przewija się w poziomie.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
    expect(errors).toEqual([])
  })

  test('strony informacyjne są dostępne', async ({ page }) => {
    for (const [path, heading] of [
      ['/regulamin', 'Regulamin sklepu'],
      ['/polityka-prywatnosci', 'Polityka prywatności'],
      ['/zwroty-i-reklamacje', 'Zwroty i reklamacje'],
      ['/dostawa-i-platnosci', 'Dostawa i płatności'],
    ] as const) {
      const response = await page.goto(path)
      expect(response?.status(), path).toBe(200)
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    }
  })

  test('żaden odnośnik w sklepie nie prowadzi donikąd', async ({ page, request }) => {
    const starts = ['/', '/sklep', '/tkaniny', '/kontakt', '/odstapienie', '/regulamin', '/zwroty-i-reklamacje', '/dostawa-i-platnosci', '/polityka-prywatnosci', '/o-nas']
    const links = new Map<string, string>()
    const anchors = new Map<string, Set<string>>()
    const visit = async (path: string) => {
      const response = await request.get(path)
      const html = await response.text()
      anchors.set(path, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1] ?? '')))
      return { status: response.status(), html }
    }
    await page.goto('/sklep')
    const products = await page.locator('main a[href^="/produkt/"]').evaluateAll((items) => items.map((item) => item.getAttribute('href') ?? ''))
    // Po kilka stron naraz: przy pełnej ofercie to kilkadziesiąt adresów.
    const inParallel = async (paths: string[]) => {
      const results = new Map<string, Awaited<ReturnType<typeof visit>>>()
      for (let index = 0; index < paths.length; index += 6) {
        await Promise.all(paths.slice(index, index + 6).map(async (path) => results.set(path, await visit(path))))
      }
      return results
    }
    for (const [start, { status, html }] of await inParallel([...new Set([...starts, ...products])])) {
      expect(status, start).toBe(200)
      // Dane firmy wpisuje właściciel w panelu — do tego czasu sklep sam o nich przypomina. Innych luk być nie może.
      const gaps = [...html.matchAll(/\[UZUPEŁNIJ[^\]]*\]/g)].map((match) => match[0]).filter((gap) => !gap.includes('Dane sprzedawcy'))
      expect(gaps, `${start} ma niewypełnione miejsce`).toEqual([])
      for (const match of html.matchAll(/<a[^>]+href="(\/[^"/][^"]*|\/|#[^"]+)"/g)) {
        const href = (match[1] ?? '').replace(/&amp;/g, '&')
        links.set(href.startsWith('#') ? `${start}${href}` : href, start)
      }
    }
    expect(links.size).toBeGreaterThan(20)
    const rest = [...new Set([...links.keys()].map((href) => href.split('#')[0] || '/'))].filter((path) => !anchors.has(path))
    const visited = await inParallel(rest)
    for (const [href, source] of links) {
      const [path = '/', hash] = href.split('#')
      if (visited.has(path)) expect(visited.get(path)?.status, `${href} (na stronie ${source})`).toBe(200)
      if (hash) expect([...(anchors.get(path) ?? [])], `${href} (na stronie ${source})`).toContain(decodeURIComponent(hash))
    }
  })

  test('nieistniejący adres daje czytelną stronę „nie znaleziono”', async ({ page }) => {
    const response = await page.goto('/tej-strony-nie-ma')
    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { level: 1, name: 'Tej strony już tu nie ma' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Zobacz meble' })).toBeVisible()
    expect((await page.goto('/a/b/c'))?.status()).toBe(404)
  })

  test('formularz kontaktowy sprawdza dane i przyjmuje wiadomość', async ({ page }, testInfo) => {
    const errors = collectPageErrors(page)
    await page.goto('/kontakt')
    const send = page.getByRole('button', { name: 'Wyślij wiadomość' })
    await send.click()
    await expect(page.getByText('Podaj adres e-mail — na niego odpowiemy.')).toBeVisible()

    await page.getByLabel('Imię i nazwisko').fill('Jan Testowy')
    await page.getByLabel('E-mail', { exact: true }).fill(`kontakt-${testInfo.project.name}-${Date.now()}@example.com`)
    await page.getByLabel('Wiadomość').fill('Wiadomość z testu automatycznego — proszę zignorować.')
    await send.click()
    await expect(page.getByRole('heading', { name: 'Dziękujemy za wiadomość' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('wyszukiwarki dostają spójne wskazówki', async ({ page, request }) => {
    const robots = await request.get('/robots.txt')
    expect(robots.status()).toBe(200)
    const sitemap = await request.get('/sitemap.xml')
    expect(sitemap.status()).toBe(200)
    const feed = await request.get('/produkty.xml')
    expect(feed.status()).toBe(200)
    expect(feed.headers()['content-type']).toContain('application/xml')

    await page.goto('/')
    const preparing = (await page.getByText('Sklep w przygotowaniu', { exact: false }).count()) > 0
    const robotsMeta = await page.locator('meta[name="robots"]').getAttribute('content')
    if (preparing) {
      // Tryb przygotowania: sklep prosi wyszukiwarki, żeby go jeszcze nie pokazywały.
      expect(robotsMeta).toContain('noindex')
      expect(await robots.text()).toContain('Disallow: /')
      expect(await sitemap.text()).not.toContain('<loc>')
      expect(await feed.text()).not.toContain('<item>')
    } else {
      expect(robotsMeta ?? '').not.toContain('noindex')
      expect(await robots.text()).toContain('Sitemap:')
      expect(await sitemap.text()).toContain('/produkt/')
    }
  })

  test('strona produktu ma dane dla wyszukiwarek', async ({ page }) => {
    await page.goto('/sklep')
    await page.locator('a[href^="/produkt/"]').first().click()
    await page.waitForURL('**/produkt/**')
    // Sprawdzamy to, co dostaje wyszukiwarka: stronę prosto z serwera.
    await page.reload()
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents()
    const data = blocks.flatMap((block) => JSON.parse(block) as Array<Record<string, unknown>>)
    const product = data.find((entry) => entry['@type'] === 'Product') as { name: string; offers: { price: string; priceCurrency: string } } | undefined
    expect(product?.name).toBeTruthy()
    expect(product?.offers.priceCurrency).toBe('PLN')
    expect(Number(product?.offers.price)).toBeGreaterThan(0)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/produkt\//)
  })
})

test.describe('panel administracyjny', () => {
  test('strona logowania jest po polsku i nie wpuszcza bez hasła', async ({ page }) => {
    await page.goto('/admin')
    await page.waitForURL('**/admin/login**')
    await expect(page.locator('#field-email')).toBeVisible()
    await expect(page.locator('#field-password')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Zaloguj' })).toBeVisible()
  })

  test('dane zamówień nie są dostępne bez zalogowania', async ({ request }) => {
    for (const path of ['/api/orders', '/api/messages', '/api/users', '/api/counters']) {
      const response = await request.get(path)
      expect(response.status(), path).toBe(403)
    }
  })
})
