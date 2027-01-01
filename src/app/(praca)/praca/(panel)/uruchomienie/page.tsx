import { Check } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { AcceptPage, CompanyForm, KeepExample, LaunchButton, MailboxForm } from '@/components/office/Launch'
import { ButtonLink } from '@/components/ui/Button'
import { ProductImage } from '@/components/ui/ProductImage'
import { primaryImage } from '@/lib/catalog'
import { LEGAL_SLUGS } from '@/lib/constants'
import { isHostingMailbox, MAIL_SERVERS, senderAddress } from '@/lib/email/mailbox'
import { blockingProblems, getLaunchChecklist } from '@/lib/launch'
import { formatAccount } from '@/lib/office/account'
import { domainState } from '@/lib/office/domain'
import { VAT_RATES } from '@/lib/office/invoices'
import { getPayloadClient } from '@/lib/payload'
import { requireOwner } from '@/lib/production/session'
import { formatPhone } from '@/lib/validation'

import { STORE_DNS } from '../../../../../../deploy/adresy.mjs'

export const metadata: Metadata = { title: 'Uruchomienie sklepu' }

const link = 'font-medium underline underline-offset-4'

function Step({ id, title, done, children }: { id: string; title: string; done: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10 scroll-mt-6 border-t border-line pt-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <h2 className="display-4 scroll-mt-10" id={id}>
          {title}
        </h2>
        {done ? (
          <p className="inline-flex items-center gap-1.5 text-sm text-success">
            <Check aria-hidden="true" size={17} strokeWidth={2} />
            Gotowe
          </p>
        ) : (
          <p className="text-sm text-ink-soft">Do zrobienia</p>
        )}
      </div>
      {children}
    </section>
  )
}

