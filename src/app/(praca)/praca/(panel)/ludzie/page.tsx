import type { Metadata } from 'next'
import Link from 'next/link'

import { AbsenceForm, AddPeople, EmployeeAccount, RemoveAbsence } from '@/components/production/Plan'
import { dateText, dayOf } from '@/lib/office/dates'
import { getPayloadClient } from '@/lib/payload'
import { relId } from '@/lib/production/board'
import { today } from '@/lib/production/days'
import { SEGMENTS } from '@/lib/production/parts'
import { requireOwner } from '@/lib/production/session'
import { absoluteUrl } from '@/lib/site'

export const metadata: Metadata = { title: 'Ludzie' }

export default async function PeoplePage() {
  await requireOwner()
  const now = today()
  const payload = await getPayloadClient()
  const [employees, absences] = await Promise.all([
    payload.find({ collection: 'employees', depth: 0, pagination: false, sort: 'name', select: { name: true, username: true, segments: true, active: true } }),
    payload.find({ collection: 'absences', where: { to: { greater_than_equal: `${now}T00:00:00.000Z` } }, depth: 0, pagination: false, sort: 'from' }),
  ])
  const active = employees.docs.filter((employee) => employee.active !== false)
  const names = new Map(employees.docs.map((employee) => [employee.id, employee.name]))
  const address = absoluteUrl('/praca')

  return (
    <>
      <h1 className="display-3">Ludzie</h1>

      <section aria-labelledby="nieobecnosci" className="mt-9">
        <h2 className="display-4" id="nieobecnosci">
          Nieobecności
        </h2>
        <p className="mt-2 max-w-[62ch] text-ink-soft">Plan pracy omija te dni i oddaje zadania innym. Nie wpisuj powodów zdrowotnych.</p>
        {active.length > 0 && (
          <div className="mt-5">
            <AbsenceForm people={active.map(({ id, name }) => ({ id, name }))} today={now} />
          </div>
        )}
        {absences.docs.length > 0 && (
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {absences.docs.map((absence) => {
              const name = names.get(relId(absence.employee) ?? 0) ?? 'Pracownik'
              const [from, to] = [dayOf(absence.from) ?? now, dayOf(absence.to) ?? now]
              return (
                <li className="flex items-center justify-between gap-4 py-2" key={absence.id}>
                  <span>
                    <span className="font-medium">{name}</span>{' '}
                    <span className="text-ink-soft">
                      {from === to ? dateText(from) : `${dateText(from)}–${dateText(to)}`} · {absence.kind === 'leave' ? 'urlop' : 'inna nieobecność'}
                    </span>
                  </span>
                  <RemoveAbsence id={absence.id} label={`${name}, ${dateText(from)}`} />
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="konta" className="mt-12">
        <h2 className="display-4" id="konta">
          Konta pracowników
        </h2>
        {employees.docs.length === 0 ? (
          <p className="mt-2 text-ink-soft">Nie ma jeszcze żadnego konta. Wpisz osoby poniżej, a sklep sam utworzy loginy i hasła.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {employees.docs.map((employee) => (
              <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2.5" key={employee.id}>
                <div className="min-w-0">
                  <p>
                    <Link className="font-medium underline-offset-4 hover:underline" href={`/admin/collections/employees/${employee.id}`} prefetch={false}>
                      {employee.name}
                    </Link>{' '}
                    <span className="text-ink-soft">· login {employee.username}</span>
                  </p>
                  <p className="text-sm text-ink-soft">
                    {(employee.segments ?? []).map((segment) => SEGMENTS.find(({ value }) => value === segment)?.label).join(', ')}
                    {employee.active === false && ' · konto wyłączone'}
                  </p>
                </div>
                <EmployeeAccount active={employee.active !== false} address={address} id={employee.id} name={employee.name} />
              </li>
            ))}
          </ul>
        )}
        <h3 className="mt-9 text-lg font-medium">Dodaj osoby</h3>
        <p className="mt-1 mb-4 max-w-[62ch] text-ink-soft">Możesz wkleić całą listę naraz. Działy: stolarnia, wyklejarnia, szycie, tapicernia. Jedna osoba może mieć kilka.</p>
        <AddPeople address={address} />
      </section>
    </>
  )
}
