import type { Payload } from 'payload'

import Link from 'next/link'

import { ORDER_STATUSES, PAYMENT_STATUSES, labelOf } from '@/lib/constants'
import { blockingProblems, getLaunchChecklist } from '@/lib/launch'
import { formatPLN } from '@/lib/money'
import { addDays, today } from '@/lib/production/days'
import { missingForSale } from '@/lib/productInfo'
import { loadVisits } from '@/lib/report'

import './dashboard.css'

/**
 * Pulpit panelu: stan sklepu, lista kontrolna przed startem i ostatnie zamówienia.
 */
export default async function BeforeDashboard({ payload }: { payload: Payload }) {
  const day = today()
  const [settings, checklist, recentOrders, newOrders, openMessages, pendingReviews, newWithdrawals, drafts, daysToApprove, employees, uncheckedCards, visits] = await Promise.all([
    payload.findGlobal({ slug: 'settings', depth: 0 }),
    getLaunchChecklist(payload),
    payload.find({ collection: 'orders', limit: 5, sort: '-createdAt', depth: 0 }),
    payload.count({ collection: 'orders', where: { status: { equals: 'new' } } }),
    payload.count({ collection: 'messages', where: { handled: { not_equals: true } } }),
    payload.count({ collection: 'reviews', where: { status: { equals: 'pending' } } }),
    payload.count({ collection: 'withdrawals', where: { status: { equals: 'new' } } }),
    payload.find({
      collection: 'products',
      where: { _status: { equals: 'draft' } },
      depth: 0,
      limit: 100,
      sort: 'sortOrder',
      select: { title: true, price: true, dimensions: true, variants: true },
    }),
    payload.count({ collection: 'work-days', where: { status: { equals: 'submitted' } } }),
    payload.count({ collection: 'employees' }),
    payload.count({ collection: 'workshop-cards', where: { verified: { not_equals: true } } }),
    loadVisits(payload, addDays(day, -6), day),
  ])

  const isLive = settings.storeStatus === 'live'
  const problems = blockingProblems(checklist)
  const doneCount = checklist.filter((item) => item.done).length
  // Szkice, którym czegoś brakuje do sprzedaży; kompletne, celowo ukryte produkty nie są tu potrzebne.
  const unfinished = drafts.docs.map((product) => ({ ...product, missing: missingForSale(product) })).filter((product) => product.missing.length > 0)
  const dateFormat = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium', timeStyle: 'short' })

  return (
    <div className="ryd-dash">
      <header className="ryd-dash__header">
        <div>
          <h2 className="ryd-dash__title">{settings.storeName || 'VELURO'} — panel sklepu</h2>
          <p className="ryd-dash__lead">
            {isLive
              ? 'Sklep jest uruchomiony i przyjmuje zamówienia.'
              : problems.length > 0
                ? `Sklep działa w trybie testowym. Do uruchomienia zostało: ${problems.length} z ${
                    checklist.filter((item) => item.blocking).length
                  } obowiązkowych punktów.`
                : 'Wszystko gotowe. Uruchom sklep na stronie Uruchomienie.'}
          </p>
        </div>
        <span className={`ryd-dash__status ${isLive ? 'is-live' : 'is-preparing'}`}>
          {isLive ? 'Sprzedaż włączona' : 'Tryb testowy'}
        </span>
      </header>

      <div className="ryd-dash__stats">
        <Link className="ryd-dash__stat" href="/admin/collections/orders?where[status][equals]=new">
          <span className="ryd-dash__stat-value">{newOrders.totalDocs}</span>
          <span className="ryd-dash__stat-label">nowe zamówienia</span>
        </Link>
        <Link className="ryd-dash__stat" href="/admin/collections/messages">
          <span className="ryd-dash__stat-value">{openMessages.totalDocs}</span>
          <span className="ryd-dash__stat-label">wiadomości do obsłużenia</span>
        </Link>
        <Link className="ryd-dash__stat" href="/admin/collections/reviews?where[status][equals]=pending">
          <span className="ryd-dash__stat-value">{pendingReviews.totalDocs}</span>
          <span className="ryd-dash__stat-label">opinie do sprawdzenia</span>
        </Link>
        <Link className="ryd-dash__stat" href="/admin/collections/withdrawals?where[status][equals]=new">
          <span className="ryd-dash__stat-value">{newWithdrawals.totalDocs}</span>
          <span className="ryd-dash__stat-label">nowe odstąpienia od umowy</span>
        </Link>
        <Link className="ryd-dash__stat" href="/praca/zatwierdzanie" prefetch={false}>
          <span className="ryd-dash__stat-value">{daysToApprove.totalDocs}</span>
          <span className="ryd-dash__stat-label">dni pracy do zatwierdzenia</span>
        </Link>
        <Link className="ryd-dash__stat" href="/" target="_blank">
          <span className="ryd-dash__stat-value">↗</span>
          <span className="ryd-dash__stat-label">zobacz sklep</span>
        </Link>
      </div>

      {!isLive && (
        <section className="ryd-dash__card">
          <h3 className="ryd-dash__card-title">
            Lista kontrolna przed startem
            <span className="ryd-dash__count">
              {doneCount} / {checklist.length}
            </span>
          </h3>
          <p className="ryd-dash__hint">
            <Link href="/praca/uruchomienie" prefetch={false}>
              Wszystko zrobisz na jednej stronie: Uruchomienie sklepu
            </Link>
          </p>
          <ul className="ryd-dash__list">
            {checklist.map((item) => (
              <li className={`ryd-dash__item ${item.done ? 'is-done' : ''}`} key={item.id}>
                <span aria-hidden="true" className="ryd-dash__check">
                  {item.done ? '✓' : ''}
                </span>
                <div className="ryd-dash__item-body">
                  <Link className="ryd-dash__item-label" href={item.href}>
                    {item.label}
                    {!item.blocking && <span className="ryd-dash__optional">zalecane</span>}
                  </Link>
                  {!item.done && <p className="ryd-dash__hint">{item.hint}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {unfinished.length > 0 && (
        <section className="ryd-dash__card">
          <h3 className="ryd-dash__card-title">
            Meble do uzupełnienia
            <span className="ryd-dash__count">{unfinished.length}</span>
          </h3>
          <ul className="ryd-dash__list">
            {unfinished.map((product) => (
              <li className="ryd-dash__item" key={product.id}>
                <span aria-hidden="true" className="ryd-dash__check" />
                <div className="ryd-dash__item-body">
                  <Link className="ryd-dash__item-label" href={`/admin/collections/products/${product.id}`}>
                    {product.title}
                  </Link>
                  <p className="ryd-dash__hint">Brakuje: {product.missing.join(', ')}. Uzupełnij i kliknij „Opublikuj zmiany”.</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="ryd-dash__card">
        <h3 className="ryd-dash__card-title">Produkcja i terminy</h3>
        <ul className="ryd-dash__list">
          <li className="ryd-dash__item">
            <div className="ryd-dash__item-body">
              <Link className="ryd-dash__item-label" href="/praca/kalendarz" prefetch={false}>
                Kalendarz zamówień
              </Link>
              <p className="ryd-dash__hint">Dni wysyłki wszystkich zamówień w toku. Możesz go też dodać do kalendarza w telefonie.</p>
            </div>
          </li>
          <li className="ryd-dash__item">
            <div className="ryd-dash__item-body">
              <Link className="ryd-dash__item-label" href={employees.totalDocs === 0 ? '/admin/collections/employees/create' : '/praca/zatwierdzanie'} prefetch={false}>
                {employees.totalDocs === 0 ? 'Dodaj pierwszego pracownika' : 'Dni pracy pracowników'}
              </Link>
              <p className="ryd-dash__hint">Pracownicy logują się na stronie /praca i wpisują wykonane elementy. Ty zatwierdzasz dzień i widzisz rozliczenie miesiąca.</p>
            </div>
          </li>
          <li className="ryd-dash__item">
            <div className="ryd-dash__item-body">
              <Link className="ryd-dash__item-label" href="/praca/biuro" prefetch={false}>
                Biuro: wypłaty, faktury, raport miesiąca
              </Link>
              <p className="ryd-dash__hint">Lista rzeczy do zamknięcia do 10. dnia każdego miesiąca i zgłoszenia anonimowe.</p>
            </div>
          </li>
          <li className="ryd-dash__item">
            <div className="ryd-dash__item-body">
              <Link className="ryd-dash__item-label" href="/admin/collections/workshop-cards" prefetch={false}>
                Karty warsztatowe
              </Link>
              <p className="ryd-dash__hint">
                {uncheckedCards.totalDocs > 0
                  ? `Do sprawdzenia: ${uncheckedCards.totalDocs}. Popraw elementy i wymiary, a potem zaznacz „Wymiary sprawdzone”.`
                  : 'Wszystkie wymiary są sprawdzone.'}
              </p>
            </div>
          </li>
        </ul>
      </section>

      <section className="ryd-dash__card">
        <h3 className="ryd-dash__card-title">
          Wejścia do sklepu z ostatnich 7 dni
          <span className="ryd-dash__count">{visits.visits}</span>
        </h3>
        {visits.sources.length === 0 ? (
          <p className="ryd-dash__empty">Nie ma jeszcze wejść. Twoje nie są liczone, jeśli w tej samej przeglądarce masz otwarty panel.</p>
        ) : (
          <table className="ryd-dash__table">
            <thead>
              <tr>
                <th>Skąd przyszli goście</th>
                <th className="is-number">Wejścia</th>
              </tr>
            </thead>
            <tbody>
              {visits.sources.map((source) => (
                <tr key={source.name}>
                  <td>{source.name}</td>
                  <td className="is-number">{source.visits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="ryd-dash__card">
        <h3 className="ryd-dash__card-title">Ostatnie zamówienia</h3>
        {recentOrders.docs.length === 0 ? (
          <p className="ryd-dash__empty">
            Nie ma jeszcze zamówień. Złóż zamówienie testowe w sklepie, żeby zobaczyć, jak wygląda cały proces.
          </p>
        ) : (
          <table className="ryd-dash__table">
            <thead>
              <tr>
                <th>Numer</th>
                <th>Data</th>
                <th>Klient</th>
                <th>Status</th>
                <th>Płatność</th>
                <th className="is-number">Kwota</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.docs.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link href={`/admin/collections/orders/${order.id}`}>{order.orderNumber}</Link>
                    {order.isTest && <span className="ryd-dash__optional">test</span>}
                  </td>
                  <td>{dateFormat.format(new Date(order.createdAt))}</td>
                  <td>{order.customerName}</td>
                  <td>{labelOf(ORDER_STATUSES, order.status)}</td>
                  <td>{labelOf(PAYMENT_STATUSES, order.paymentStatus)}</td>
                  <td className="is-number">{formatPLN(order.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