/** Wszystko, co szef musi zrobić przed startem, w jednym miejscu: od danych firmy do przycisku „Uruchom”. */
export default async function LaunchPage() {
  await requireOwner()
  const payload = await getPayloadClient()
  const [settings, checklist, sender, pages, examples, domain] = await Promise.all([
    payload.findGlobal({ slug: 'settings', depth: 0 }),
    getLaunchChecklist(payload),
    senderAddress(payload),
    payload.find({ collection: 'pages', depth: 0, pagination: false, sort: 'title', where: { or: [{ slug: { in: [LEGAL_SLUGS.terms, LEGAL_SLUGS.privacy, LEGAL_SLUGS.returns] } }, { needsReview: { equals: true } }] }, select: { title: true, slug: true, needsReview: true } }),
    payload.find({ collection: 'products', depth: 1, pagination: false, sort: 'sortOrder', where: { and: [{ _status: { equals: 'published' } }, { sampleData: { equals: true } }] } }),
    domainState(),
  ])
  const live = settings.storeStatus === 'live'
  const done = (...ids: string[]) => checklist.every((item) => !ids.includes(item.id) || item.done)
  // Meble przykładowe znikają same przy uruchomieniu, więc nie zatrzymują startu.
  const problems = blockingProblems(checklist).filter((item) => item.id !== 'products')
  const shown = ['company', 'contact', 'payments', 'email', 'legal']
  const other = problems.filter((item) => !shown.includes(item.id))
  const { company, contact, payments, orders, invoicing } = settings

  return (
    <>
      <h1 className="display-3">Uruchomienie sklepu</h1>
      <p className="mt-3 max-w-[62ch] text-ink-soft">
        {live
          ? 'Sklep jest uruchomiony i przyjmuje zamówienia. Tu zmienisz dane firmy i pocztę.'
          : problems.length > 0
            ? `Do startu brakuje: ${problems.map((item) => item.label.toLocaleLowerCase('pl')).join(', ')}.`
            : 'Masz już wszystko. Sklep czeka na przycisk na dole strony.'}
      </p>

      <Step done={done('company', 'contact', 'payments')} id="firma" title="Dane firmy">
        <p className="mb-5 max-w-[62ch] text-ink-soft">Trafiają do regulaminu, stopki, e-maili i faktur. Dopóki ich nie ma, klient nie wie, u kogo kupuje.</p>
        <CompanyForm
          initial={{
            nip: company?.nip ?? '',
            legalName: company?.legalName ?? '',
            street: company?.street ?? '',
            postalCode: company?.postalCode ?? '',
            city: company?.city ?? '',
            regon: company?.regon ?? '',
            registry: company?.registry ?? '',
            vat: invoicing?.vat ?? '',
            email: contact?.email ?? '',
            phone: formatPhone(contact?.phone),
            bankAccount: formatAccount(payments?.bankAccount),
            notificationEmail: orders?.notificationEmail ?? '',
          }}
          vatOptions={VAT_RATES}
        />
      </Step>

      <Step done={done('email')} id="poczta" title="Poczta sklepu">
        {isHostingMailbox() ? (
          <p>
            Sklep wysyła wiadomości z adresu <span className="font-medium break-all">{sender}</span>. Ta skrzynka jest ustawiona w hostingu.
          </p>
        ) : (
          <>
            {!sender && <p className="mb-5 max-w-[62ch] text-ink-soft">Z tej skrzynki klienci dostaną potwierdzenia zamówień, a Ty wiadomość o każdym nowym.</p>}
            <MailboxForm current={sender} key={sender} servers={MAIL_SERVERS} />
          </>
        )}
      </Step>

      <Step done={done('legal')} id="dokumenty" title="Dokumenty">
        <p className="mb-4 max-w-[62ch] text-ink-soft">Są napisane pod ten sklep. Przeczytaj je przed startem, a regulamin pokaż prawnikowi, bo odpowiadasz za niego Ty.</p>
        <ul className="divide-y divide-line border-y border-line">
          {pages.docs.map((page) => (
            <li className="flex min-h-15 flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2.5" key={page.id}>
              <Link className={link} href={`/${page.slug}`} target="_blank">
                {page.title}
              </Link>
              {page.needsReview ? <AcceptPage id={page.id} title={page.title} /> : <span className="text-sm text-success">Zaakceptowane</span>}
            </li>
          ))}
        </ul>
      </Step>

      {(examples.docs.length > 0 || !live) && (
        <Step done={examples.docs.length === 0} id="meble" title="Meble przykładowe">
          {examples.docs.length === 0 ? (
            <p className="text-ink-soft">W sklepie są już tylko Twoje meble.</p>
          ) : (
            <>
              <p className="max-w-[62ch] text-ink-soft">
                Te meble ({examples.docs.length}) są tu od początku jako przykład. Nie ma ich w Twoich dokumentach, więc przy uruchomieniu znikną. Jeśli któryś robisz, zostaw go.
              </p>
              <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4">
                {examples.docs.map((product) => (
                  <li className="flex flex-col" key={product.id}>
                    <div className="stage aspect-[4/3]">
                      <ProductImage alt="" media={primaryImage(product)} sizes="(min-width: 1024px) 220px, 45vw" />
                    </div>
                    <h3 className="mt-2 mb-3 grow font-medium text-balance">{product.title}</h3>
                    <KeepExample id={product.id} title={product.title} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </Step>
      )}

      <Step done={domain.state === 'ready'} id="domena" title="Domena">
        <p className="max-w-[62ch]">
          Sklep działa pod adresem <span className="font-medium break-all">{domain.current}</span>.
          {domain.state === 'waiting' && ` Twoja domena ${domain.custom} jest dodana w Vercel, ale jeszcze tu nie prowadzi.`}
          {domain.state === 'redeploy' && ` Domena ${domain.custom} już tu prowadzi. Zostało odświeżenie sklepu: w Vercel otwórz Deployments i przy pierwszej pozycji wybierz Redeploy.`}
        </p>
        {domain.state === 'waiting' && (
          <>
            <ol className="mt-4 grid max-w-[62ch] list-decimal gap-3 pl-5 marker:text-ink-soft">
              <li>Potwierdź adres e-mail właściciela domeny: kliknij odnośnik w wiadomości, która przyszła po zakupie. Bez tego domena jest zablokowana.</li>
              <li>W panelu {STORE_DNS.registrar} otwórz rekordy DNS domeny i wpisz dwa poniższe. Jeśli taki rekord już jest, zmień jego wartość, a jeśli „www” ma rekord A, najpierw go usuń.</li>
              <li>Nie zmieniaj rekordów MX. Od nich zależy Twoja poczta.</li>
              <li>Poczekaj, aż domena zacznie działać. Zwykle trwa to do godziny, czasem do dwóch dni. Ta strona pokaże, co dalej.</li>
              <li>
                Przed startem sprzedaży włącz w Vercel plan Pro, bo darmowy nie pozwala prowadzić sklepu. Koszt i korzyści są na stronie{' '}
                <Link className={link} href="/praca/inwestycje">
                  Inwestycje
                </Link>
                .
              </li>
            </ol>
            <dl className="mt-5 grid max-w-[62ch] gap-3 sm:grid-cols-2">
              <div className="rounded-[var(--radius-panel)] bg-surface p-4">
                <dt className="text-sm text-ink-soft">Rekord A, pole „Host” puste</dt>
                <dd className="mt-1 font-medium break-all">{STORE_DNS.a}</dd>
              </div>
              <div className="rounded-[var(--radius-panel)] bg-surface p-4">
                <dt className="text-sm text-ink-soft">Rekord CNAME, pole „Host”: www</dt>
                <dd className="mt-1 font-medium break-all">{STORE_DNS.cname}</dd>
              </div>
            </dl>
          </>
        )}
      </Step>

      <section aria-labelledby="start" className="mt-10 border-t border-line pt-8">
        <h2 className="display-4 mb-3" id="start">
          {live ? 'Sprzedaż' : 'Start'}
        </h2>
        {!live && problems.length > 0 && (
          <p className="mb-5 max-w-[62ch] text-ink-soft">
            Przycisk włączy się, gdy uzupełnisz to, co wyżej.
            {other.map((item) => (
              <span key={item.id}>
                {' '}
                <Link className={link} href={item.href}>
                  {item.label}
                </Link>
                : {item.hint}
              </span>
            ))}
          </p>
        )}
        {!live && problems.length === 0 && domain.state !== 'ready' && <p className="mb-5 max-w-[62ch] text-ink-soft">Najlepiej najpierw podłącz domenę, żeby klienci od razu poznali właściwy adres.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <LaunchButton examples={examples.docs.length} live={live} ready={problems.length === 0} />
          <ButtonLink href="/" size="lg" target="_blank" variant="secondary">
            Zobacz sklep
          </ButtonLink>
        </div>
      </section>
    </>
  )
}
