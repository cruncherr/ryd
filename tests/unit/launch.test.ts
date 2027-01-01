import { describe, expect, it, vi } from 'vitest'

import { mailboxProblem } from '@/lib/email/mailbox'
import { lookupCompany, parseCompany, readable } from '@/lib/office/companyLookup'
import { domainState } from '@/lib/office/domain'

import { FALLBACK_HOST, STORE_HOST } from '../../deploy/adresy.mjs'

const answer = (subject: unknown) => ({ result: { subject, requestId: 'x' } })

describe('dane firmy z wykazu podatników VAT', () => {
  it('działalność jednoosobowa: czytelna nazwa, adres w częściach i rejestr CEIDG', () => {
    expect(
      parseCompany(
        answer({ name: 'JAN KOWALSKI', nip: '5252344078', statusVat: 'Czynny', regon: '123456785', krs: null, residenceAddress: null, workingAddress: 'UL. DŁUGA 5A/2, 00-950 WARSZAWA', accountNumbers: ['61109010140000071219812874'] }),
      ),
    ).toEqual({ legalName: 'Jan Kowalski', street: 'ul. Długa 5A/2', postalCode: '00-950', city: 'Warszawa', regon: '123456785', registry: 'CEIDG', vat: '23', accounts: ['61109010140000071219812874'] })
  })

  it('spółka: nazwa bez zmian i numer KRS, a brak firmy w wykazie to null', () => {
    const company = parseCompany(answer({ name: 'MEBLE SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ', krs: '0000123456', statusVat: 'Zwolniony', workingAddress: 'NOWA WIEŚ 12, 30-001 KRAKÓW' }))
    expect(company).toMatchObject({ legalName: 'MEBLE SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ', street: 'Nowa Wieś 12', city: 'Kraków', registry: 'KRS 0000123456', vat: 'zw', accounts: [] })
    expect(parseCompany(answer(null))).toBeNull()
    expect(parseCompany('błąd serwera')).toBeNull()
  })

  it('do ministerstwa trafia tylko NIP i data', async () => {
    const fetchImpl = vi.fn(async () => Response.json(answer(null)))
    expect(await lookupCompany('5252344078', '2027-01-01', fetchImpl as never)).toBeNull()
    expect(fetchImpl.mock.calls[0]).toEqual(['https://wl-api.mf.gov.pl/api/search/nip/5252344078?date=2027-01-01', expect.objectContaining({ headers: { Accept: 'application/json' } })])
    await expect(lookupCompany('5252344078', '2027-01-01', (async () => new Response('', { status: 500 })) as never)).rejects.toThrow('500')
  })

  it('zamienia wielkie litery na zwykłe', () => {
    expect(readable('OS. XX-LECIA 3')).toBe('os. Xx-Lecia 3')
    expect(readable('BIELSKO-BIAŁA')).toBe('Bielsko-Biała')
  })
})

describe('domena i poczta', () => {
  it('mówi szefowi, na jakim etapie jest domena', async () => {
    vi.stubEnv('NEXT_PUBLIC_SERVER_URL', `https://${FALLBACK_HOST}`)
    const vercel = vi.fn(async () => new Response('', { headers: { 'x-vercel-id': 'fra1' } }))
    const parking = (async () => new Response('')) as never
    const broken = (async () => Promise.reject(new Error('DNS'))) as never
    expect(await domainState(vercel as never)).toEqual({ state: 'redeploy', current: FALLBACK_HOST, custom: STORE_HOST })
    expect(vercel.mock.calls[0]).toEqual([`https://${STORE_HOST}/`, expect.anything()])
    expect((await domainState(parking)).state).toBe('waiting')
    expect((await domainState(broken)).state).toBe('waiting')
    vi.stubEnv('NEXT_PUBLIC_SERVER_URL', `https://${STORE_HOST}`)
    expect(await domainState(broken)).toEqual({ state: 'ready', current: STORE_HOST, custom: STORE_HOST })
    vi.unstubAllEnvs()
  })

  it('tłumaczy błędy skrzynki na zwykłe słowa', () => {
    expect(mailboxProblem({ code: 'EAUTH' })).toContain('hasło')
    expect(mailboxProblem({ code: 'EDNS' })).toContain('Nie ma takiego serwera')
    expect(mailboxProblem({ code: 'ETIMEDOUT' })).toContain('port')
    expect(mailboxProblem(new Error('inne'))).toContain('Nie udało się')
  })
})
