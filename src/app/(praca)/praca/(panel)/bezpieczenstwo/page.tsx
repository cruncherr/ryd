import type { Metadata } from 'next'
import Link from 'next/link'

import { PasswordForm, TwoFactor } from '@/components/production/Security'
import { getPayloadClient } from '@/lib/payload'
import { requireOwner } from '@/lib/production/session'
import { MIN_OWNER_PASSWORD } from '@/lib/security/password'

export const metadata: Metadata = { title: 'Bezpieczeństwo' }

const when = new Intl.DateTimeFormat('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Warsaw' })

export default async function SecurityPage() {
  const owner = await requireOwner()
  const payload = await getPayloadClient()
  const [accounts, log] = await Promise.all([
    payload.find({ collection: 'users', depth: 0, pagination: false, sort: 'createdAt', select: { email: true, name: true, twoFactor: true } }),
    payload.find({ collection: 'audit-log', depth: 0, limit: 60, sort: '-createdAt' }),
  ])
  const me = accounts.docs.find((account) => account.id === owner.id)

  return (
    <>
      <h1 className="display-3">Bezpieczeństwo</h1>

      <section aria-labelledby="kod" className="mt-9">
        <h2 className="display-4" id="kod">
          Kod z telefonu
        </h2>
        <p className="mt-2 mb-5 max-w-[62ch] text-ink-soft">
          Przy logowaniu, oprócz hasła, podajesz 6 cyfr z aplikacji w telefonie. Nawet gdy ktoś pozna Twoje hasło, nie wejdzie do sklepu. Działa z Google Authenticator, Microsoft Authenticator i z hasłami na iPhonie.
        </p>
        <TwoFactor enabled={Boolean(me?.twoFactor)} />
      </section>

      <section aria-labelledby="haslo" className="mt-12">
        <h2 className="display-4 mb-5" id="haslo">
          Zmiana hasła
        </h2>
        <PasswordForm email={me?.email ?? ''} minLength={MIN_OWNER_PASSWORD} />
      </section>

      <section aria-labelledby="konta" className="mt-12">
        <h2 className="display-4" id="konta">
          Kto ma dostęp do wszystkiego
        </h2>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {accounts.docs.map((account) => (
            <li className="flex flex-wrap justify-between gap-x-6 py-3" key={account.id}>
              <span className="min-w-0 break-all">
                {account.name ? `${account.name}, ` : ''}
                {account.email}
                {account.id === owner.id && ' (to Ty)'}
              </span>
              <span className={account.twoFactor ? 'text-ink-soft' : 'font-medium text-danger'}>{account.twoFactor ? 'kod z telefonu włączony' : 'tylko hasło'}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 max-w-[62ch] text-sm text-ink-soft">
          Pracownicy nie są na tej liście: ich konta nie widzą cen sprzedaży, danych klientów ani wypłat innych osób.{' '}
          <Link className="font-medium text-ink underline underline-offset-4" href="/admin/collections/users" prefetch={false}>
            Dodaj lub usuń konto
          </Link>
        </p>
      </section>

      <section aria-labelledby="kopia" className="mt-12">
        <h2 className="display-4" id="kopia">
          Kopia danych
        </h2>
        <p className="mt-2 mb-4 max-w-[62ch] text-ink-soft">
          Jeden plik z całą bazą: zamówienia, klienci, produkty, praca, wypłaty i faktury, bez haseł i zdjęć. Pobierz go raz w miesiącu i trzymaj w bezpiecznym miejscu, bo są w nim dane osobowe.
        </p>
        <a className="btn h-12 border border-line-strong px-6 text-[0.9375rem] hover:border-ink" download href="/praca/bezpieczenstwo/kopia">
          Pobierz kopię
        </a>
      </section>

      <section aria-labelledby="dziennik" className="mt-12">
        <h2 className="display-4" id="dziennik">
          Dziennik
        </h2>
        <p className="mt-2 max-w-[62ch] text-ink-soft">Kto się logował i co zmienił. Wpisów nie da się usunąć ani poprawić.</p>
        {log.docs.length === 0 ? (
          <p className="mt-4 text-ink-soft">Nie ma jeszcze żadnego wpisu.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line text-[0.9375rem]">
            {log.docs.map((entry) => (
              <li className="grid gap-x-6 py-2.5 sm:grid-cols-[9.5rem_1fr]" key={entry.id}>
                <time className="tabular text-ink-soft" dateTime={entry.createdAt}>
                  {when.format(new Date(entry.createdAt))}
                </time>
                <span className="min-w-0 break-words">
                  <span className={entry.kind === 'security' ? 'font-medium' : undefined}>{entry.what}</span> <span className="text-ink-soft">· {entry.who}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
