'use server'

import { z } from 'zod'

import { mailboxProblem, savedMailbox, sendThrough, type MailboxConfig } from '@/lib/email/mailbox'
import { blockingProblems, getLaunchChecklist } from '@/lib/launch'
import { getPayloadClient } from '@/lib/payload'
import type { ActionResult } from '@/lib/production/actions'
import { today } from '@/lib/production/days'
import { getOwner } from '@/lib/production/session'
import { rateLimit } from '@/lib/rateLimit'
import { isValidEmail, normalizeEmail, normalizeNip, normalizePhone, normalizePostalCode } from '@/lib/validation'

import { formatAccount, isAccount } from './account'
import { lookupCompany, type CompanyData } from './companyLookup'
import { decide, Refusal } from './decide'

const EXPIRED = 'Sesja wygasła. Zaloguj się ponownie.'

export type LookupResult = { ok: true; data: CompanyData } | { ok: false; message: string }

/** Nazwa, adres, REGON i rachunki firmy po samym NIP-ie. Do ministerstwa trafia tylko ten numer. */
export async function findCompany(nip: unknown): Promise<LookupResult> {
  const owner = await getOwner()
  if (!owner) return { ok: false, message: EXPIRED }
  const digits = normalizeNip(nip)
  if (!digits) return { ok: false, message: 'W tym NIP-ie jest literówka. Sprawdź wszystkie 10 cyfr.' }
  if (!rateLimit(`nip:${owner.id}`, 20, 60 * 60 * 1000)) return { ok: false, message: 'Za dużo sprawdzeń. Wpisz dane ręcznie albo spróbuj za godzinę.' }
  try {
    const data = await lookupCompany(digits, today())
    return data ? { ok: true, data } : { ok: false, message: 'Nie ma tej firmy w wykazie podatników VAT. Wpisz dane ręcznie.' }
  } catch (error) {
    ;(await getPayloadClient()).logger.warn({ err: error }, 'Wykaz podatników VAT nie odpowiada')
    return { ok: false, message: 'Wykaz ministerstwa teraz nie odpowiada. Wpisz dane ręcznie albo spróbuj później.' }
  }
}

const short = (max: number) => z.string().trim().max(max)
const companySchema = z.object({
  nip: short(20),
  legalName: short(200),
  street: short(120),
  postalCode: short(10),
  city: short(80),
  regon: short(20),
  registry: short(160),
  vat: z.enum(['', '23', 'zw']),
  email: short(254),
  phone: short(30),
  bankAccount: short(40),
  notificationEmail: short(254),
})
export type CompanyForm = z.infer<typeof companySchema>

/** Dane firmy można zapisywać po kawałku, ale każde wpisane pole musi być poprawne. */
export async function saveCompany(input: unknown): Promise<ActionResult> {
  const parsed = companySchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Któreś pole jest za długie. Skróć je i zapisz ponownie.' }
  const form = parsed.data
  return decide(async (payload) => {
    const check = (value: string, clean: string, problem: string): string => {
      if (value && !clean) throw new Refusal(problem)
      return clean
    }
    const mail = (value: string, problem: string) => check(value, isValidEmail(normalizeEmail(value)) ? normalizeEmail(value) : '', problem)
    const nip = check(form.nip, normalizeNip(form.nip), 'W NIP-ie jest literówka. Sprawdź wszystkie 10 cyfr.')
    const postalCode = check(form.postalCode, normalizePostalCode(form.postalCode), 'Kod pocztowy ma 5 cyfr, np. 00-950.')
    const phone = check(form.phone, normalizePhone(form.phone), 'Telefon ma 9 cyfr, np. 600 100 200.')
    const email = mail(form.email, 'Popraw adres e-mail dla klientów.')
    const notificationEmail = mail(form.notificationEmail, 'Popraw adres e-mail do powiadomień.') || email
    const bankAccount = check(form.bankAccount, isAccount(form.bankAccount) ? formatAccount(form.bankAccount) : '', 'W numerze rachunku jest literówka. Ma 26 cyfr i sumę kontrolną, więc skopiuj go z banku.')

    const current = await payload.findGlobal({ slug: 'settings', depth: 0 })
    const settings = {
      company: { ...current.company, nip, postalCode, legalName: form.legalName, street: form.street, city: form.city, regon: form.regon.replace(/\D/g, ''), registry: form.registry },
      contact: { ...current.contact, email: email || null, phone },
      orders: { ...current.orders, notificationEmail: notificationEmail || null },
      payments: { ...current.payments, bankAccount },
      invoicing: { ...current.invoicing, vat: form.vat || null },
    }
    if (current.storeStatus === 'live') {
      const missing = blockingProblems(await getLaunchChecklist(payload, { ...current, ...settings }))
      if (missing.length > 0) throw new Refusal(`Sklep jest uruchomiony, więc te dane nie mogą być puste: ${missing.map((item) => item.label).join(', ')}.`)
    }
    await payload.updateGlobal({ slug: 'settings', data: settings, depth: 0 })
    return { message: 'Zapisane. Dane są już w regulaminie, stopce i e-mailach.', log: 'Dane firmy: zmiana' }
  })
}

