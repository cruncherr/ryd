import type { Metadata } from 'next'
import Link from 'next/link'

import { getCurrentCampaign } from '@/lib/campaigns/current'
import { blockingProblems, getLaunchChecklist } from '@/lib/launch'
import { formatPLN } from '@/lib/money'
import { costState, loadInvoiceBoard } from '@/lib/office/invoices'
import { loadEstimated, loadUnmeasured } from '@/lib/office/measures'
import { getPayloadClient } from '@/lib/payload'
import { addDays, dayLabel, today } from '@/lib/production/days'
import { dayTasks } from '@/lib/production/plan'
import { absentOn, delayed, loadSchedule } from '@/lib/production/schedule'
import { requireOwner } from '@/lib/production/session'
import { loadVisits, salesSince } from '@/lib/report'

export const metadata: Metadata = { title: 'Pulpit' }

const numberText = new Intl.NumberFormat('pl-PL')
const dayText = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', timeZone: 'Europe/Warsaw' })

type Todo = { count: number; text: string; href: string }

/** Pierwsza strona szefa: liczby z dziś, sprawy do załatwienia i wejście do każdej części sklepu. */
export default async function DashboardPage() {
  const owner = await requireOwner()
  const payload = await getPayloadClient()
  const now = today()
  const monthStart = `${now.slice(0, 7)}-01`
  const [measures, estimated, schedule, orders, fresh, messages, withdrawals, reviews, submitted, reports, proposals, visits, board, campaign, next, article, user, settings, checklist] = await Promise.all([
    loadUnmeasured(payload),
    loadEstimated(payload),
    loadSchedule(payload, now),
    payload.find({
      collection: 'orders',
      where: { createdAt: { greater_than_equal: `${addDays(monthStart, -1)}T00:00:00.000Z` } },
      depth: 0,
      pagination: false,
      select: { status: true, total: true, isTest: true, createdAt: true },
    }),
    payload.count({ collection: 'orders', where: { and: [{ status: { equals: 'new' } }, { isTest: { not_equals: true } }] } }),
    payload.count({ collection: 'messages', where: { handled: { not_equals: true } } }),
    payload.count({ collection: 'withdrawals', where: { status: { equals: 'new' } } }),
    payload.count({ collection: 'reviews', where: { status: { equals: 'pending' } } }),
    payload.count({ collection: 'work-days', where: { status: { equals: 'submitted' } } }),
    payload.count({ collection: 'reports', where: { status: { equals: 'new' } } }),
    payload.count({ collection: 'proposals', where: { status: { equals: 'open' } } }),
    loadVisits(payload, addDays(now, -6), now),
    loadInvoiceBoard(payload),
    getCurrentCampaign(),
    payload.find({ collection: 'campaigns', where: { and: [{ active: { equals: true } }, { startsAt: { greater_than: new Date().toISOString() } }] }, sort: 'startsAt', limit: 1, depth: 0, select: { name: true, startsAt: true, percent: true } }),
    payload.find({ collection: 'articles', where: { and: [{ active: { equals: true } }, { publishAt: { greater_than: new Date().toISOString() } }] }, sort: 'publishAt', limit: 1, depth: 0, select: { title: true, publishAt: true } }),
    payload.findByID({ collection: 'users', id: owner.id, depth: 0, select: { twoFactor: true } }),
    payload.findGlobal({ slug: 'settings', depth: 0, select: { storeStatus: true } }),
    getLaunchChecklist(payload),
  ])
  const live = settings.storeStatus === 'live'
  const launch = live ? [] : blockingProblems(checklist).filter((item) => item.id !== 'products')
  const sales = salesSince(orders.docs, monthStart, now)
  const tasks = dayTasks(schedule.plan, now).flatMap((group) => group.tasks)
  const absent = absentOn(schedule, now)
  const late = delayed(schedule)
  const overdue = board.costs.filter((invoice) => costState(invoice.dueDate, now) === 'overdue').length

  const todos: Todo[] = [
    { count: fresh.totalDocs, text: 'Nowe zamówienia do potwierdzenia', href: '/admin/collections/orders' },
    { count: withdrawals.totalDocs, text: 'Odstąpienia od umowy: pieniądze oddajesz w 14 dni', href: '/admin/collections/withdrawals' },
    { count: messages.totalDocs, text: 'Wiadomości od klientów', href: '/admin/collections/messages' },
    { count: late.length, text: 'Zamówienia, które mogą się spóźnić', href: '/praca/plan?widok=zamowienia' },
    { count: tasks.filter((task) => !task.person).length, text: 'Zadania bez osoby', href: '/praca/plan' },
    { count: submitted.totalDocs, text: 'Dni pracy do zatwierdzenia', href: '/praca/zatwierdzanie' },
    { count: overdue, text: 'Faktury po terminie płatności', href: '/praca/faktury' },
    { count: board.toIssue.length, text: 'Faktury do wystawienia', href: '/praca/faktury' },
    { count: reviews.totalDocs, text: 'Opinie do sprawdzenia', href: '/admin/collections/reviews' },
    { count: reports.totalDocs, text: 'Anonimowe zgłoszenia', href: '/praca/zgloszenia' },
    { count: measures.length, text: 'Meble bez wymiarów: klient nie może ich jeszcze kupić', href: '/praca/wymiary' },
    { count: estimated.length, text: 'Meble z wymiarami „ok.”: zmierz je przy okazji', href: '/praca/wymiary' },
    { count: launch.length, text: `Przed uruchomieniem sklepu: ${launch.map((item) => item.label.toLocaleLowerCase('pl')).join(', ')}`, href: '/praca/uruchomienie' },
    { count: proposals.totalDocs, text: 'Inwestycje do decyzji', href: '/praca/inwestycje' },
  ].filter((item) => item.count > 0)

  const numbers = [
    { label: 'Sprzedaż w tym miesiącu', value: formatPLN(sales.value), hint: `zamówienia: ${sales.orders}` },
    { label: 'Wejścia, ostatnie 7 dni', value: numberText.format(visits.visits), hint: visits.sources[0] ? `najwięcej: ${visits.sources[0].name}` : 'brak danych' },
    { label: 'Zadania na dziś', value: String(tasks.length), hint: absent.length > 0 ? `nieobecni: ${absent.length}` : 'wszyscy obecni' },
    { label: 'Zamówienia w produkcji', value: String(schedule.orders.size), hint: late.length > 0 ? `zagrożony termin: ${late.length}` : 'terminy bez zagrożeń' },
  ]

  const nextCampaign = next.docs[0]
  const nextArticle = article.docs[0]
  const sections: Array<{ title: string; items: Array<{ href: string; label: string; hint: string }> }> = [
    {
      title: 'Sprzedaż',
      items: [
        { href: '/admin/collections/orders', label: 'Zamówienia', hint: 'Statusy, dane do wysyłki, płatności' },
        { href: '/praca/kalendarz', label: 'Kalendarz wysyłek', hint: 'Kiedy co ma wyjechać' },
        { href: '/admin/collections/products', label: 'Produkty i ceny', hint: 'Opisy, zdjęcia, dostępność' },
        { href: '/admin/collections/shipping-methods', label: 'Dostawa', hint: 'Cennik dostawy i wniesienia' },
        { href: '/admin/collections/discount-codes', label: 'Kody rabatowe', hint: 'Na okazje i dla stałych klientów' },
      ],
    },
    {
      title: 'Promocja',
      items: [
        { href: '/praca/kampanie', label: 'Kampanie i poradnik', hint: nextCampaign ? `Następna: ${nextCampaign.name}, ${dayText.format(new Date(nextCampaign.startsAt))}` : 'Harmonogram promocji' },
        { href: '/praca/inwestycje', label: 'Inwestycje', hint: proposals.totalDocs > 0 ? `Do decyzji: ${proposals.totalDocs}` : 'Koszty i korzyści' },
        { href: '/admin/collections/reviews', label: 'Opinie klientów', hint: 'Sprawdzanie i odpowiedzi' },
        { href: '/', label: 'Sklep oczami klienta', hint: 'Otwórz stronę główną' },
      ],
    },
    {
      title: 'Produkcja',
      items: [
        { href: '/praca/plan', label: 'Plan pracy', hint: 'Kto, co i kiedy robi' },
        { href: '/praca/ludzie', label: 'Ludzie', hint: 'Konta pracowników, urlopy' },
        { href: '/praca/zatwierdzanie', label: 'Dni pracy', hint: submitted.totalDocs > 0 ? `Czekają: ${submitted.totalDocs}` : 'Zatwierdzanie wykonanej pracy' },
        { href: '/praca/zadania', label: 'Elementy do zrobienia', hint: 'Z każdego zamówienia' },
        { href: '/praca/meble', label: 'Rysunki warsztatowe', hint: 'Wymiary i stawki' },
        { href: '/praca/wymiary', label: 'Modele 3D i wymiary', hint: measures.length + estimated.length > 0 ? `Do zmierzenia: ${measures.length + estimated.length}` : 'Komplet' },
      ],
    },
    {
      title: 'Biuro',
      items: [
        { href: '/praca/biuro', label: 'Zamknięcie miesiąca', hint: 'Do 10. dnia każdego miesiąca' },
        { href: '/praca/wyplaty', label: 'Wypłaty', hint: 'Kwoty i lista przelewów' },
        { href: '/praca/faktury', label: 'Faktury', hint: 'Sprzedaż, zakupy, KSeF' },
        { href: '/praca/zgloszenia', label: 'Zgłoszenia', hint: 'Anonimowe, od pracowników' },
        { href: '/praca/uruchomienie', label: live ? 'Dane firmy, poczta i domena' : 'Uruchomienie sklepu', hint: live ? 'Sprzedaż jest włączona' : 'Dane firmy, poczta, dokumenty, domena' },
        { href: '/praca/bezpieczenstwo', label: 'Bezpieczeństwo', hint: user.twoFactor ? 'Dziennik zmian i kopia danych' : 'Włącz logowanie dwustopniowe' },
      ],
    },
  ]

  return (
    <>
      <p className="text-ink-soft first-letter:uppercase">{dayLabel(now)}</p>
      <h1 className="display-3 mt-1">Pulpit</h1>

      {!user.twoFactor && (
        <p className="mt-6 rounded-[var(--radius-field)] bg-notice px-5 py-4">
          To konto widzi dane klientów i wypłaty, a chroni je tylko hasło.{' '}
          <Link className="font-medium underline underline-offset-4" href="/praca/bezpieczenstwo">
            Włącz kod z telefonu
          </Link>
          , zajmie to dwie minuty.
        </p>
      )}

      <dl className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-panel)] border border-line bg-line lg:grid-cols-4">
        {numbers.map((item) => (
          <div className="bg-surface p-4 sm:p-5" key={item.label}>
            <dt className="text-sm text-ink-soft">{item.label}</dt>
            <dd className="tabular mt-1 text-xl font-medium sm:text-2xl">{item.value}</dd>
            <dd className="mt-1 text-sm text-ink-soft">{item.hint}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="sprawy" className="mt-10">
        <h2 className="display-4" id="sprawy">
          Do załatwienia
        </h2>
        {todos.length === 0 ? (
          <p className="mt-2 text-ink-soft">Nic nie czeka.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {todos.map((item) => (
              <li key={item.text}>
                <Link className="group flex min-h-12 items-center gap-4 py-2" href={item.href} prefetch={false}>
                  <span className="tabular grid size-8 shrink-0 place-items-center rounded-full bg-ink text-sm font-medium text-paper">{item.count}</span>
                  <span className="underline-offset-4 group-hover:underline">{item.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-8 text-ink-soft">
        {campaign?.announcement ? `Na pasku sklepu: „${campaign.announcement}”.` : 'Teraz nie trwa żadna kampania.'}
        {nextArticle && ` Następna porada: „${nextArticle.title}”, ${dayText.format(new Date(nextArticle.publishAt))}.`}
      </p>

      <div className="mt-10 grid gap-x-12 gap-y-10 sm:grid-cols-2">
        {sections.map((section, index) => (
          <section aria-labelledby={`dzial-${index}`} key={section.title}>
            <h2 className="display-4" id={`dzial-${index}`}>
              {section.title}
            </h2>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {section.items.map((item) => (
                <li key={item.href}>
                  <Link className="group block py-3" href={item.href} prefetch={false}>
                    <span className="block font-medium underline-offset-4 group-hover:underline">{item.label}</span>
                    <span className="block text-sm text-ink-soft">{item.hint}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
