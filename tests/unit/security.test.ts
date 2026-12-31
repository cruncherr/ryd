import { describe, expect, it } from 'vitest'

import { changedFields } from '@/hooks/audit'
import { acceptedCosts, linesOf } from '@/lib/office/investments'
import { withoutSecrets } from '@/lib/security/export'
import { codeAt, fromBase32, matchCode, newRecoveryCodes, newSecret, stepOf, toBase32 } from '@/lib/security/totp'

describe('kod z telefonu', () => {
  // Wzorcowe wartości z RFC 6238 (SHA-1), ostatnie 6 cyfr.
  const secret = toBase32(Buffer.from('12345678901234567890'))

  it('liczy te same kody co aplikacje w telefonach', () => {
    expect(codeAt(secret, Math.floor(59 / 30))).toBe('287082')
    expect(codeAt(secret, Math.floor(1111111109 / 30))).toBe('081804')
    expect(codeAt(secret, Math.floor(20000000000 / 30))).toBe('353130')
  })

  it('przyjmuje kod tylko raz i tylko przez chwilę', () => {
    const now = new Date('2027-01-05T10:00:00Z')
    const code = codeAt(secret, stepOf(now))
    const step = matchCode(secret, code, 0, now)
    expect(step).toBe(stepOf(now))
    expect(matchCode(secret, code, step!, now)).toBeNull()
    expect(matchCode(secret, code, 0, new Date(now.getTime() + 90_000))).toBeNull()
    expect(matchCode(secret, `${code.slice(0, 3)} ${code.slice(3)}`, 0, now)).toBe(step)
    expect(matchCode(secret, 'abcdef', 0, now)).toBeNull()
  })

  it('klucze i kody zapasowe są losowe', () => {
    const key = newSecret()
    expect(fromBase32(key)).toHaveLength(20)
    expect(newSecret()).not.toBe(key)
    const codes = newRecoveryCodes()
    expect(new Set(codes).size).toBe(8)
    expect(codes.every((code) => /^[a-z2-7]{4}-[a-z2-7]{4}$/.test(code))).toBe(true)
  })
})

describe('dziennik i kopia danych', () => {
  it('dziennik zna nazwy zmienionych pól, bez pól technicznych', () => {
    expect(changedFields({ price: 1, title: 'A', updatedAt: 'x', hash: 'a' }, { price: 2, title: 'A', updatedAt: 'y', hash: 'b' })).toEqual(['price'])
    expect(changedFields(undefined, { price: 2 })).toEqual([])
  })

  it('w kopii nie ma haseł, sesji ani kluczy', () => {
    const doc = { id: 1, email: 'a@b.pl', hash: 'x', salt: 'x', sessions: [], totpSecret: 'x', recoveryCodes: [], calendarKey: 'x', reportKey: 'x' }
    expect(withoutSecrets(doc)).toEqual({ id: 1, email: 'a@b.pl' })
  })
})

describe('inwestycje', () => {
  it('sumuje tylko to, na co szef się zgodził', () => {
    const costs = acceptedCosts([
      { status: 'accepted', oneOff: 491, monthly: null },
      { status: 'done', oneOff: null, monthly: 85 },
      { status: 'open', oneOff: 1400, monthly: 600 },
      { status: 'rejected', oneOff: 1, monthly: 1 },
    ])
    expect(costs).toEqual({ oneOff: 491, monthly: 85, count: 2 })
    expect(linesOf(' a \n\nb')).toEqual(['a', 'b'])
  })
})
