import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import { adminHeaders, collectPageErrors, expectAccessible, placeOrder, ready, signInAdmin, testCustomer } from './helpers'

/** Panel pracownika i właściciela: praca od zamówienia do rozliczenia, dostęp do danych, kalendarz, raport, licznik. */

type Part = { id: string; name: string; kind: string; quantity: number; segments: string[]; rates?: Record<string, number | null> }
type Card = { id: number; title: string; parts: Part[] }

/** Kontrola dostępności po zniknięciu krótkich komunikatów — w trakcie zanikania mają celowo słabszy kontrast. */
const expectAccessibleQuiet = async (page: Page, label: string) => {
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  await expectAccessible(page, label)
}

const PASSWORD = 'bezpieczne-haslo-1'
/** Każde urządzenie ma swój mebel: przebiegi idą równolegle, a stawki zapisują się na karcie mebla. */
const FURNITURE: Record<string, { slug: string; name: string; prices: string[] }> = {
  komputer: { slug: 'naroznik-velaro-grand', name: 'Velaro Grand', prices: ['5500', '5 500'] },
  telefon: { slug: 'naroznik-torino-max', name: 'Torino Max', prices: ['5800', '5 800'] },
}

test.describe('panel pracy', () => {
  test.describe.configure({ mode: 'serial' })

  let worker: BrowserContext
  let owner: BrowserContext
  let orderNumber = ''
  let orderId = 0
  let username = ''
  let name = ''
  let furniture = FURNITURE.komputer!
  const customer = testCustomer('produkcja')

  const open = async (browser: Browser, info: { project: { use: object } }) => browser.newContext({ ...info.project.use })

  test.beforeAll(async ({ browser }, info) => {
    worker = await open(browser, info)
    owner = await open(browser, info)
    username = `szwaczka-${info.project.name}-${Date.now()}`
    name = `Maria ${info.project.name}`
    furniture = FURNITURE[info.project.name] ?? furniture
  })

  test.afterAll(async () => {
    await worker.close()
    await owner.close()
  })

  const login = async (page: Page, user: string, password: string) => {
    await page.goto('/praca')
    await page.waitForURL('**/praca/logowanie')
    await page.getByLabel('Nazwa użytkownika').fill(user)
    await page.getByLabel('Hasło').fill(password)
    await (await ready(page.getByRole('button', { name: 'Zaloguj się' }))).click()
  }

  test('właściciel zakłada konto, a zamówienie trafia do produkcji', async ({ request }) => {
    const headers = await adminHeaders(request)
    const created = await request.post('/api/employees', { headers, data: { username, password: PASSWORD, name, segments: ['szycie'], active: true } })
    expect(created.status()).toBe(201)
    const weak = await request.post('/api/employees', { headers, data: { username: `${username}-2`, password: 'krotkie', name, segments: ['szycie'] } })
    expect(weak.status()).toBe(400)

    const page = await owner.newPage()
    await placeOrder(page, `/produkt/${furniture.slug}`, customer)
    const orders = (await (await request.get(`/api/orders?where[email][equals]=${encodeURIComponent(customer.email)}&depth=0`, { headers })).json()) as {
      docs: Array<{ id: number; orderNumber: string }>
    }
    orderNumber = orders.docs[0]?.orderNumber ?? ''
    orderId = orders.docs[0]?.id ?? 0
    expect(orderNumber).not.toBe('')
    expect((await request.patch(`/api/orders/${orderId}`, { headers, data: { status: 'in_production' } })).ok()).toBe(true)

    // Stawka za szycie siedziska; pozostałe elementy celowo zostają bez stawki.
    const cards = (await (await request.get(`/api/workshop-cards?where[title][contains]=${encodeURIComponent(furniture.name)}&depth=0`, { headers })).json()) as { docs: Card[] }
    const card = cards.docs[0]!
    const parts = card.parts.map((part) => ({ ...part, rates: { ...part.rates, szycie: part.kind === 'seat' || part.kind === 'chaise' ? 45.5 : null } }))
    expect((await request.patch(`/api/workshop-cards/${card.id}`, { headers, data: { parts } })).ok()).toBe(true)
    await page.close()
  })

  test('pracownik loguje się i wpisuje elementy z zamówienia', async () => {
    const page = await worker.newPage()
    const errors = collectPageErrors(page)
    await login(page, username, 'zle-haslo-123')
    await expect(page.getByRole('alert').filter({ hasText: 'Nieprawidłowa nazwa użytkownika lub hasło.' })).toBeVisible()
    await expectAccessibleQuiet(page, 'logowanie do panelu pracy')
    await page.getByLabel('Nazwa użytkownika').fill(username)
    await page.getByLabel('Hasło').fill(PASSWORD)
    await page.getByRole('button', { name: 'Zaloguj się' }).click()
    await expect(page.getByRole('heading', { name: 'Wykonane elementy' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Wyślij dzień do zatwierdzenia' })).toBeDisabled()
    await expectAccessibleQuiet(page, 'pusty dzień pracy')

    await page.getByRole('link', { name: 'Dodaj element' }).click()
    await page.waitForURL('**/praca/zadania')
    const task = page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2 }) }).filter({ hasText: orderNumber })
    await expect(task).toBeVisible()
    // Tylko własny dział, bez danych klienta i ceny sprzedaży.
    await expect(task.getByRole('heading', { name: 'Szycie' })).toBeVisible()
    await expect(task.getByRole('heading', { name: 'Stolarnia' })).toHaveCount(0)
    const html = await page.content()
    for (const secret of [customer.email, customer.lastName, customer.street, ...furniture.prices]) expect(html).not.toContain(secret)
    await expectAccessibleQuiet(page, 'zadania')

    await (await ready(task.getByRole('button', { name: /^Wpisz do dnia: Siedzisko, Szycie/ }))).click()
    await expect(page.getByText('Zapisano 1 sztukę.')).toBeVisible()
    await expect(task.getByRole('button', { name: /^Wpisz do dnia: Siedzisko, Szycie/ })).toHaveCount(0)
    await task.getByRole('button', { name: /^Wpisz do dnia: Bok, Szycie/ }).click()
    await expect(task.getByRole('button', { name: /^Wpisz do dnia: Bok, Szycie/ })).toHaveCount(0)

    await page.goto('/praca')
    await expect(page.getByText('stawka do ustalenia')).toBeVisible()
    // Nie da się dopisać więcej, niż jest w zamówieniu.
    await (await ready(page.getByRole('group', { name: /^Liczba sztuk: Siedzisko/ }).getByRole('button', { name: 'Więcej' }))).click()
    await expect(page.getByText('Ten element jest już wpisany w całości.')).toBeVisible()
    expect(errors).toEqual([])
    await page.close()
  })

  test('pracownik dopisuje mebel na magazyn, godziny i wysyła dzień', async () => {
    const page = await worker.newPage()
    await page.goto(`/praca/meble?q=${encodeURIComponent(furniture.name.toLowerCase())}`)
    await page.getByRole('link', { name: new RegExp(furniture.name) }).click()
    await expect(page.getByRole('heading', { level: 1, name: new RegExp(furniture.name) })).toBeVisible()
    await expect(page.getByText('Projekt. Sprawdź wymiary przed cięciem.')).toBeVisible()
    await expect(page.getByRole('img', { name: /Rzut z góry/ })).toBeVisible()
    await expectAccessibleQuiet(page, 'rysunek warsztatowy')
    await (await ready(page.getByRole('group', { name: 'Liczba sztuk: Szezlong, Szycie' }).getByRole('button', { name: 'Więcej' }))).click()
    await page.getByRole('button', { name: 'Wpisz do dnia: Szezlong, Szycie' }).click()
    await expect(page.getByText('Zapisano 2 sztuki.')).toBeVisible()

    await page.goto('/praca')
    await (await ready(page.getByLabel('Co zostało zrobione'))).fill('Załadunek mebli')
    await page.getByLabel('Czas (min)').fill('45')
    await page.getByRole('button', { name: 'Dodaj', exact: true }).click()
    await expect(page.getByText('kwotę ustali właściciel')).toBeVisible()
    await page.getByLabel('Początek').fill('07:00')
    await page.getByLabel('Koniec').fill('15:00')
    await page.getByLabel('Przerwa (min)').fill('30')
    await page.getByLabel('Uwagi do właściciela').fill('Zabrakło nici w kolorze ecru.')
    await page.getByRole('button', { name: 'Zapisz godziny i uwagi' }).click()
    await expect(page.getByText('Zapisano godziny i uwagi.')).toBeVisible()
    await expect(page.getByText('136,50 zł')).toBeVisible()
    await expectAccessibleQuiet(page, 'wypełniony dzień pracy')
    await page.getByRole('button', { name: 'Wyślij dzień do zatwierdzenia' }).click()
    await expect(page.getByText('Dzień wysłany do zatwierdzenia.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Cofnij wysłanie i popraw' })).toBeVisible()
    await expect(page.getByLabel('Początek')).toHaveCount(0)
    await page.close()
  })

  test('pracownik nie wejdzie do danych właściciela ani innych osób', async ({ request }) => {
    const page = await worker.newPage()
    for (const path of ['/praca/zatwierdzanie', '/praca/kalendarz', '/praca/pulpit', '/praca/plan', '/praca/ludzie', '/praca/kampanie', '/praca/inwestycje', '/praca/bezpieczenstwo']) {
      await page.goto(path)
      expect(new URL(page.url()).pathname).toBe('/praca')
    }
    expect((await page.request.get('/praca/rozliczenie/csv')).status()).toBe(403)
    expect((await page.request.get('/praca/bezpieczenstwo/kopia')).status()).toBe(401)
    // Panel sklepu odsyła do logowania, a w odpowiedzi nie ma nic z pulpitu właściciela.
    const admin = await (await page.request.get('/admin', { maxRedirects: 0 })).text()
    for (const text of ['panel sklepu', 'Ostatnie zamówienia', 'VEL-']) expect(admin).not.toContain(text)
    await page.goto('/admin')
    await page.waitForURL('**/admin/login**')

    // Ciasteczko nie wychodzi poza /praca i nie jest zwykłym tokenem do API.
    const cookie = (await worker.cookies()).find((item) => item.name === 'veluro-praca')
    expect(cookie).toMatchObject({ httpOnly: true, path: '/praca' })
    const attempts: Array<Record<string, string>> = [{}, { Authorization: `JWT ${cookie?.value}` }, { Cookie: `payload-token=${cookie?.value}` }]
    for (const headers of attempts) {
      for (const slug of ['orders', 'work-days', 'workshop-cards', 'employees', 'workshop-files', 'visits', 'messages', 'users', 'campaigns', 'proposals', 'audit-log', 'absences', 'plan-steps', 'globals/production']) {
        expect((await request.get(`/api/${slug}`, { headers })).status(), slug).toBe(403)
      }
    }
    for (const path of ['login', 'first-register', 'forgot-password', 'reset-password', 'refresh-token']) {
      expect((await request.post(`/api/employees/${path}`, { data: { username, password: PASSWORD } })).status(), path).toBe(403)
    }
    expect((await request.get('/praca/plik/1')).status()).toBe(401)
    await page.close()
  })

  test('właściciel uzupełnia stawki, odsyła dzień i zatwierdza', async ({ request }) => {
    const page = await owner.newPage()
    const errors = collectPageErrors(page)
    await signInAdmin(page.request)
    // Pierwsza strona właściciela to pulpit; dzień do zatwierdzenia czeka tam na liście.
    await page.goto('/praca')
    await page.waitForURL('**/praca/pulpit')
    await page.getByRole('link', { name: /Dni pracy do zatwierdzenia/ }).click()
    await page.waitForURL('**/praca/zatwierdzanie')
    const day = page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2, name: new RegExp(name) }) }).filter({ hasText: orderNumber })
    await expect(day).toBeVisible()
    await expect(day.getByRole('button', { name: /^Zatwierdź/ })).toBeDisabled()
    await expectAccessibleQuiet(page, 'zatwierdzanie')

    // Brakującą stawkę wpisuje w karcie mebla — dzień przelicza się sam.
    const headers = await adminHeaders(request)
    const card = ((await (await request.get(`/api/workshop-cards?where[title][contains]=${encodeURIComponent(furniture.name)}&depth=0`, { headers })).json()) as { docs: Card[] }).docs[0]!
    const parts = card.parts.map((part) => (part.kind === 'arm' ? { ...part, rates: { ...part.rates, szycie: 30 } } : part))
    expect((await request.patch(`/api/workshop-cards/${card.id}`, { headers, data: { parts } })).ok()).toBe(true)
    await page.reload()
    await (await ready(day.getByLabel(/^Kwota w złotych/))).fill('33,50')
    await day.getByRole('button', { name: 'Zapisz' }).click()
    await expect(day.getByText('200 zł')).toBeVisible()

    await day.getByRole('button', { name: /^Do poprawy/ }).click()
    await day.getByLabel('Co trzeba poprawić').fill('Sprawdź liczbę szezlongów.')
    await day.getByRole('button', { name: 'Odeślij do poprawy' }).click()
    await expect(day).toHaveCount(0)

    const work = await worker.newPage()
    await work.goto('/praca')
    await expect(work.getByText('Sprawdź liczbę szezlongów.')).toBeVisible()
    await (await ready(work.getByRole('group', { name: /^Liczba sztuk: Szezlong/ }).getByRole('button', { name: 'Mniej' }))).click()
    await expect(work.getByText('154,50 zł')).toBeVisible()
    await work.getByRole('button', { name: 'Wyślij dzień do zatwierdzenia' }).click()
    await expect(work.getByRole('button', { name: 'Cofnij wysłanie i popraw' })).toBeVisible()

    await page.reload()
    await (await ready(day.getByRole('button', { name: /^Zatwierdź/ }))).click()
    await expect(page.getByText('Dzień zatwierdzony.')).toBeVisible()

    await work.reload()
    await expect(work.getByText('Zatwierdzone za ten dzień')).toBeVisible()
    await expect(work.getByRole('button', { name: 'Cofnij wysłanie i popraw' })).toHaveCount(0)
    await work.goto('/praca/rozliczenie')
    await expect(work.getByText('154,50 zł').first()).toBeVisible()
    await expectAccessibleQuiet(work, 'rozliczenie pracownika')
    await work.close()

    await page.goto('/praca/rozliczenie')
    await expect(page.getByRole('region', { name }).getByText('154,50 zł').first()).toBeVisible()
    await expectAccessibleQuiet(page, 'rozliczenie właściciela')
    const csv = await (await page.request.get('/praca/rozliczenie/csv')).text()
    expect(csv).toContain(`${name};1;7,50;3;0,00;0,00;121,00;0,00;33,50;154,50;0,00`)
    expect(errors).toEqual([])
    await page.close()
  })

  test('kalendarz pokazuje dzień wysyłki i pozwala go zmienić', async () => {
    const page = await owner.newPage()
    await page.goto('/praca/kalendarz')
    const row = page.getByRole('listitem').filter({ hasText: orderNumber }).filter({ has: page.getByLabel(/^Dzień wysyłki/) })
    await expect(row.getByText('(wyliczona z czasu realizacji)')).toBeVisible()
    await expectAccessibleQuiet(page, 'kalendarz zamówień')
    const due = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)
    await (await ready(row.getByLabel(/^Dzień wysyłki/))).fill(due)
    await row.getByRole('button', { name: 'Zapisz termin' }).click()
    await expect(page.getByText('Termin zapisany.')).toBeVisible()
    await expect(row.getByText('(wyliczona z czasu realizacji)')).toHaveCount(0)
    await expect(row.getByLabel(/^Dzień wysyłki/)).toHaveValue(due)
    await page.close()
  })

  test('link do kalendarza i raport działają tylko z kluczem i nie zawierają danych klienta', async ({ request }, info) => {
    test.skip(info.project.name !== 'komputer', 'Klucz jest jeden na cały sklep, więc sprawdza go tylko jeden z równoległych przebiegów.')
    const headers = await adminHeaders(request)
    expect((await request.get('/api/raport')).status()).toBe(401)
    expect((await request.get('/praca/kalendarz/zly-klucz.ics')).status()).toBe(404)

    const page = await owner.newPage()
    await page.goto('/praca/kalendarz')
    for (const label of ['Utwórz link do kalendarza', 'Utwórz klucz do raportu']) {
      const button = page.getByRole('button', { name: label })
      if ((await button.count()) > 0) {
        await (await ready(button)).click()
        await expect(button).toHaveCount(0)
      }
    }
    const keys = (await (await request.get('/api/globals/production', { headers })).json()) as { calendarKey: string; reportKey: string }
    const calendar = await request.get(`/praca/kalendarz/${keys.calendarKey}.ics`)
    expect(calendar.headers()['content-type']).toContain('text/calendar')
    const ics = await calendar.text()
    const report = await request.get('/api/raport', { headers: { Authorization: `Bearer ${keys.reportKey}` } })
    expect(report.status()).toBe(200)
    const text = await report.text()
    for (const body of [ics, text]) {
      expect(body).toContain(orderNumber)
      for (const secret of [customer.email, customer.lastName, customer.street, customer.city]) expect(body).not.toContain(secret)
    }
    const { shop } = JSON.parse(text) as { shop: { plan: { tasksToday: number }; campaigns: { running: unknown[] }; costsToDecide: unknown[] } }
    expect(typeof shop.plan.tasksToday).toBe('number')
    expect(Array.isArray(shop.campaigns.running)).toBe(true)
    // Klucz kalendarza nie otwiera raportu, a wymieniony klucz przestaje działać.
    expect((await request.get('/api/raport', { headers: { Authorization: `Bearer ${keys.calendarKey}` } })).status()).toBe(401)
    page.on('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Utwórz nowy' }).first().click()
    await expect.poll(async () => (await request.get(`/praca/kalendarz/${keys.calendarKey}.ics`)).status()).toBe(404)
    await page.close()
  })

  test('wyłączone konto od razu traci dostęp', async ({ request }) => {
    const headers = await adminHeaders(request)
    const found = (await (await request.get(`/api/employees?where[username][equals]=${username}`, { headers })).json()) as { docs: Array<{ id: number }> }
    const id = found.docs[0]!.id
    expect((await request.patch(`/api/employees/${id}`, { headers, data: { active: false } })).ok()).toBe(true)
    const page = await worker.newPage()
    await page.goto('/praca')
    await page.waitForURL('**/praca/logowanie')
    // Rozliczenia muszą zostać, więc konta z zapisaną pracą nie da się usunąć.
    expect((await request.delete(`/api/employees/${id}`, { headers })).status()).toBe(400)
    await page.close()
  })
})

test('licznik odwiedzin zlicza stronę bez ciasteczek', async ({ page, request }) => {
  const headers = await adminHeaders(request)
  const total = async () => {
    const rows = (await (await request.get('/api/visits?where[path][equals]=/tkaniny&limit=100', { headers })).json()) as { docs: Array<{ views: number }> }
    return rows.docs.reduce((sum, row) => sum + row.views, 0)
  }
  const before = await total()
  // Przeglądarka testowa przedstawia się jak automat, którego licznik celowo pomija.
  await page.route('**/api/licznik', (route) => route.continue({ headers: { ...route.request().headers(), 'user-agent': 'Mozilla/5.0 (iPhone) Safari/604.1' } }))
  await page.goto('/tkaniny')
  await expect.poll(total).toBeGreaterThan(before)
  expect((await page.context().cookies()).length).toBe(0)
})
