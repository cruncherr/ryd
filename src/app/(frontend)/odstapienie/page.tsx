import type { Metadata } from 'next'

import { WithdrawalForm, type WithdrawalOrder } from '@/components/withdrawal/WithdrawalForm'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { LEGAL_SLUGS, WITHDRAWAL_PATH } from '@/lib/constants'
import { findOrderByToken } from '@/lib/orders/find'
import { customerFullName } from '@/lib/orders/view'
import { getPayloadClient } from '@/lib/payload'
import { getSettings } from '@/lib/queries'
import { itemLabel } from '@/lib/withdrawal/items'

export async function generateMetadata({ searchParams }: PageProps<'/odstapienie'>): Promise<Metadata> {
  const { zamowienie } = await searchParams
  return {
    title: 'Odstąpienie od umowy',
    description: 'Odstąp od umowy w ciągu 14 dni od odebrania mebla. Bez podawania powodu i bez logowania.',
    alternates: { canonical: WITHDRAWAL_PATH },
    referrer: 'same-origin',
    // Adres z kluczem zamówienia pokazuje dane klienta — nie może trafić do wyszukiwarki.
    ...(zamowienie ? { robots: { index: false, follow: false } } : {}),
  }
}

/**
 * Funkcja odstąpienia od umowy (art. 11a dyrektywy 2011/83/UE): dostępna stale ze stopki, ze strony
 * zamówienia i z e-maili. Z odnośnika zamówienia dane są już wpisane.
 */
export default async function WithdrawalPage({ searchParams }: PageProps<'/odstapienie'>) {
  const { zamowienie } = await searchParams
  const token = Array.isArray(zamowienie) ? zamowienie[0] : zamowienie
  const [settings, found] = await Promise.all([
    getSettings(),
    token ? getPayloadClient().then((payload) => findOrderByToken(payload, token, 0)) : Promise.resolve(null),
  ])
  const order: WithdrawalOrder | null =
    found && token && found.status !== 'cancelled'
      ? { token, orderNumber: found.orderNumber, name: customerFullName(found), email: found.email, items: found.items.map(itemLabel) }
      : null
  const email = settings.contact?.email

  return (
    <div className="shell pt-8 pb-20 md:pt-12 md:pb-28">
      <Breadcrumbs items={[{ label: 'Strona główna', href: '/' }, { label: 'Odstąpienie od umowy' }]} />
      <div className="mt-8 grid gap-x-16 gap-y-12 md:mt-10 lg:grid-cols-12">
        <header className="lg:col-span-5">
          <h1 className="display-1 text-[clamp(2.5rem,1.5rem+3.6vw,4.5rem)]">Odstąpienie od&nbsp;umowy</h1>
          <p className="lead mt-5 max-w-[42ch]">Masz na to 14 dni od odebrania mebla. Nie musisz podawać powodu ani zakładać konta.</p>
          <p className="mt-6 max-w-[46ch] text-[0.9375rem] text-ink-soft">
            Prawo to przysługuje konsumentom i przedsiębiorcom na prawach konsumenta. Szczegóły, w tym koszt odesłania mebla, znajdziesz w{' '}
            <a className="underline underline-offset-2" href={`/${LEGAL_SLUGS.returns}`}>
              zasadach zwrotów
            </a>
            .{email ? ' Oświadczenie możesz też wysłać e-mailem na adres ' : ''}
            {email && (
              <a className="underline underline-offset-2" href={`mailto:${email}`}>
                {email}
              </a>
            )}
            {email ? '.' : ''}
          </p>
          <p className="mt-4 max-w-[46ch] text-[0.9375rem] text-ink-soft">
            Mebel jest uszkodzony albo niezgodny z zamówieniem? To{' '}
            <a className="underline underline-offset-2" href={`/${LEGAL_SLUGS.returns}`}>
              reklamacja
            </a>{' '}
            — wtedy transport organizujemy na nasz koszt.
          </p>
        </header>
        <div className="lg:col-span-7">
          <WithdrawalForm order={order} />
        </div>
      </div>
    </div>
  )
}
