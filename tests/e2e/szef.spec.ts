import { expect, test, type BrowserContext, type Page } from '@playwright/test'

import { codeAt, stepOf } from '../../src/lib/security/totp'
import { adminHeaders, collectPageErrors, expectAccessible, placeOrder, ready, signInAdmin, testCustomer } from './helpers'

/** Konto szefa: logowanie z kodem z telefonu, plan pracy, ludzie, kampanie, inwestycje, kopia danych. */

const PASSWORD = 'dlugie-haslo-szefa-7'

const quiet = async (page: Page, label: string) => {
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  await expectAccessible(page, label)
}

test.describe('konto szefa', () => {
  test.describe.configure({ mode: 'serial' })

  let owner: BrowserContext
  let email = ''
  let secret = ''
  let recovery: string[] = []
  let device = ''
  let worker = { login: '', password: '', name: '' }
  let orderNumber = ''

  test.beforeAll(async ({ browser }, info) => {
    device = info.project.name
    owner = await browser.newContext({ ...info.project.use })
    email = `szef-${device}-${Date.now()}@example.com`
  })
  test.afterAll(async () => owner.close())

  const login = async (page: Page, user = email, password = PASSWORD) => {
    await page.goto('/praca/logowanie')
    await (await ready(page.getByLabel('Nazwa użytkownika albo e-mail'))).fill(user)
    await page.getByLabel('Hasło').fill(password)
    await page.getByRole('button', { name: 'Zaloguj się' }).click()
  }

  test('loguje się na pulpit, z którego widać każdą część sklepu', async ({ request }) => {
    const headers = await adminHeaders(request)
    expect((await request.post('/api/users', { headers, data: { email, password: 'krotkie', name: 'Szef' } })).status()).toBe(400)
    expect((await request.post('/api/users', { headers, data: { email, password: PASSWORD, name: `Szef ${device}` } })).status()).toBe(201)

    const page = await owner.newPage()
    const errors = collectPageErrors(page)
    await login(page, email, 'zle-haslo-szefa-1')
    await expect(page.getByRole('alert').filter({ hasText: 'Nieprawidłowy e-mail lub hasło.' })).toBeVisible()
    await login(page)
    await page.waitForURL('**/praca/pulpit')
    await expect(page.getByRole('heading', { level: 1, name: 'Pulpit' })).toBeVisible()
    await quiet(page, 'pulpit')
    const links = await page.getByRole('main').getByRole('link').evaluateAll((nodes) => [...new Set(nodes.map((node) => (node as HTMLAnchorElement).pathname))])
    expect(links.length).toBeGreaterThan(15)
    for (const path of links) expect((await page.request.get(path)).status(), path).toBe(200)
    expect(errors).toEqual([])
    await page.close()
  })

  test('włącza kod z telefonu i dostaje kody zapasowe', async () => {
    const page = await owner.newPage()
    await page.goto('/praca/bezpieczenstwo')
    await quiet(page, 'bezpieczeństwo')
    await (await ready(page.getByRole('button', { name: 'Włącz kod z telefonu' }))).click()
    await expect(page.getByRole('img', { name: 'Kod QR do aplikacji' })).toBeVisible()
    // Klucz jest podzielony na czwórki, żeby dało się go przepisać.
    secret = ((await page.getByText(/^([A-Z2-7]{4} ){7}[A-Z2-7]{4}$/).textContent()) ?? '').replace(/\s/g, '')
    expect(secret).toHaveLength(32)
    await quiet(page, 'kod QR')
    await page.getByLabel('Kod z aplikacji').fill('000000')
    await page.getByRole('button', { name: 'Sprawdź i włącz' }).click()
    await expect(page.getByText('Kod się nie zgadza.')).toBeVisible()
    await page.getByLabel('Kod z aplikacji').fill(codeAt(secret, stepOf()))
    await page.getByRole('button', { name: 'Sprawdź i włącz' }).click()
    await expect(page.getByText('Zapisz kody zapasowe', { exact: false })).toBeVisible()
    recovery = await page.getByRole('listitem').filter({ hasText: /^[a-z2-7]{4}-[a-z2-7]{4}$/ }).allTextContents()
    expect(recovery).toHaveLength(8)
    await page.close()
  })

  test('samo hasło już nie wystarcza, a sekretów nie ma w panelu', async ({ request }) => {
    const page = await owner.newPage()
    await page.goto('/praca/pulpit')
    // Panel sklepu dostaje dane zalogowanej osoby: nie może być wśród nich klucza ani skrótów kodów.
    for (const path of ['/admin', '/admin/account', '/api/users/me', '/api/users?depth=0']) {
      const text = await (await page.request.get(path)).text()
      expect(text, path).not.toContain(secret)
      // Sama nazwa pola w opisie formularza jest w porządku; wartości ma nie być w żadnej postaci, także zaszyfrowanej.
      expect(text, path).not.toMatch(/(totpSecret|recoveryCodes)\\*":/)
    }
    await (await ready(page.getByRole('button', { name: 'Wyloguj się' }))).click()
    await page.waitForURL('**/praca/logowanie')

    const plain = await request.post('/api/users/login', { data: { email, password: PASSWORD } })
    expect(plain.status()).toBe(403)
    expect(await plain.text()).not.toContain('"token"')

    await login(page)
    const code = page.getByLabel('Kod z aplikacji w telefonie')
    await expect(code).toBeVisible()
    await quiet(page, 'logowanie: kod')
    await code.fill('123456')
    await page.getByRole('button', { name: 'Zaloguj się' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'Kod się nie zgadza.' })).toBeVisible()
    await page.getByLabel('Kod z aplikacji w telefonie').fill(recovery[0]!)
    await page.getByRole('button', { name: 'Zaloguj się' }).click()
    await page.waitForURL('**/praca/pulpit')

    // Kod zapasowy działa raz.
    await (await ready(page.getByRole('button', { name: 'Wyloguj się' }))).click()
    await page.waitForURL('**/praca/logowanie')
    await login(page)
    await page.getByLabel('Kod z aplikacji w telefonie').fill(recovery[0]!)
    await page.getByRole('button', { name: 'Zaloguj się' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'Kod się nie zgadza.' })).toBeVisible()
    await page.getByLabel('Kod z aplikacji w telefonie').fill(recovery[1]!)
    await page.getByRole('button', { name: 'Zaloguj się' }).click()
    await page.waitForURL('**/praca/pulpit')
    await page.close()
  })

  test('zakłada konta pracowników i wpisuje nieobecność', async () => {
    const page = await owner.newPage()
    const errors = collectPageErrors(page)
    await page.goto('/praca/ludzie')
    const name = `Tomasz ${device} ${Date.now().toString().slice(-6)}`
    await (await ready(page.getByLabel('Imię: dział — jedna osoba w linii'))).fill(`${name}: tapicernia, szycie, stolarnia, wyklejarnia`)
    await page.getByRole('button', { name: 'Załóż konta' }).click()
    const box = page.getByRole('status').filter({ hasText: 'Haseł nie da się później odczytać' })
    await expect(box).toContainText(name)
    const text = (await box.innerText()).replace(/\s+/g, ' ')
    const found = /login:? (\S+?),? hasło:? (\S+)/i.exec(text)
    expect(found, text).not.toBeNull()
    worker = { name, login: found![1]!, password: found![2]! }

    await page.reload()
    await quiet(page, 'ludzie')
    await (await ready(page.getByLabel('Kto'))).selectOption({ label: name })
    await page.getByLabel('Od', { exact: true }).fill('2028-02-01')
    await page.getByLabel('Do (włącznie)').fill('2028-02-04')
    await page.getByRole('button', { name: 'Dodaj', exact: true }).click()
    const row = page.getByRole('listitem').filter({ hasText: name }).filter({ hasText: 'urlop' })
    await expect(row).toBeVisible()
    await row.getByRole('button', { name: /^Usuń nieobecność/ }).click()
    await expect(row).toHaveCount(0)
    expect(errors).toEqual([])
    await page.close()
  })

  test('potwierdzone zamówienie samo układa się w plan, a pracownik odhacza etap', async ({ request, browser }, info) => {
    const headers = await adminHeaders(request)
    const page = await owner.newPage()
    const customer = testCustomer(`plan-${device}`)
    await placeOrder(page, '/produkt/naroznik-auris-max', customer)
    const order = ((await (await request.get(`/api/orders?where[email][equals]=${encodeURIComponent(customer.email)}&depth=0`, { headers })).json()) as { docs: Array<{ id: number; orderNumber: string }> }).docs[0]!
    orderNumber = order.orderNumber
    expect((await request.patch(`/api/orders/${order.id}`, { headers, data: { status: 'confirmed' } })).ok()).toBe(true)

    const task = page.getByRole('listitem').filter({ hasText: orderNumber })
    // W weekend i święto pierwsze zadanie wypada w najbliższy dzień pracy.
    const openPlan = async () => {
      await page.goto('/praca/plan')
      await expect(async () => {
        if (!(await task.isVisible())) await page.goto((await page.getByRole('link', { name: 'Następny dzień' }).getAttribute('href')) ?? '')
        await expect(task).toBeVisible({ timeout: 1000 })
      }).toPass({ timeout: 25_000 })
    }
    await openPlan()
    await expect(task).toContainText('Zamówienie tkaniny i materiałów')
    await quiet(page, 'plan: dzień')
    await (await ready(task.getByRole('combobox'))).selectOption({ label: worker.name })
    await expect(page.getByText('Zadanie przydzielone.')).toBeVisible()
    for (const view of ['tydzien', 'zamowienia']) {
      await page.goto(`/praca/plan?widok=${view}`)
      // Gdy warsztat ma dużo zamówień, pierwszy etap może wypaść dopiero w kolejnym tygodniu.
      await expect(async () => {
        const next = page.getByRole('link', { name: 'Następny tydzień' })
        if (view === 'tydzien' && !(await page.getByRole('main').innerText()).includes(orderNumber)) await page.goto((await next.getAttribute('href')) ?? '')
        await expect(page.getByRole('main')).toContainText(orderNumber, { timeout: 1000 })
      }).toPass({ timeout: 20_000 })
      await quiet(page, `plan: ${view}`)
    }

    const context = await browser.newContext({ ...info.project.use })
    const work = await context.newPage()
    await login(work, worker.login, worker.password)
    await expect(work.getByRole('heading', { name: /^(Plan na dziś|Najbliższy plan)/ })).toBeVisible()
    const mine = work.getByRole('listitem').filter({ hasText: orderNumber })
    await expect(mine).toContainText('Zamówienie tkaniny i materiałów')
    // Pracownik widzi, co ma zrobić, ale nie dla kogo i nie za ile.
    const html = await work.content()
    for (const word of [customer.email, customer.street, customer.lastName]) expect(html).not.toContain(word)
    await quiet(work, 'plan pracownika')
    await (await ready(mine.getByRole('button', { name: /^Zrobione/ }))).click()
    await expect(work.getByText('Zapisane. Plan przeliczył się sam.')).toBeVisible()
    await expect(mine.getByRole('button', { name: /^Cofnij/ })).toBeVisible()
    await context.close()

    await openPlan()
    await expect(task.getByRole('button', { name: /^Cofnij/ })).toBeVisible()
    await page.goto('/praca/plan?widok=zamowienia')
    await expect(page.getByRole('main')).toContainText('Rozkrój')
    expect((await request.patch(`/api/orders/${order.id}`, { headers, data: { status: 'cancelled' } })).ok()).toBe(true)
    await page.goto('/praca/plan?widok=zamowienia')
    await expect(page.getByRole('main')).not.toContainText(orderNumber)
    await page.close()
  })

  test('odwołuje kampanię jednym przyciskiem i decyduje o inwestycji', async () => {
    const page = await owner.newPage()
    const errors = collectPageErrors(page)
    await page.goto('/praca/kampanie')
    await expect(page.getByRole('heading', { name: 'Kampanie i poradnik' })).toBeVisible()
    await quiet(page, 'kampanie')
    // Odległe kampanie, osobna na każde urządzenie: testy idą równolegle, a ceny się nie zmieniają.
    const place = device === 'telefon' ? 3 : 5
    const row = page.getByRole('region', { name: 'Następne' }).getByRole('listitem').nth(place)
    await (await ready(row.getByRole('button', { name: /^Odwołaj kampanię/ }))).click()
    await expect(row).toContainText('odwołana')
    await row.getByRole('button', { name: /^Włącz kampanię/ }).click()
    await expect(row).not.toContainText('odwołana')

    await page.goto('/praca/inwestycje')
    await quiet(page, 'inwestycje')
    const accept = page.getByRole('button', { name: /^Akceptuję/ }).nth(device === 'telefon' ? 0 : 1)
    const title = ((await accept.getAttribute('aria-label')) ?? '').replace('Akceptuję: ', '')
    await (await ready(accept)).click()
    const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 3, name: title }) })
    await expect(card.getByRole('button', { name: `Opłacone i działa: ${title}` })).toBeVisible()
    await expect(page.getByText(/^Zaakceptowano:/)).toBeVisible()
    await card.getByRole('button', { name: `Zmień decyzję: ${title}` }).click()
    await expect(card.getByRole('button', { name: `Akceptuję: ${title}` })).toBeVisible()
    expect(errors).toEqual([])
    await page.close()
  })

  test('pobiera kopię bez haseł, a dziennik pamięta zmiany', async ({ request }) => {
    const page = await owner.newPage()
    const response = await page.request.get('/praca/bezpieczenstwo/kopia')
    expect(response.status()).toBe(200)
    const text = await response.text()
    const copy = JSON.parse(text) as { dane: Record<string, unknown[]>; ustawienia: Record<string, unknown> }
    expect(copy.dane.orders!.length).toBeGreaterThan(0)
    expect(copy.dane.products!.length).toBeGreaterThan(50)
    expect(copy.ustawienia.settings).toBeTruthy()
    for (const word of ['"hash"', '"salt"', '"totpSecret"', '"recoveryCodes"', '"sessions"', '"reportKey"', '"calendarKey"', secret]) expect(text).not.toContain(word)
    expect((await request.get('/praca/bezpieczenstwo/kopia')).status()).toBe(401)

    await page.goto('/praca/bezpieczenstwo')
    const main = page.getByRole('main')
    await expect(main).toContainText('Pobrano kopię danych')
    await expect(main).toContainText('Logowanie szefa')
    // Wpisu w dzienniku nie da się zmienić ani usunąć, nawet z konta szefa.
    const headers = await adminHeaders(request)
    const entry = ((await (await request.get('/api/audit-log?limit=1', { headers })).json()) as { docs: Array<{ id: number }> }).docs[0]!
    expect((await request.delete(`/api/audit-log/${entry.id}`, { headers })).status()).toBe(403)
    expect((await request.patch(`/api/audit-log/${entry.id}`, { headers, data: { what: 'x' } })).status()).toBe(403)

    // Zmiana hasła wymaga obecnego; potem sprzątamy konto testowe.
    await (await ready(page.getByLabel('Obecne hasło'))).fill('nie-to-haslo-wcale')
    await page.getByLabel(/^Nowe hasło/).fill(`${PASSWORD}-nowe`)
    await page.getByLabel('Powtórz nowe hasło').fill(`${PASSWORD}-nowe`)
    await page.getByRole('button', { name: 'Zmień hasło' }).click()
    await expect(page.getByText('Obecne hasło się nie zgadza.')).toBeVisible()
    await page.getByLabel('Obecne hasło').fill(PASSWORD)
    await page.getByRole('button', { name: 'Zmień hasło' }).click()
    await expect(page.getByText('Hasło zmienione.', { exact: false })).toBeVisible()
    await page.close()
    const me = ((await (await request.get(`/api/users?where[email][equals]=${encodeURIComponent(email)}`, { headers })).json()) as { docs: Array<{ id: number }> }).docs[0]!
    expect((await request.delete(`/api/users/${me.id}`, { headers })).ok()).toBe(true)
  })
})