const mailboxSchema = z.object({
  address: short(254),
  password: z.string().min(1).max(200),
  host: short(120).toLowerCase().regex(/^(?=.*[a-z])[a-z0-9-]+(\.[a-z0-9-]+)+$/),
  port: z.union([z.literal(465), z.literal(587)]),
})

/** Skrzynkę zapisujemy dopiero po udanej próbie: niedziałająca oznaczałaby zamówienia bez potwierdzeń. */
export async function saveMailbox(input: unknown): Promise<ActionResult> {
  const parsed = mailboxSchema.safeParse(input)
  if (!parsed.success || !isValidEmail(normalizeEmail(parsed.data.address))) return { ok: false, message: 'Podaj adres skrzynki, hasło i serwer poczty, np. poczta.twojadomena.pl.' }
  return decide(async (payload) => {
    const address = normalizeEmail(parsed.data.address)
    const { password, host, port } = parsed.data
    const box: MailboxConfig = { address, user: address, password, host, port }
    const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
    const to = settings.orders?.notificationEmail || settings.contact?.email || address
    const storeName = settings.storeName || 'VELURO'
    try {
      await sendThrough(payload, box, {
        from: { name: storeName, address },
        to,
        subject: `Poczta sklepu ${storeName} działa`,
        text: `To próbna wiadomość ze sklepu ${storeName}. Od teraz klienci dostaną z tego adresu potwierdzenia zamówień, a Ty powiadomienia o nowych.`,
      })
    } catch (error) {
      payload.logger.warn({ err: error }, 'Próba skrzynki pocztowej nie powiodła się')
      throw new Refusal(mailboxProblem(error))
    }
    await payload.updateGlobal({ slug: 'mailbox', data: { address, user: address, host, port, secret: payload.encrypt(password) }, depth: 0 })
    if (!(await savedMailbox(payload))) throw new Refusal('Próba się udała, ale nie udało się zapisać hasła. Spróbuj ponownie.')
    return { message: `Poczta działa. Próbna wiadomość jest na ${to}.`, log: 'Poczta sklepu: nowa skrzynka' }
  })
}

const idSchema = z.number().int().positive()

export async function acceptPage(id: unknown): Promise<ActionResult> {
  const parsed = idSchema.safeParse(id)
  if (!parsed.success) return { ok: false, message: 'Odśwież stronę i spróbuj ponownie.' }
  return decide(async (payload) => {
    const page = await payload.update({ collection: 'pages', id: parsed.data, data: { needsReview: false }, depth: 0 })
    return { message: 'Zaakceptowane.', log: `Dokument „${page.title}”: akceptacja` }
  })
}

/** „Robimy ten mebel”: zostaje w sklepie po uruchomieniu. */
export async function keepExample(id: unknown): Promise<ActionResult> {
  const parsed = idSchema.safeParse(id)
  if (!parsed.success) return { ok: false, message: 'Odśwież stronę i spróbuj ponownie.' }
  return decide(async (payload) => {
    const product = await payload.update({ collection: 'products', id: parsed.data, data: { sampleData: false }, depth: 0 })
    return { message: `${product.title}: zostaje w ofercie.`, log: `Mebel „${product.title}”: zostaje w ofercie` }
  })
}

export async function openShop(): Promise<ActionResult> {
  return decide(async (payload) => {
    const problems = blockingProblems(await getLaunchChecklist(payload)).filter((item) => item.id !== 'products')
    if (problems.length > 0) throw new Refusal(`Najpierw uzupełnij: ${problems.map((item) => item.label).join(', ')}.`)
    const [own, examples] = await Promise.all([
      payload.count({ collection: 'products', where: { and: [{ _status: { equals: 'published' } }, { sampleData: { not_equals: true } }] } }),
      payload.find({ collection: 'products', depth: 0, pagination: false, where: { and: [{ _status: { equals: 'published' } }, { sampleData: { equals: true } }] }, select: { title: true } }),
    ])
    if (own.totalDocs === 0) throw new Refusal('W sklepie nie ma jeszcze żadnego Twojego mebla.')
    // Ukryte meble zostają w panelu jako szkice i można je przywrócić jednym kliknięciem.
    for (const { id } of examples.docs) await payload.update({ collection: 'products', id, data: { _status: 'draft' }, depth: 0, context: { skipRevalidate: true } })
    await payload.updateGlobal({ slug: 'settings', data: { storeStatus: 'live' }, depth: 0 })
    return { message: 'Sklep jest uruchomiony i przyjmuje zamówienia.', log: `Sklep uruchomiony, ukryte meble przykładowe: ${examples.docs.length}` }
  })
}

export async function pauseShop(): Promise<ActionResult> {
  return decide(async (payload) => {
    await payload.updateGlobal({ slug: 'settings', data: { storeStatus: 'preparing' }, depth: 0 })
    return { message: 'Sprzedaż wstrzymana. Nowe zamówienia będą testowe.', log: 'Sklep wrócił do trybu testowego' }
  })
}
