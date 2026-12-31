import type { Payload } from 'payload'

import { today } from '@/lib/production/days'
import { dayTasks } from '@/lib/production/plan'
import { absentOn, delayed, loadSchedule } from '@/lib/production/schedule'

/** Plan pracy, promocje, poradnik i koszty do decyzji w codziennym raporcie. Bez nazwisk pracowników i danych klientów. */
export async function shopReport(payload: Payload, now: Date = new Date()) {
  const day = today(now)
  const iso = now.toISOString()
  const active = { active: { equals: true } }
  const [schedule, running, next, article, proposals] = await Promise.all([
    loadSchedule(payload, day),
    payload.find({ collection: 'campaigns', where: { and: [active, { startsAt: { less_than_equal: iso } }, { endsAt: { greater_than: iso } }] }, sort: 'endsAt', depth: 0, pagination: false }),
    payload.find({ collection: 'campaigns', where: { and: [active, { startsAt: { greater_than: iso } }] }, sort: 'startsAt', depth: 0, limit: 1 }),
    payload.find({ collection: 'articles', where: { and: [active, { publishAt: { greater_than: iso } }] }, sort: 'publishAt', depth: 0, limit: 1 }),
    payload.find({ collection: 'proposals', where: { status: { equals: 'open' } }, depth: 0, pagination: false }),
  ])
  const tasks = dayTasks(schedule.plan, day).flatMap((group) => group.tasks)
  const campaign = (item: (typeof running.docs)[number]) => ({ name: item.name, from: today(new Date(item.startsAt)), to: today(new Date(new Date(item.endsAt).getTime() - 1)), percent: item.percent ?? null })
  return {
    plan: { people: schedule.people.length, absentToday: absentOn(schedule, day).length, tasksToday: tasks.length, tasksWithoutPerson: tasks.filter((task) => !task.person).length, ordersAtRisk: delayed(schedule).map((order) => order.number) },
    campaigns: { running: running.docs.map(campaign), next: next.docs[0] ? campaign(next.docs[0]) : null },
    nextArticle: article.docs[0] ? { title: article.docs[0].title, date: today(new Date(article.docs[0].publishAt)) } : null,
    costsToDecide: proposals.docs.map((item) => ({ title: item.title, oneOff: item.oneOff ?? 0, monthly: item.monthly ?? 0 })),
  }
}