test('wymiary: mebel „Wkrótce” po wpisaniu wymiarów trafia do sprzedaży, a „ok.” znika', async ({ browser, page, request }, info) => {
  const { slug, title } = info.project.name === 'telefon' ? { slug: 'fotel-contessa', title: 'Fotel uszak Contessa' } : { slug: 'krzeslo-conca', title: 'Krzesło tapicerowane Conca' }
  // Powtórzony test zaczyna od mebla bez wymiarów.
  const headers = await adminHeaders(request)
  const { docs } = (await (await request.get(`/api/products?where[slug][equals]=${slug}&depth=0`, { headers })).json()) as { docs: Array<{ id: number }> }
  expect((await request.patch(`/api/products/${docs[0]?.id}`, { headers, data: { dimensions: { width: null, depth: null, height: null } } })).status()).toBe(200)

  await page.goto(`/produkt/${slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
  await expect(page.getByText('Wkrótce w sprzedaży').first()).toBeVisible()
  await expect(page.getByRole('button', { name: /koszyka/ })).toHaveCount(0)

  const owner = await browser.newContext({ ...info.project.use })
  await signInAdmin(owner.request)
  const panel = await owner.newPage()
  await panel.goto('/praca/wymiary')
  const form = panel.getByRole('form', { name: title })
  const width = await ready(form.getByLabel('Szerokość'))
  // Propozycja czeka już w polach, a szef może ją poprawić.
  await expect(width).toHaveValue(/^\d+$/)
  await expect(form.getByText(/^Propozycja/)).toBeVisible()
  await quiet(panel, 'wymiary')
  await width.fill('78')
  await form.getByLabel('Głębokość').fill('82')
  await form.getByLabel('Wysokość').fill('')
  await expect(form.getByRole('button')).toBeDisabled()
  await form.getByLabel('Wysokość').fill('101')
  await form.getByRole('button', { name: `Zapisz wymiary: ${title}` }).click()
  await expect(panel.getByText('Ten mebel można już kupić.')).toBeVisible()
  await expect(form).toHaveCount(0)
  await owner.close()

  await page.reload()
  await expect(page.getByText('78 × 82 × 101 cm').first()).toBeVisible()
  await expect(page.getByText('ok. 78')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /koszyka/ }).first()).toBeVisible()
})

test('mebel z wymiarami „ok.”: klient wie o tym na stronie i w koszyku, a szef ma go na liście do zmierzenia', async ({ page }) => {
  await page.goto('/produkt/sofa-bianca')
  await expect(page.getByText(/^ok\. \d+ × \d+ × \d+ cm$/).first()).toBeVisible()
  await expect(page.getByText('Dokładne potwierdzimy z Tobą przed realizacją', { exact: false }).first()).toBeVisible()
  await (await ready(page.getByRole('button', { name: /koszyka/ }).first())).click()
  await expect(page.getByRole('dialog').getByText('do potwierdzenia przed realizacją', { exact: false })).toBeVisible()

  await signInAdmin(page.context().request)
  await page.goto('/praca/wymiary')
  await expect(page.getByRole('region', { name: 'Do zmierzenia' }).getByRole('form', { name: 'Sofa rozkładana Bianca' })).toBeVisible()
})

test('uruchomienie: jedna strona ze wszystkim, błędy po ludzku, start zablokowany do końca', async ({ page }) => {
  await signInAdmin(page.context().request)
  await page.goto('/praca/uruchomienie')
  await quiet(page, 'uruchomienie')
  const company = page.getByRole('form', { name: 'Dane firmy' })
  const nip = await ready(company.getByLabel('NIP'))
  await nip.fill('5252344079')
  await company.getByRole('button', { name: 'Pobierz dane' }).click()
  await expect(page.getByText('W tym NIP-ie jest literówka', { exact: false })).toBeVisible()
  await company.getByLabel('Rachunek do wpłat').fill('61 1090 1014 0000 0712 1981 2875')
  await nip.fill('525 234 40 78')
  await company.getByRole('button', { name: 'Zapisz dane firmy' }).click()
  await expect(page.getByText('W numerze rachunku jest literówka', { exact: false })).toBeVisible()

  const mailbox = page.getByRole('form', { name: 'Poczta sklepu' })
  await mailbox.getByLabel('Adres skrzynki').fill('sklep@o2.pl')
  await mailbox.getByLabel('Hasło do skrzynki').fill('nieprawdziwe')
  // Serwer popularnej skrzynki wpisuje się sam.
  await expect(mailbox.getByLabel('Serwer poczty wychodzącej (SMTP)')).toHaveValue('poczta.o2.pl')
  await mailbox.getByLabel('Serwer poczty wychodzącej (SMTP)').fill('poczta.example.invalid')
  await mailbox.getByRole('button', { name: 'Sprawdź i zapisz' }).click()
  await expect(page.getByText('Nie ma takiego serwera poczty', { exact: false })).toBeVisible({ timeout: 20_000 })

  await expect(page.getByRole('button', { name: 'Akceptuję: Regulamin sklepu' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Uruchom sklep' })).toBeDisabled()
  // Skrzynki nie da się odczytać przez API, nawet bez podania hasła.
  expect((await page.context().request.get('/api/globals/mailbox')).status()).toBe(200)
  expect(await (await page.context().request.get('/api/globals/mailbox')).json()).not.toHaveProperty('secret')
})
