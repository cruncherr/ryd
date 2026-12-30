import { describe, expect, it } from 'vitest'

import { itemSide, taskWork, type WorkCard } from '@/lib/production/board'
import { dueDay, groupOrders, monthGrid, ordersIcs, weekStart, type CalendarOrder } from '@/lib/production/calendar'
import { addDays, isDay, isEditableDay, today } from '@/lib/production/days'
import { sameKey } from '@/lib/production/keys'
import { defaultParts, derivedSize, partSize, sizeText } from '@/lib/production/parts'
import { dayTotal, entryAmount, hoursText, rateFor, workMinutes } from '@/lib/production/pay'
import { csvCell, monthCsv, monthRows } from '@/lib/production/reports'
import { salesSince, visitSummary } from '@/lib/report'
import { countedPath, DIRECT, isBot, OTHER, sourceName } from '@/lib/visits'
import type { WorkDay } from '@/payload-types'

describe('dni pracy', () => {
  it('liczy dzień według czasu w Polsce, a nie serwera', () => {
    expect(today(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01')
    expect(today(new Date('2027-07-01T21:59:00Z'))).toBe('2027-07-01')
  })

  it('odrzuca daty, których nie ma w kalendarzu', () => {
    expect(isDay('2027-02-29')).toBe(false)
    expect(isDay('2028-02-29')).toBe(true)
    expect(isDay('2027-1-5')).toBe(false)
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
  })

  it('pozwala wpisywać tylko dziś i 14 dni wstecz', () => {
    expect(isEditableDay('2027-01-15', '2027-01-15')).toBe(true)
    expect(isEditableDay('2027-01-01', '2027-01-15')).toBe(true)
    expect(isEditableDay('2026-12-31', '2027-01-15')).toBe(false)
    expect(isEditableDay('2027-01-16', '2027-01-15')).toBe(false)
  })
})

describe('rozliczenie pracy', () => {
  it('stawka z karty mebla ma pierwszeństwo przed cennikiem, a brak stawki to nie zero', () => {
    const priceList = { seat: { szycie: 40 } }
    expect(rateFor({ szycie: 55 }, 'seat', 'szycie', priceList)).toBe(55)
    expect(rateFor({ szycie: null }, 'seat', 'szycie', priceList)).toBe(40)
    expect(rateFor(null, 'seat', 'stolarnia', priceList)).toBeNull()
    expect(rateFor({ szycie: 0 }, 'seat', 'szycie', priceList)).toBe(0)
  })

  it('liczy w groszach i osobno pokazuje pozycje bez stawki', () => {
    expect(entryAmount(33.33, 3)).toBe(99.99)
    expect(
      dayTotal(
        [
          { segment: 'szycie', quantity: 3, rate: 0.1 },
          { segment: 'szycie', quantity: 2, rate: null },
        ],
        [{ amount: 20 }, {}],
      ),
    ).toEqual({ total: 20.3, missing: 2 })
  })

  it('liczy czas pracy także po północy', () => {
    expect(workMinutes('07:00', '15:00', 30)).toBe(450)
    expect(workMinutes('22:00', '06:00', 0)).toBe(480)
    expect(workMinutes('07:00', null, 0)).toBeNull()
    expect([45, 60, 450].map(hoursText)).toEqual(['45 min', '1 godz.', '7 godz. 30 min'])
  })

  const day = (data: Partial<WorkDay>): WorkDay => ({ id: 1, employee: 7, date: '2027-01-04', status: 'approved', updatedAt: '', createdAt: '', ...data })

  it('w miesiącu oddziela zatwierdzone od czekających', () => {
    const [row] = monthRows(
      [
        day({ id: 1, minutes: 480, entries: [{ partName: 'Siedzisko', productTitle: 'Sofa', segment: 'szycie', quantity: 2, rate: 50 }] }),
        day({ id: 2, date: '2027-01-05', status: 'submitted', entries: [{ partName: 'Bok', productTitle: 'Sofa', segment: 'szycie', quantity: 1, rate: 30 }, { partName: 'Bok', productTitle: 'Sofa', segment: 'stolarnia', quantity: 1 }] }),
      ],
      new Map([[7, 'Jan Kowalski']]),
    )
    expect(row).toMatchObject({ name: 'Jan Kowalski', days: 2, pieces: 4, approved: 100, waiting: 30, missing: 1, minutes: 480 })
    expect(row?.segments).toEqual([{ segment: 'szycie', label: 'Szycie', quantity: 2, total: 100 }])
    expect(monthCsv([row!])).toContain('Jan Kowalski;2;8,00;4;0,00;0,00;100,00;0,00;0,00;100,00;30,00')
  })

  it('w pliku do Excela tekst nie zadziała jak formuła', () => {
    expect(csvCell('=1+1')).toBe("'=1+1")
    expect(csvCell('Nowak; Jan')).toBe('"Nowak; Jan"')
    expect(csvCell(-5)).toBe('-5')
  })
})

describe('elementy mebla', () => {
  const corner = { width: 280, depth: 200, height: 100, bodyDepth: 110, chaiseWidth: 100, seatHeight: 45, armWidth: 25, armHeight: 65, legHeight: 5 }

  it('narożnik ma szezlong, jeden bok i siedzisko policzone z całości', () => {
    const parts = defaultParts({ category: 'narozniki', corner: true, sleeper: true })
    expect(parts.map((part) => part.kind)).toEqual(['seat', 'chaise', 'sleeper', 'back', 'headrest', 'arm', 'assembly'])
    expect(derivedSize('seat', corner, true)).toEqual({ width: 155, depth: 110, height: 40, estimated: true })
    expect(derivedSize('chaise', corner, true)).toMatchObject({ width: 100, depth: 200 })
  })

  it('nie zgaduje wymiarów, których nie da się policzyć', () => {
    expect(sizeText(derivedSize('sleeper', corner, true))).toBeNull()
    expect(sizeText(derivedSize('seat', { width: 200, depth: 90 }, false))).toBeNull()
    expect(sizeText(partSize({ width: 60.5, height: 20 }, 'seat', corner, true))).toBe('60,5 × ? × 20 cm')
  })

  it('podpowiada, ile elementów zostało do zrobienia w zamówieniu', () => {
    const card = {
      parts: [{ id: 'bok', number: 1, name: 'Bok', kind: 'arm', quantity: 2, segments: ['szycie', 'stolarnia'] }],
    } as unknown as WorkCard
    const work = taskWork(card, 5, { id: 'poz', quantity: 3 }, new Map([['5|poz|bok|szycie', 4]]), ['szycie'])
    expect(work).toMatchObject([{ segment: 'szycie', needed: 6, done: 4, left: 2 }])
  })

  it('bierze stronę szezlonga z zamówienia', () => {
    expect(itemSide({ configuration: [{ label: 'Szezlong', value: 'Lewa strona' }] }, 'right')).toBe('left')
    expect(itemSide({ configuration: [] }, 'left')).toBe('left')
  })
})

describe('kalendarz zamówień', () => {
  const order = (data: Partial<CalendarOrder>): CalendarOrder => ({
    id: 1,
    orderNumber: 'V-1',
    status: 'confirmed',
    isTest: false,
    orderedAt: '2027-01-04T10:00:00Z',
    due: '2027-01-20',
    estimated: false,
    items: [{ title: 'Narożnik Auris Max', quantity: 1, details: 'Tkanina: Hygge 12' }],
    ...data,
  })

  it('termin wpisany wygrywa, a bez niego liczy się najdłuższy czas realizacji', () => {
    expect(dueDay('2027-02-01T12:00:00.000Z', '2027-01-04T10:00:00Z', ['3–5 tygodni'])).toEqual({ due: '2027-02-01', estimated: false })
    expect(dueDay(null, '2027-01-04T10:00:00Z', ['1–2 tygodnie', '3–5 tygodni'])).toEqual({ due: '2027-02-08', estimated: true })
    expect(dueDay(null, '2027-01-04T10:00:00Z', [null])).toEqual({ due: null, estimated: true })
  })

  it('dzieli zamówienia na tygodnie i osobno pokazuje spóźnione', () => {
    expect(weekStart('2027-01-10')).toBe('2027-01-04')
    const groups = groupOrders(
      [order({ id: 1, due: '2027-01-05' }), order({ id: 2, due: '2027-01-10' }), order({ id: 3, due: '2027-01-11' }), order({ id: 4, due: '2027-01-18' }), order({ id: 5, due: null })],
      '2027-01-06',
    )
    expect(groups.map((group) => [group.key, group.orders.map((item) => item.id)])).toEqual([
      ['late', [1]],
      ['week', [2]],
      ['next', [3]],
      ['later', [4]],
      ['none', [5]],
    ])
  })

  it('układa miesiąc w pełne tygodnie od poniedziałku', () => {
    const weeks = monthGrid('2027-02')
    expect(weeks).toHaveLength(4)
    expect(weeks[0]?.[0]).toBe('2027-02-01')
    expect(monthGrid('2027-01').at(0)?.[0]).toBe('2026-12-28')
    expect(monthGrid('2027-01').at(-1)?.at(-1)).toBe('2027-01-31')
  })

  it('tworzy poprawny plik kalendarza bez danych klienta', () => {
    const text = ordersIcs([order({ items: [{ title: 'Sofa, bardzo długa nazwa żółtego mebla do salonu i sypialni', quantity: 2, details: '' }] }), order({ id: 2, due: null })], 'https://sklep.pl', new Date('2027-01-04T10:00:00Z'))
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(text).toContain('DTSTART;VALUE=DATE:20270120\r\nDTEND;VALUE=DATE:20270121')
    expect(text.split('\r\n').every((line) => Buffer.byteLength(line) <= 75)).toBe(true)
    expect(text.replaceAll('\r\n ', '')).toContain('SUMMARY:Wysyłka V-1: 2 × Sofa\\, bardzo długa nazwa żółtego mebla')
  })

  it('klucz musi zgadzać się w całości', () => {
    expect(sameKey('abc', 'abc')).toBe(true)
    expect(sameKey('ab', 'abc')).toBe(false)
    expect(sameKey('', '')).toBe(false)
    expect(sameKey('null', null)).toBe(false)
  })
})

describe('licznik odwiedzin i raport', () => {
  it('rozpoznaje, skąd przyszedł gość', () => {
    expect(sourceName('https://www.google.pl/', null, 'sklep.pl')).toBe('Google')
    expect(sourceName('https://gemini.google.com/app', null, 'sklep.pl')).toBe('Asystent AI')
    expect(sourceName('https://l.facebook.com/l.php', null, 'sklep.pl')).toBe('Facebook')
    expect(sourceName('https://notgoogle.example/', 'facebook', 'sklep.pl')).toBe('Facebook')
    expect(sourceName('https://blog.example/', 'cokolwiek', 'sklep.pl')).toBe(OTHER)
    expect(sourceName('', null, 'sklep.pl')).toBe(DIRECT)
  })

  it('nie liczy automatów i nie zapisuje przypadkowych adresów', () => {
    expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true)
    expect(isBot(null)).toBe(true)
    expect(isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) Safari/604.1')).toBe(false)
    const known = new Set(['/', '/sklep'])
    expect(countedPath('/sklep/?a=1', known)).toBe('/sklep')
    expect(countedPath('/', known)).toBe('/')
    expect(countedPath('/losowy-adres', known)).toBe('inne')
  })

  it('sumuje odwiedziny i sprzedaż bez zamówień testowych i anulowanych', () => {
    expect(
      visitSummary([
        { path: '/', source: 'Google', views: 3, visits: 2 },
        { path: '/sklep', source: 'W sklepie', views: 5, visits: 0 },
      ]),
    ).toEqual({ visits: 2, views: 8, sources: [{ name: 'Google', visits: 2 }], pages: [{ path: '/sklep', views: 5 }, { path: '/', views: 3 }] })
    const sale = { status: 'new' as const, total: 4000, isTest: false, createdAt: '2027-01-04T10:00:00Z' }
    expect(salesSince([sale, { ...sale, isTest: true }, { ...sale, status: 'cancelled' }, { ...sale, createdAt: '2027-01-02T10:00:00Z' }], '2027-01-03', '2027-01-04')).toEqual({ orders: 1, value: 4000 })
  })
})
