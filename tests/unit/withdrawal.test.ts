import { readFile } from 'node:fs/promises'

import { describe, expect, it } from 'vitest'

import { orderConfirmationEmail, reviewRejectedEmail, withdrawalNotificationEmail, withdrawalReceiptEmail } from '@/lib/email/templates'
import { PLACEHOLDER_MARK } from '@/lib/launch'
import { REVIEW_RULES_HEADING } from '@/lib/constants'
import { validateWithdrawal } from '@/lib/validation'
import { describeItems, itemLabel } from '@/lib/withdrawal/items'
import type { Setting } from '@/payload-types'

import { resolveStoreUrl } from '../../deploy/adres-sklepu.mjs'
import { FALLBACK_HOST, STORE_HOST } from '../../deploy/adresy.mjs'
import { makeOrder } from './fixtures'

const context = { settings: { storeName: 'VELURO' } as Setting, siteUrl: 'https://sklep.pl' }
const form = { name: 'Anna Testowa', orderNumber: 'VEL-1001', email: 'anna@example.com', items: 'Całe zamówienie', note: '' }

describe('odstąpienie od umowy', () => {
  it('nie wymaga powodu — wystarczą dane do rozpoznania umowy i adres do potwierdzenia', () => {
    expect(validateWithdrawal(form).errors).toEqual({})
    expect(Object.keys(validateWithdrawal({}).errors).sort()).toEqual(['email', 'items', 'name', 'orderNumber'])
  })

  it('nie pozwala rozsyłać cudzych odnośników przez e-mail z potwierdzeniem', () => {
    expect(validateWithdrawal({ ...form, note: 'Wygraj na https://zla.example' }).errors.note).toBeDefined()
    expect(validateWithdrawal({ ...form, name: 'Kliknij okazja.xyz' }).errors.name).toBeDefined()
    expect(validateWithdrawal({ ...form, note: 'Proszę o odbiór po 16.00, 2. piętro.' }).errors).toEqual({})
  })

  it('opisuje wybrane pozycje, a przy wszystkich dopisuje „Całe zamówienie”', () => {
    const items = [
      { title: 'Sofa Lund', variantName: '3-osobowa', quantity: 1 },
      { title: 'Sofa Visby', variantName: null, quantity: 2 },
    ]
    expect(itemLabel(items[1]!)).toBe('Sofa Visby (2 szt.)')
    expect(describeItems(items, [1])).toBe('• Sofa Visby (2 szt.)')
    expect(describeItems(items, [0, 1])).toMatch(/^Całe zamówienie:\n• Sofa Lund — 3-osobowa \(1 szt\.\)/)
    expect(describeItems(items, [9])).toBe('')
  })

  it('potwierdzenie zawiera treść oświadczenia oraz datę i godzinę', () => {
    const data = { id: 3, ...form, submittedAt: '2026-12-28T12:34:00.000Z', note: '<b>po 16</b>' }
    const receipt = withdrawalReceiptEmail(data, context)
    for (const part of ['VEL-1001', 'Anna Testowa', 'Całe zamówienie', '13:34']) {
      expect(receipt.html).toContain(part)
      expect(receipt.text).toContain(part)
    }
    expect(receipt.html).not.toContain('<b>po 16</b>')
    expect(withdrawalNotificationEmail(data, false, context).text).toContain('nie pasują do żadnego zamówienia')
  })
})

describe('odrzucona opinia', () => {
  it('e-mail podaje powód i drogę odwołania', () => {
    const email = reviewRejectedEmail({ body: 'treść', rejectionReason: 'Opinia zawiera numer telefonu (§9 ust. 4).' }, 'Sofa Lund', makeOrder(), context)
    expect(email.text).toContain('numer telefonu (§9 ust. 4)')
    expect(email.text).toContain('w ciągu 14 dni')
  })
})

describe('dokumenty', () => {
  it('nie mają niewypełnionych miejsc, a zasady opinii są pod nagłówkiem, do którego prowadzi sklep', async () => {
    for (const file of ['regulamin', 'polityka-prywatnosci', 'zwroty-i-reklamacje', 'dostawa-i-platnosci', 'o-nas']) {
      expect(await readFile(`seed/content/${file}.md`, 'utf8'), file).not.toContain(PLACEHOLDER_MARK)
    }
    expect(await readFile('seed/content/regulamin.md', 'utf8')).toContain(`## ${REVIEW_RULES_HEADING}\n`)
  })
})

describe('adres sklepu w odnośnikach', () => {
  const answer = (headers: Record<string, string>) => async () => new Response('', { headers })
  // Projekt ma w Vercel kilka domen, a zmienna podaje najkrótszą, czyli nie tę sklepu.
  const env = { VERCEL_PROJECT_PRODUCTION_URL: 'irbdesign.pl' }

  it('używa własnej domeny, gdy naprawdę prowadzi do sklepu, a adresu zapasowego, gdy nie', async () => {
    expect(await resolveStoreUrl(env, answer({ 'x-vercel-id': 'fra1::1' }))).toBe(`https://${STORE_HOST}`)
    expect(await resolveStoreUrl(env, answer({ server: 'LiteSpeed' }))).toBe(`https://${FALLBACK_HOST}`)
    expect(
      await resolveStoreUrl(env, async () => {
        throw new Error('ENOTFOUND')
      }),
    ).toBe(`https://${FALLBACK_HOST}`)
  })

  it('idzie za przekierowaniem Vercela (np. na adres z „www”), a poza Vercelem niczego nie zmienia', async () => {
    expect(await resolveStoreUrl(env, answer({ server: 'Vercel', location: `https://www.${STORE_HOST}/` }))).toBe(`https://www.${STORE_HOST}`)
    expect(await resolveStoreUrl({}, answer({ server: 'Vercel' }))).toBeNull()
  })

  it('nie zmienia adresu podanego ręcznie', async () => {
    expect(await resolveStoreUrl({ ...env, NEXT_PUBLIC_SERVER_URL: 'https://sklep.pl' }, answer({}))).toBeNull()
  })
})

describe('mebel szyty na zamówienie', () => {
  const custom = makeOrder({ items: makeOrder().items.map((item) => ({ ...item, customMade: true })) })

  it('e-mail z potwierdzeniem mówi, że nie ma zwrotu, i nie proponuje odstąpienia', () => {
    const email = orderConfirmationEmail(custom, context)
    expect(email.text).toContain('szyte na zamówienie, bez zwrotu')
    expect(email.text).not.toContain('/odstapienie')
    const standard = orderConfirmationEmail(makeOrder(), context)
    expect(standard.text).toContain('/odstapienie')
    expect(standard.text).not.toContain('bez zwrotu')
  })

  it('potwierdzenie oświadczenia uprzedza, że prawo nie obejmuje takich mebli', () => {
    const data = { id: 3, ...form, submittedAt: '2026-12-28T12:34:00.000Z', hasCustomMade: true }
    expect(withdrawalReceiptEmail(data, context).text).toContain('nie obejmuje mebli szytych na zamówienie')
    expect(withdrawalNotificationEmail(data, true, context).text).toContain('Uwaga')
  })
})
