import { describe, expect, it } from 'vitest'

import { parsePeople } from '@/lib/production/people'
import { buildPlan, dayTasks, type PlanInput, type PlanOrder, type PlanStage } from '@/lib/production/plan'

const stage = (id: string, data: Partial<PlanStage> = {}): PlanStage => ({ id, name: id, segment: 'stolarnia', days: 1, waitAfter: 0, people: [], together: false, ...data })
const order = (id: number, data: Partial<PlanOrder> = {}): PlanOrder => ({ id, number: `VEL-${id}`, title: 'Narożnik', start: '2027-01-11', due: null, isTest: false, made: true, done: {}, assigned: {}, ...data })
const anna = { id: 1, name: 'Anna', segments: ['stolarnia' as const] }
const marek = { id: 2, name: 'Marek', segments: ['stolarnia' as const, 'tapicernia' as const] }

/** Poniedziałek, 11 stycznia 2027. */
const plan = (input: Partial<PlanInput>) => buildPlan({ orders: [order(1)], stages: [stage('stelaz')], people: [anna], absences: [], daysOff: [], today: '2027-01-11', ...input })
const short = (input: Partial<PlanInput>) => plan(input).tasks.map((task) => [task.order.id, task.stage.id, task.person?.name ?? null, task.from, task.to])

describe('plan pracy', () => {
  it('układa etapy po kolei, omija weekend i czeka na tkaninę', () => {
    const stages = [stage('tkanina', { waitAfter: 2 }), stage('stelaz', { days: 2 }), stage('obicie', { segment: 'tapicernia' })]
    expect(short({ stages, people: [anna, marek] })).toEqual([
      [1, 'tkanina', 'Anna', '2027-01-11', '2027-01-11'],
      [1, 'stelaz', 'Anna', '2027-01-14', '2027-01-15'],
      [1, 'obicie', 'Marek', '2027-01-18', '2027-01-18'],
    ])
    expect(plan({ stages, people: [anna, marek] }).finish.get(1)).toBe('2027-01-18')
  })

  it('dzieli pracę między ludzi i nie daje jednej osobie dwóch rzeczy naraz', () => {
    expect(short({ orders: [order(1), order(2), order(3)], people: [anna, marek] })).toEqual([
      [1, 'stelaz', 'Anna', '2027-01-11', '2027-01-11'],
      [2, 'stelaz', 'Marek', '2027-01-11', '2027-01-11'],
      [3, 'stelaz', 'Anna', '2027-01-12', '2027-01-12'],
    ])
    // Etap, który można łączyć (np. dostawy), jedna osoba robi tego samego dnia dla kilku zamówień.
    expect(short({ orders: [order(1), order(2)], stages: [stage('dostawa', { together: true })] }).map((row) => row[3])).toEqual(['2027-01-11', '2027-01-11'])
  })

  it('omija nieobecności i dni wolne', () => {
    expect(short({ absences: [{ employee: 1, from: '2027-01-11', to: '2027-01-12' }] })[0]?.[3]).toBe('2027-01-13')
    expect(short({ daysOff: ['2027-01-11'] })[0]?.[3]).toBe('2027-01-12')
  })

  it('nieodhaczony etap trwa dalej dziś i przesuwa następne', () => {
    const late = plan({ today: '2027-01-14', stages: [stage('stelaz'), stage('pianka')] })
    expect(late.tasks[0]).toMatchObject({ late: true, from: '2027-01-11', to: '2027-01-14' })
    expect(late.tasks[1]?.from).toBe('2027-01-15')
    expect(dayTasks(late, '2027-01-14').flatMap((group) => group.tasks.map((task) => task.stage.id))).toEqual(['stelaz'])
  })

  it('odhaczony etap zostaje w swoim dniu, a ręczny przydział wygrywa z automatem', () => {
    const stages = [stage('stelaz'), stage('pianka')]
    const tasks = plan({ stages, people: [anna, marek], orders: [order(1, { done: { stelaz: '2027-01-11' }, assigned: { pianka: 2 } })] }).tasks
    expect(tasks[0]).toMatchObject({ done: true, to: '2027-01-11' })
    expect(tasks[1]?.person?.name).toBe('Marek')
  })

  it('zadanie bez osoby widać na początku dnia, a zamówienie samych materacy pomija działy', () => {
    const none = plan({ people: [], stages: [stage('stelaz'), stage('dostawa', { segment: null })] })
    expect(dayTasks(none, '2027-01-11')[0]?.person).toBeNull()
    expect(short({ orders: [order(1, { made: false })], stages: [stage('stelaz'), stage('dostawa', { segment: null, people: [1] })] })).toEqual([[1, 'dostawa', 'Anna', '2027-01-11', '2027-01-11']])
  })
})

describe('lista osób wklejona przez właściciela', () => {
  it('rozpoznaje działy po początku słowa', () => {
    expect(parsePeople('Anna Nowak: szwalnia\nMarek - stolarz, tapicer\n\nOla: szycie i pianka')).toEqual({
      ok: true,
      people: [
        { name: 'Anna Nowak', segments: ['szycie'] },
        { name: 'Marek', segments: ['stolarnia', 'tapicernia'] },
        { name: 'Ola', segments: ['wyklejarnia', 'szycie'] },
      ],
    })
  })

  it('mówi, w której linii jest błąd', () => {
    expect(parsePeople('Anna: szycie\nMarek: magazyn')).toMatchObject({ ok: false, message: expect.stringContaining('Linia 2') })
    expect(parsePeople('Marek')).toMatchObject({ ok: false, message: expect.stringContaining('dopisz dział') })
    expect(parsePeople('  ')).toMatchObject({ ok: false })
  })
})
