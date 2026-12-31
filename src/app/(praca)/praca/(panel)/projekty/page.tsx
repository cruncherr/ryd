import type { Metadata } from 'next'
import Link from 'next/link'

import { EmptyState } from '@/components/production/Work'
import { ButtonLink } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { getPayloadClient } from '@/lib/payload'
import { dayLabel, today } from '@/lib/production/days'
import { requireOwner } from '@/lib/production/session'
import { clientAddress, clientName } from '@/lib/projects/store'
import { PROJECT_STATUSES, statusLabel, tasksSchema, type ProjectStatus } from '@/lib/projects/types'

export const metadata: Metadata = { title: 'Projekty na wymiar' }

const PAGE_SIZE = 30

export default async function ProjectsPage({ searchParams }: PageProps<'/praca/projekty'>) {
  await requireOwner()
  const params = await searchParams
  const query = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : ''
  const status = PROJECT_STATUSES.find(({ value }) => value === params.etap)?.value as ProjectStatus | undefined
  const page = Math.max(1, Math.min(1000, Math.trunc(Number(params.strona)) || 1))
  const payload = await getPayloadClient()
  // Każde słowo musi pasować do któregoś pola: „nowak długa” znajdzie Nowaka z ulicy Długiej.
  const words = query.split(/\s+/).filter(Boolean).slice(0, 6)
  const found = await payload.find({
    collection: 'projects',
    where: {
      and: [
        ...(status ? [{ status: { equals: status } }] : []),
        ...words.map((word) => ({ or: ['title', 'firstName', 'lastName', 'street', 'city', 'phone'].map((field) => ({ [field]: { like: word } })) })),
      ],
    },
    select: { title: true, firstName: true, lastName: true, street: true, postalCode: true, city: true, status: true, tasks: true },
    depth: 0,
    limit: PAGE_SIZE,
    page,
    sort: '-updatedAt',
  })
  const now = today()
  const link = (target: number) => `/praca/projekty?${new URLSearchParams({ ...(query && { q: query }), ...(status && { etap: status }), strona: String(target) })}`

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="display-3">Projekty na wymiar</h1>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/praca/projekty/cennik" variant="secondary">
            Cennik
          </ButtonLink>
          <ButtonLink href="/praca/projekty/nowy" variant="brand">
            Nowy projekt
          </ButtonLink>
        </div>
      </div>
      <form className="mt-7 grid gap-3 sm:grid-cols-[1fr_12rem_auto]" role="search">
        <input aria-label="Szukaj po nazwisku, adresie lub nazwie" className="field-input" defaultValue={query} name="q" placeholder="Nazwisko, adres albo nazwa" type="search" />
        <select aria-label="Etap" className="select-arrow field-input" defaultValue={status ?? ''} name="etap">
          <option value="">Wszystkie etapy</option>
          {PROJECT_STATUSES.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button className="btn h-13 border border-line-strong px-6 text-[0.9375rem]" type="submit">
          Szukaj
        </button>
      </form>

      {found.docs.length === 0 ? (
        <div className="mt-8">
          <EmptyState title={query || status ? 'Nic nie pasuje' : 'Nie ma jeszcze projektów'}>{query || status ? 'Zmień szukane słowo albo etap.' : 'Załóż pierwszy: wpisz dane klienta, a potem dodaj zdjęcie lub szafki z biblioteki.'}</EmptyState>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {found.docs.map((doc) => {
            const parsed = tasksSchema.safeParse(doc.tasks)
            const open = (parsed.success ? parsed.data : []).filter(({ done }) => !done)
            const dated = open.filter(({ due }) => due !== null).sort((a, b) => (a.due! < b.due! ? -1 : 1))
            const next = dated[0] ?? open[0]
            const late = Boolean(next?.due && next.due < now)
            return (
              <li key={doc.id}>
                <Link className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] sm:items-center" href={`/praca/projekty/${doc.id}`}>
                  <span className="min-w-0">
                    <span className="block font-medium">
                      {clientName(doc)} <span className="font-normal text-ink-soft">· {doc.title}</span>
                    </span>
                    <span className="block text-sm text-ink-soft">{clientAddress(doc)}</span>
                  </span>
                  <span className={cn('min-w-0 text-sm', late ? 'font-medium text-danger' : 'text-ink-soft')}>
                    {next ? `${late ? 'Po terminie' : 'Następne'}: ${next.title}${next.due ? `, ${dayLabel(next.due)}` : ''}` : 'Wszystkie zadania zrobione'}
                  </span>
                  <span className="justify-self-start rounded-full border border-line-strong px-3 py-1 text-[0.8125rem] font-medium">{statusLabel(doc.status)}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {found.totalPages > 1 && (
        <nav aria-label="Strony listy" className="mt-6 flex items-center justify-between text-sm">
          {found.hasPrevPage ? <Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={link(page - 1)}>Nowsze</Link> : <span />}
          <span className="tabular text-ink-soft">
            {found.page} z {found.totalPages}
          </span>
          {found.hasNextPage ? <Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={link(page + 1)}>Starsze</Link> : <span />}
        </nav>
      )}
    </>
  )
}
