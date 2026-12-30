import { expect, test, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test'

import { adminHeaders, collectPageErrors, expectAccessible, ready, signInAdmin } from './helpers'

/** Biuro: wypłaty, faktury, zgłoszenia anonimowe i zamknięcie miesiąca — razem z tym, czego nikt inny nie zobaczy. */

const PASSWORD = 'bezpieczne-haslo-1'
const ACCOUNT = '61109010140000071219812874'
const warsaw = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' })
const today = warsaw.format(new Date())
const month = today.slice(0, 7)

/** Kontrola po zniknięciu krótkich komunikatów — w trakcie zanikania mają celowo słabszy kontrast. */
const accessible = async (page: Page, label: string) => {
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  await expectAccessible(page, label)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, `Strona ${label} wychodzi poza ekran`).toBeLessThanOrEqual(0)
}

const ownerPage = async (context: BrowserContext): Promise<Page> => {
  await signInAdmin(context.request)
  const page = await context.newPage()
  page.on('dialog', (dialog) => void dialog.accept())
  return page
}

const create = async (request: APIRequestContext, headers: Record<string, string>, collection: string, data: object) => {
  const response = await request.post(`/api/${collection}`, { headers, data })
  expect(response.status(), await response.text()).toBe(201)
  return ((await response.json()) as { doc: { id: number } }).doc.id
}

test('wypłata: dodatki, zapis, zamknięte dni i widok pracownika', async ({ browser, request }, info) => {
  const headers = await adminHeaders(request)
  const name = `Olga ${info.project.name}`
  const username = `olga-${info.project.name}-${Date.now()}`
  expect((await request.post('/api/employees', { headers, data: { username, password: PASSWORD, name, segments: ['szycie'], bankAccount: '61 1090 1014 0000 0712 1981 2847' } })).status()).toBe(400)
  const employee = await create(request, headers, 'employees', { username, password: PASSWORD, name, segments: ['szycie'], bankAccount: ACCOUNT, active: true })
  const paidDay = await create(request, headers, 'work-days', { employee, date: today, status: 'approved', extras: [{ description: 'Pakowanie', amount: 200 }] })
  const waitingDay = await create(request, headers, 'work-days', { employee, date: `${month}-01`, status: 'submitted', extras: [{ description: 'Sprzątanie', amount: 40 }] }).catch(() => 0)

  const owner = await browser.newContext({ ...info.project.use })
  const page = await ownerPage(owner)
  const errors = collectPageErrors(page)
  await page.goto(`/praca/wyplaty?miesiac=${month}`)
  const card = page.getByRole('region', { name, exact: true }).first()
  await expect(card.getByText('200 zł').first()).toBeVisible()
  await expect(card.getByText('61 1090 1014 0000 0712 1981 2874')).toBeVisible()
  if (waitingDay) await expect(card.getByText('Niezatwierdzone dni: 1')).toBeVisible()

  const add = async (kind: string, amount: string, note: string) => {
    if (!(await card.getByLabel(/^Rodzaj dodatku/).isVisible())) await card.getByText('Dodaj premię, zaliczkę lub potrącenie').click()
    await (await ready(card.getByLabel(/^Rodzaj dodatku/))).selectOption({ label: kind })
    await card.getByLabel('Kwota (zł)').fill(amount)
    await card.getByLabel('Opis (nieobowiązkowy)').fill(note)
    await card.getByRole('button', { name: 'Dodaj', exact: true }).click()
  }
  await add('Premia lub dodatek', '50,50', 'za pośpiech')
  await expect(card.getByText('250,50 zł')).toBeVisible()
  await add('Podatek i składki', '30', '')
  await expect(card.getByText('220,50 zł')).toBeVisible()
  await accessible(page, 'wypłaty')

  // Kwota zmieniła się w tle: zapis musi się zatrzymać, zanim pójdzie zły przelew.
  expect((await request.patch(`/api/work-days/${paidDay}`, { headers, data: { extras: [{ description: 'Pakowanie', amount: 210 }] } })).ok()).toBe(true)
  await card.getByRole('button', { name: 'Zapisz jako wypłacone' }).click()
  await expect(page.getByText(/Kwota zmieniła się na 230,50\szł/)).toBeVisible()
  await page.reload()
  await (await ready(card.getByRole('button', { name: 'Zapisz jako wypłacone' }))).click()
  await expect(card.getByText(/^Wypłacono \d\d\.\d\d\.\d{4}$/)).toBeVisible()
  await expect(card.getByText('230,50 zł')).toBeVisible()

  // Wypłacony dzień jest zamknięty także od strony panelu i API.
  for (const change of [{ status: 'returned' }, { extras: [] }]) expect((await request.patch(`/api/work-days/${paidDay}`, { headers, data: change })).status()).toBe(400)
  expect((await request.delete(`/api/work-days/${paidDay}`, { headers })).status()).toBe(400)
  expect((await request.delete(`/api/employees/${employee}`, { headers })).status()).toBe(400)
  expect((await request.post('/api/payouts', { headers, data: { employee, month: '2026-01', status: 'paid', total: 1 } })).status()).toBe(403)

  const worker = await browser.newContext({ ...info.project.use })
  const mine = await worker.newPage()
  await mine.goto('/praca/logowanie')
  await mine.getByLabel('Nazwa użytkownika').fill(username)
  await mine.getByLabel('Hasło').fill(PASSWORD)
  await (await ready(mine.getByRole('button', { name: 'Zaloguj się' }))).click()
  await mine.waitForURL('**/praca')
  await mine.goto('/praca/rozliczenie')
  const payout = mine.getByRole('region', { name: 'Wypłata' })
  await expect(payout.getByText('230,50 zł')).toBeVisible()
  await expect(payout.getByText('za pośpiech')).toBeVisible()
  await accessible(mine, 'rozliczenie z wypłatą')
  for (const path of ['wyplaty', 'faktury', 'biuro', 'zgloszenia']) {
    await mine.goto(`/praca/${path}`)
    await expect(mine).toHaveURL(/\/praca$/)
  }
  for (const path of ['wyplaty/csv', 'faktury/csv', 'rozliczenie/csv', 'faktury/1/ksef']) expect((await mine.request.get(`/praca/${path}`)).status()).toBe(403)

  await card.getByRole('button', { name: 'Cofnij zapis' }).click()
  await expect(card.getByRole('button', { name: 'Zapisz jako wypłacone' })).toBeVisible()
  expect((await request.patch(`/api/work-days/${paidDay}`, { headers, data: { status: 'returned' } })).ok()).toBe(true)
  expect(errors).toEqual([])
  await worker.close()
  await owner.close()
})

