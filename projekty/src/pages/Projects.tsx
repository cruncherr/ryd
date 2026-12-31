import type { PageProps } from '@/lib/nav'
import Link from '@/lib/nav'

import { AddSample } from '@/components/AddSample'
import { EmptyState } from '@/ui/action'
import { ButtonLink } from '@/ui/Button'
import { cn } from '@/lib/cn'
import { navigate } from '@/lib/nav'
import { dayLabel, today } from '@/lib/dates'
import { clientAddress, clientName, filterProjects, listProjects } from '@/lib/store'
import { PROJECT_STATUSES, statusLabel, tasksSchema, type ProjectStatus } from '@/lib/types'


const PAGE_SIZE = 30

export default async function ProjectsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const query = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : ''
  const status = PROJECT_STATUSES.find(({ value }) => value === params.etap)?.value as ProjectStatus | undefined
  const wanted = Math.max(1, Math.min(1000, Math.trunc(Number(params.strona)) || 1))
  const all = await listProjects()
  const matching = filterProjects(all, query, status)
  const total = Math.max(1, Math.ceil(matching.length / PAGE_SIZE))
  const page = Math.min(total, wanted)
  const docs = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const now = today()
  const link = (target: number) => `/?${new URLSearchParams({ ...(query && { q: query }), ...(status && { etap: status }), strona: String(target) })}`

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="display-3">Projekty na wymiar</h1>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/cennik" variant="secondary">
            Cennik i producenci
          </ButtonLink>
          <ButtonLink href="/nowy" variant="secondary">
            Nowy projekt
          </ButtonLink>
          <ButtonLink href="/kreator" variant="brand">
            Kreator kuchni
          </ButtonLink>
        </div>
      </div>
      <form className="mt-7 grid gap-3 sm:grid-cols-[1fr_12rem_auto]" role="search"
        onSubmit={(event) => {
          event.preventDefault()
          navigate(`/?${new URLSearchParams(new FormData(event.currentTarget) as unknown as Record<string, string>)}`)
        }}
      >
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

      {docs.length === 0 ? (
        <div className="mt-8">
          <EmptyState title={query || status ? 'Nic nie pasuje' : 'Nie ma jeszcze projektów'}>{query || status ? 'Zmień szukane słowo albo etap.' : 'Załóż pierwszy: wpisz dane klienta, a potem dodaj zdjęcie lub szafki z biblioteki.'}</EmptyState>
          {all.length === 0 && <AddSample />}
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {docs.map((doc) => {
            const parsed = tasksSchema.safeParse(doc.tasks)
            const open = (parsed.success ? parsed.data : []).filter(({ done }) => !done)
            const dated = open.filter(({ due }) => due !== null).sort((a, b) => (a.due! < b.due! ? -1 : 1))
            const next = dated[0] ?? open[0]
            const late = Boolean(next?.due && next.due < now)
            return (
              <li key={doc.id}>
                <Link className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] sm:items-center" href={`/projekt/${doc.id}`}>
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
      {total > 1 && (
        <nav aria-label="Strony listy" className="mt-6 flex items-center justify-between text-sm">
          {page > 1 ? <Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={link(page - 1)}>Nowsze</Link> : <span />}
          <span className="tabular text-ink-soft">
            {page} z {total}
          </span>
          {page < total ? <Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={link(page + 1)}>Starsze</Link> : <span />}
        </nav>
      )}
    </>
  )
}