test('zgłoszenie anonimowe: bez śladu autora, odpowiedź tylko z kodem', async ({ browser, page, request }, info) => {
  const errors = collectPageErrors(page)
  const text = `Przy pile brakuje osłony (${info.project.name} ${Date.now()}).`
  await page.goto('/zgloszenie')
  await accessible(page, 'zgłoszenie anonimowe')
  await (await ready(page.getByLabel('Temat'))).selectOption({ label: 'Bezpieczeństwo pracy' })
  await page.getByLabel('Co się dzieje?').fill('krótko')
  await page.getByRole('button', { name: 'Wyślij anonimowo' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'choć jedno zdanie' })).toBeVisible()
  // Po błędzie temat i treść zostają w formularzu.
  await expect(page.getByLabel('Co się dzieje?')).toHaveValue('krótko')
  await page.getByLabel('Co się dzieje?').fill(text)
  await page.getByRole('button', { name: 'Wyślij anonimowo' }).click()
  const code = (await page.getByRole('status').locator('strong').textContent()) ?? ''
  expect(code).toMatch(/^([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/)

  const headers = await adminHeaders(request)
  for (const method of ['get', 'post'] as const) expect((await page.request[method]('/api/reports')).status()).toBe(403)
  const found = (await (await request.get(`/api/reports?where[message][equals]=${encodeURIComponent(text)}`, { headers })).json()) as { docs: Array<Record<string, unknown>> }
  expect(Object.keys(found.docs[0] ?? {}).sort()).toEqual(['day', 'id', 'message', 'reply', 'status', 'topic'])

  const read = async () => {
    await page.goto('/zgloszenie')
    await (await ready(page.getByLabel('Kod zgłoszenia'))).fill(code.toLowerCase())
    await page.getByRole('button', { name: 'Sprawdź odpowiedź' }).click()
  }
  await read()
  await expect(page.getByText('Nie ma jeszcze odpowiedzi.')).toBeVisible()

  const context = await browser.newContext({ ...info.project.use })
  const owner = await ownerPage(context)
  await owner.goto('/praca/zgloszenia')
  const item = owner.getByRole('listitem').filter({ hasText: text })
  await (await ready(item.getByLabel('Odpowiedź'))).fill('Osłona będzie w poniedziałek.')
  await item.getByRole('button', { name: 'Zapisz odpowiedź' }).click()
  await expect(item.getByText('W toku')).toBeVisible()
  await accessible(owner, 'zgłoszenia u właściciela')
  await context.close()

  await read()
  await expect(page.getByText('Osłona będzie w poniedziałek.')).toBeVisible()
  await page.getByLabel('Kod zgłoszenia').fill('AAAA-BBBB-CCCC-DDDD')
  await page.getByRole('button', { name: 'Sprawdź odpowiedź' }).click()
  await expect(page.getByText('Nie ma zgłoszenia z tym kodem.')).toBeVisible()
  expect(errors).toEqual([])
})

test.describe('faktury', () => {
  // Numeracja i dane firmy są wspólne dla całego sklepu, więc ten przebieg idzie na jednym urządzeniu.
  test.skip(({ isMobile }) => isMobile)

  type Company = Record<string, string | null>
  let before: { company: Company; invoicing: Record<string, string | null> } | null = null
  const orders: number[] = []

  test.afterAll(async ({ request }) => {
    const headers = await adminHeaders(request)
    if (before) await request.post('/api/globals/settings', { headers, data: before })
    for (const id of orders) await request.patch(`/api/orders/${id}`, { headers, data: { isTest: true } })
  })

  test('od zamówienia do KSeF, zakupy z terminem i zamknięcie miesiąca', async ({ browser, request }, info) => {
    const headers = await adminHeaders(request)
    const settings = (await (await request.get('/api/globals/settings', { headers })).json()) as { company?: Company; invoicing?: Company }
    const pick = (group: Company | undefined, keys: string[]) => Object.fromEntries(keys.map((key) => [key, group?.[key] ?? null]))
    before = { company: pick(settings.company, ['legalName', 'street', 'postalCode', 'city', 'nip']), invoicing: pick(settings.invoicing, ['vat', 'prefix']) }

    const stamp = String(Date.now()).slice(-7)
    const order = (suffix: string, extra: object) =>
      create(request, headers, 'orders', {
        orderNumber: `TST-${stamp}${suffix}`,
        status: 'confirmed',
        paymentStatus: 'paid',
        items: [{ title: 'Narożnik Velaro Grand', variantName: 'Jasnoszary', unitPrice: 5500, quantity: 1, lineTotal: 5500, discount: 100 }],
        subtotal: 5500,
        discountTotal: 100,
        shippingCost: 199,
        paymentFee: 0,
        total: 5599,
        paymentMethod: 'transfer',
        shippingMethodName: 'Transport',
        firstName: 'Anna',
        lastName: 'Próbna',
        email: `faktura-${stamp}@example.com`,
        phone: '600700800',
        shippingAddress: { street: 'Polna 2', postalCode: '30-001', city: 'Kraków' },
        isTest: false,
        ...extra,
      })
    orders.push(await order('A', { invoice: { wanted: true, companyName: `Hotel ${stamp}`, nip: '5260001246' } }))
    orders.push(await order('B', { invoice: { wanted: false } }))
    await order('C', { isTest: true })

    const context = await browser.newContext({ ...info.project.use })
    const page = await ownerPage(context)
    const errors = collectPageErrors(page)
    await page.goto('/praca/faktury')
    const waiting = page.getByRole('listitem').filter({ hasText: `Hotel ${stamp}` })
    await (await ready(waiting.getByRole('button', { name: 'Wystaw fakturę' }))).click()
    await expect(page.getByText(/Najpierw uzupełnij w ustawieniach sklepu/)).toBeVisible()

    const company = { legalName: 'Meble Testowe Sp. z o.o.', street: 'Leśna 1', postalCode: '00-001', city: 'Warszawa', nip: '5260001246' }
    expect((await request.post('/api/globals/settings', { headers, data: { company: { ...settings.company, ...company }, invoicing: { ...settings.invoicing, vat: '23', prefix: `T${stamp}` } } })).ok()).toBe(true)
    await page.reload()
    await (await ready(waiting.getByRole('button', { name: 'Wystaw fakturę' }))).click()
    const ksef = page.getByRole('listitem').filter({ has: page.getByText('Pobierz plik do KSeF') }).filter({ hasText: `Hotel ${stamp}` })
    await expect(ksef).toBeVisible()
    await accessible(page, 'faktury')

    const href = (await ksef.getByRole('link', { name: 'Pobierz plik do KSeF' }).getAttribute('href')) ?? ''
    const xml = await (await page.request.get(href)).text()
    expect(xml).toContain('<P_13_1>4552.03</P_13_1><P_14_1>1046.97</P_14_1><P_15>5599.00</P_15>')
    expect((await request.get(href)).status()).toBe(200)
    await ksef.getByLabel(/^Numer z KSeF/).fill('cokolwiek')
    await ksef.getByRole('button', { name: 'Zapisz numer' }).click()
    await expect(page.getByText(/To nie wygląda na numer KSeF/)).toBeVisible()
    await ksef.getByLabel(/^Numer z KSeF/).fill('5260001246-20270108-0123456789AB-CD')
    await ksef.getByRole('button', { name: 'Zapisz numer' }).click()
    await expect(ksef).toHaveCount(0)

    // Faktura dla osoby prywatnej: po numerze zamówienia, z kolejnym numerem, tylko raz.
    const ask = async (number: string) => {
      await page.getByLabel('Numer zamówienia').fill(number)
      await page.getByRole('button', { name: 'Wystaw fakturę' }).last().click()
    }
    await ask(`TST-${stamp}C`)
    await expect(page.getByText(/To zamówienie testowe/)).toBeVisible()
    await ask(`tst-${stamp}b`)
    const issued = page.getByRole('listitem').filter({ hasText: 'Anna Próbna' }).filter({ hasText: `T${stamp}/` })
    await expect(issued.first()).toBeVisible()
    await ask(`TST-${stamp}B`)
    await expect(page.getByText(/Do tego zamówienia jest już faktura/)).toBeVisible()

    const invoices = (await (await request.get(`/api/invoices?where[number][like]=T${stamp}&sort=sequence&depth=0`, { headers })).json()) as { docs: Array<{ id: number; sequence: number; number: string }> }
    expect(invoices.docs).toHaveLength(2)
    expect((invoices.docs[1]?.sequence ?? 0) - (invoices.docs[0]?.sequence ?? 0)).toBe(1)

    // Wystawionej faktury nie da się ani zmienić, ani usunąć.
    const first = invoices.docs[0]!.id
    await request.patch(`/api/invoices/${first}`, { headers, data: { partner: 'Ktoś inny', gross: 1 } })
    expect(await (await request.get(`/api/invoices/${first}?depth=0`, { headers })).json()).toMatchObject({ partner: `Hotel ${stamp}`, gross: 5599 })
    expect((await request.delete(`/api/invoices/${first}`, { headers })).status()).toBe(400)
    await page.goto(`/praca/faktury/${first}`)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(`T${stamp}/`)
    await expect(page.getByText('4 552,03 zł')).toBeVisible()
    await accessible(page, 'podgląd faktury')

    // Zakup po terminie trafia na listę, a wpisany drugi raz jest odrzucany.
    const cost = { kind: 'cost', number: `ZAK-${stamp}`, partner: `Pianki ${stamp}`, issueDate: `${month}-01T12:00:00.000Z`, dueDate: '2026-01-15T12:00:00.000Z', gross: 1230 }
    await create(request, headers, 'invoices', cost)
    expect((await request.post('/api/invoices', { headers, data: { ...cost, partner: `pianki ${stamp} ` } })).status()).toBe(400)
    await page.goto('/praca/faktury')
    const bill = page.getByRole('listitem').filter({ hasText: `Pianki ${stamp}` })
    await expect(bill.getByText('Po terminie')).toBeVisible()

    await page.goto(`/praca/biuro?miesiac=${month}`)
    await expect(page.getByRole('heading', { name: 'Zapłać faktury za zakupy' })).toBeVisible()
    await expect(page.getByText(/Po terminie: \d/)).toBeVisible()
    await accessible(page, 'zamknięcie miesiąca')
    const register = await (await page.request.get(`/praca/faktury/csv?miesiac=${month}`)).text()
    expect(register).toContain(`Zakup;ZAK-${stamp};Pianki ${stamp}`)

    await page.goto('/praca/faktury')
    await (await ready(bill.getByRole('button', { name: /^Zapłacona/ }))).click()
    await expect(bill).toHaveCount(0)

    // Zwrot po wystawieniu faktury przypomina o korekcie.
    expect((await request.patch(`/api/orders/${orders[0]}`, { headers, data: { status: 'cancelled' } })).ok()).toBe(true)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Do korekty' })).toBeVisible()
    for (const path of ['invoices', 'invoice-files', 'payouts']) expect((await browser.newContext().then((guest) => guest.request.get(`http://localhost:3000/api/${path}`))).status()).toBe(403)
    expect(errors).toEqual([])
    await context.close()
  })
})
