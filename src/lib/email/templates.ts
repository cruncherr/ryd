import { CUSTOM_MADE_NOTE, labelOf, LEGAL_SLUGS, PAYMENT_METHODS, WITHDRAWAL_LABEL, WITHDRAWAL_PATH } from '@/lib/constants'
import { formatPLN } from '@/lib/money'
import {
  addressLines,
  customerFullName,
  formatOrderDateTime,
  invoiceLines,
  orderItemImage,
  sellerLine,
  shippingLabel,
  transferDetails,
} from '@/lib/orders/view'
import { formatPhone } from '@/lib/validation'
import { isReturnable } from '@/lib/withdrawal/items'
import { orderedSize } from '@/lib/productInfo'
import type { Message, Order, Setting } from '@/payload-types'

import {
  button,
  divider,
  escapeHtml,
  escapeMultiline,
  heading,
  itemsTable,
  keyValues,
  link,
  panel,
  paragraph,
  renderLayout,
  subheading,
  totalsTable,
  type EmailItem,
} from './layout'

/**
 * Treść wiadomości wysyłanych przez sklep. Każda funkcja przyjmuje gotowe dane
 * i zwraca temat oraz dwie wersje treści: ozdobną (HTML) i zwykły tekst.
 */

export type EmailContent = {
  subject: string
  html: string
  text: string
}

export type EmailContext = {
  settings: Setting
  /** Publiczny adres sklepu, bez ukośnika na końcu. */
  siteUrl: string
}

const storeNameOf = (settings: Setting): string => settings.storeName?.trim() || 'VELURO'

const absolute = (siteUrl: string, path: string | null): string | null => {
  if (!path) return null
  return /^https?:\/\//.test(path) ? path : `${siteUrl}${path.startsWith('/') ? path : `/${path}`}`
}

export function orderPageUrl(order: Pick<Order, 'accessToken'>, siteUrl: string): string {
  return `${siteUrl}/zamowienie/potwierdzenie/${order.accessToken ?? ''}`
}

/** Funkcja odstąpienia od umowy z danymi tego zamówienia. */
function withdrawalUrl(order: Pick<Order, 'accessToken'>, siteUrl: string): string {
  return `${siteUrl}${WITHDRAWAL_PATH}?zamowienie=${order.accessToken ?? ''}`
}

/** Odnośnik do odstąpienia — tylko gdy w zamówieniu jest mebel, który można zwrócić. */
function withdrawalLink(order: Pick<Order, 'accessToken' | 'items'>, siteUrl: string): Array<[string, string]> {
  return order.items.some(isReturnable) ? [[WITHDRAWAL_LABEL, withdrawalUrl(order, siteUrl)]] : []
}

function emailItems(order: Order, siteUrl: string): EmailItem[] {
  return order.items.map((item) => ({
    title: item.title,
    details: [item.variantName, item.customMade ? CUSTOM_MADE_NOTE.toLowerCase() : '', orderedSize(item), `${item.quantity} × ${formatPLN(item.unitPrice)}`].filter(Boolean).join(' · '),
    amount: formatPLN(item.lineTotal),
    imageUrl: absolute(siteUrl, orderItemImage(item)),
  }))
}

function totalsRows(order: Order): Array<[string, string]> {
  const rows: Array<[string, string]> = [
    ['Produkty', formatPLN(order.subtotal)],
    ...(order.discountTotal ? [[order.discountLabel || 'Rabat', formatPLN(-order.discountTotal)] as [string, string]] : []),
    [shippingLabel(order.shippingMethodName), order.shippingCost > 0 ? formatPLN(order.shippingCost) : 'bezpłatnie'],
  ]
  if (order.paymentFee && order.paymentFee > 0) rows.push(['Płatność przy odbiorze', formatPLN(order.paymentFee)])
  return rows
}

function itemsText(order: Order): string {
  return order.items
    .map((item) => {
      const name = [item.title, item.variantName, item.customMade ? CUSTOM_MADE_NOTE.toLowerCase() : '', orderedSize(item)].filter(Boolean).join(', ')
      return `- ${name} — ${item.quantity} × ${formatPLN(item.unitPrice)} = ${formatPLN(item.lineTotal)}`
    })
    .join('\n')
}

function totalsText(order: Order): string {
  return [...totalsRows(order).map(([label, amount]) => `${label}: ${amount}`), `Razem do zapłaty: ${formatPLN(order.total)}`].join('\n')
}

function customerFooter({ settings, siteUrl }: EmailContext): string[] {
  const contact = [settings.contact?.email, formatPhone(settings.contact?.phone)].filter(Boolean).join(' · ')
  return [
    sellerLine(settings),
    contact,
    `Otrzymujesz tę wiadomość, ponieważ w sklepie ${storeNameOf(settings)} (${siteUrl.replace(/^https?:\/\//, '')}) złożono zamówienie z użyciem tego adresu e-mail.`,
  ]
}

const testNoticeHtml = panel(
  '<strong>To jest zamówienie testowe.</strong> Sklep działa w trybie przygotowania — zamówienie nie zostanie zrealizowane.',
  { tone: 'notice' },
)

const testNoticeText = 'UWAGA: to jest zamówienie testowe. Sklep działa w trybie przygotowania — zamówienie nie zostanie zrealizowane.\n\n'

/* ---------- Potwierdzenie zamówienia dla klienta ---------- */

function paymentBlock(order: Order, context: EmailContext): { html: string; text: string } {
  const { settings, siteUrl } = context
  const total = formatPLN(order.total)

  if (order.paymentMethod === 'transfer') {
    const details = transferDetails(order, settings)
    if (!details) {
      const line = 'Dane do przelewu prześlemy w osobnej wiadomości.'
      return { html: subheading('Płatność przelewem') + paragraph(escapeHtml(line)), text: `PŁATNOŚĆ PRZELEWEM\n${line}` }
    }
    const rows: Array<[string, string]> = [
      ['Odbiorca', escapeHtml(details.recipient)],
      ['Numer rachunku', escapeHtml(details.account)],
      ['Bank', escapeHtml(details.bank)],
      ['Tytuł przelewu', escapeHtml(details.title)],
      ['Kwota', escapeHtml(total)],
    ]
    const note = 'Realizację zamówienia rozpoczniemy po zaksięgowaniu wpłaty.'
    return {
      html: subheading('Dane do przelewu') + panel(keyValues(rows)) + paragraph(escapeHtml(note), { soft: true }),
      text: [
        'DANE DO PRZELEWU',
        `Odbiorca: ${details.recipient}`,
        `Numer rachunku: ${details.account}`,
        details.bank ? `Bank: ${details.bank}` : '',
        `Tytuł przelewu: ${details.title}`,
        `Kwota: ${total}`,
        note,
      ]
        .filter(Boolean)
        .join('\n'),
    }
  }

  if (order.paymentMethod === 'cod') {
    const line = `Za zamówienie zapłacisz przy odbiorze — przygotuj ${total}.`
    return { html: subheading('Płatność przy odbiorze') + paragraph(escapeHtml(line)), text: `PŁATNOŚĆ PRZY ODBIORZE\n${line}` }
  }

  if (order.paymentStatus === 'paid') {
    const line = `Płatność online w kwocie ${total} została zaksięgowana. Dziękujemy!`
    return { html: subheading('Płatność online') + paragraph(escapeHtml(line)), text: `PŁATNOŚĆ ONLINE\n${line}` }
  }

  const url = orderPageUrl(order, siteUrl)
  const line = `Czekamy na potwierdzenie płatności online w kwocie ${total}. Jeśli płatność nie została dokończona, możesz ją wykonać w dowolnej chwili na stronie zamówienia.`
  return {
    html: subheading('Płatność online') + paragraph(escapeHtml(line)) + button('Zapłać online', url),
    text: `PŁATNOŚĆ ONLINE\n${line}\n${url}`,
  }
}

export type LegalAttachment = { title: string; slug: string }

export function orderConfirmationEmail(order: Order, context: EmailContext, attachments: LegalAttachment[] = []): EmailContent {
  const { settings, siteUrl } = context
  const storeName = storeNameOf(settings)
  const subject = `${order.isTest ? '[TEST] ' : ''}Potwierdzenie zamówienia ${order.orderNumber} — ${storeName}`
  const url = orderPageUrl(order, siteUrl)
  const payment = paymentBlock(order, context)
  const invoice = invoiceLines(order)
  const phone = formatPhone(order.phone)

  const intro = `Przyjęliśmy Twoje zamówienie nr ${order.orderNumber} z dnia ${formatOrderDateTime(order.createdAt)}. Poniżej znajdziesz jego podsumowanie — zachowaj tę wiadomość.`
  const contactLine = [settings.contact?.email, formatPhone(settings.contact?.phone)].filter(Boolean).join(' lub ')
  const help = contactLine
    ? `Masz pytania? Odpowiedz na tę wiadomość albo skontaktuj się z nami: ${contactLine}.`
    : 'Masz pytania? Odpowiedz na tę wiadomość.'

  const legalLinks: Array<[string, string]> = [
    ['Regulamin sklepu', `${siteUrl}/${LEGAL_SLUGS.terms}`],
    ['Zwroty i reklamacje', `${siteUrl}/${LEGAL_SLUGS.returns}`],
    ...withdrawalLink(order, siteUrl),
  ]
  const attachmentNote =
    attachments.length > 0
      ? `W załączniku znajdziesz: ${attachments.map((item) => item.title).join(', ')} — w brzmieniu z dnia zamówienia.`
      : ''

  const content = [
    order.isTest ? testNoticeHtml : '',
    heading('Dziękujemy za zamówienie'),
    paragraph(escapeHtml(intro)),
    payment.html,
    subheading('Zamówione produkty'),
    itemsTable(emailItems(order, siteUrl)),
    totalsTable(totalsRows(order), ['Razem do zapłaty', formatPLN(order.total)]),
    settings.priceNote ? paragraph(escapeHtml(settings.priceNote), { soft: true }) : '',
    subheading('Dostawa'),
    paragraph(
      [
        `<strong>${escapeHtml(customerFullName(order))}</strong>`,
        ...addressLines(order).map((line) => escapeHtml(line)),
        phone ? `tel. ${escapeHtml(phone)}` : '',
      ]
        .filter(Boolean)
        .join('<br>'),
    ),
    paragraph(escapeHtml(order.shippingMethodName), { soft: true }),
    invoice.length > 0 ? subheading('Dane do faktury') + paragraph(invoice.map((line) => escapeHtml(line)).join('<br>')) : '',
    order.customerNote ? subheading('Twoje uwagi') + paragraph(escapeMultiline(order.customerNote)) : '',
    button('Zobacz zamówienie', url),
    divider(),
    paragraph(escapeHtml(help), { soft: true }),
    paragraph(
      `${legalLinks.map(([label, href]) => link(label, href)).join(' · ')}${attachmentNote ? `<br>${escapeHtml(attachmentNote)}` : ''}`,
      { soft: true },
    ),
  ].join('\n')

  const text = [
    order.isTest ? testNoticeText.trim() : '',
    'Dziękujemy za zamówienie!',
    intro,
    payment.text,
    `ZAMÓWIONE PRODUKTY\n${itemsText(order)}`,
    totalsText(order),
    settings.priceNote ?? '',
    ['DOSTAWA', customerFullName(order), ...addressLines(order), phone ? `tel. ${phone}` : '', order.shippingMethodName].filter(Boolean).join('\n'),
    invoice.length > 0 ? `DANE DO FAKTURY\n${invoice.join('\n')}` : '',
    order.customerNote ? `TWOJE UWAGI\n${order.customerNote}` : '',
    `Zobacz zamówienie: ${url}`,
    help,
    legalLinks.map(([label, href]) => `${label}: ${href}`).join('\n'),
    attachmentNote,
    customerFooter(context).filter(Boolean).join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n')

  return {
    subject,
    html: renderLayout({
      subject,
      preheader: `Zamówienie ${order.orderNumber} · ${formatPLN(order.total)} · ${labelOf(PAYMENT_METHODS, order.paymentMethod)}`,
      storeName,
      siteUrl,
      content,
      footerLines: customerFooter(context),
    }),
    text,
  }
}

/* ---------- Powiadomienie dla sprzedawcy ---------- */

export function ownerNotificationEmail(order: Order, context: EmailContext): EmailContent {
  const { settings, siteUrl } = context
  const storeName = storeNameOf(settings)
  const subject = `${order.isTest ? '[TEST] ' : ''}Nowe zamówienie ${order.orderNumber} — ${formatPLN(order.total)}`
  const adminUrl = `${siteUrl}/admin/collections/orders/${order.id}`
  const invoice = invoiceLines(order)
  const phone = formatPhone(order.phone)
  const paymentLabel = labelOf(PAYMENT_METHODS, order.paymentMethod)

  const customerRows: Array<[string, string]> = [
    ['Klient', escapeHtml(customerFullName(order))],
    ['E-mail', link(order.email, `mailto:${order.email}`)],
    ['Telefon', phone ? link(phone, `tel:${order.phone}`) : ''],
    ['Adres dostawy', addressLines(order).map((line) => escapeHtml(line)).join('<br>')],
    ['Dostawa', escapeHtml(order.shippingMethodName)],
    ['Płatność', escapeHtml(paymentLabel)],
    ['Faktura', invoice.map((line) => escapeHtml(line)).join('<br>')],
  ]

  const content = [
    order.isTest ? testNoticeHtml : '',
    heading(`Nowe zamówienie ${order.orderNumber}`),
    paragraph(escapeHtml(`Złożone ${formatOrderDateTime(order.createdAt)}. Wartość: ${formatPLN(order.total)}.`)),
    button('Otwórz zamówienie w panelu', adminUrl),
    subheading('Klient'),
    keyValues(customerRows),
    order.customerNote ? subheading('Uwagi klienta') + panel(escapeMultiline(order.customerNote)) : '',
    subheading('Produkty'),
    itemsTable(emailItems(order, siteUrl)),
    totalsTable(totalsRows(order), ['Razem', formatPLN(order.total)]),
  ].join('\n')

  const text = [
    order.isTest ? testNoticeText.trim() : '',
    `Nowe zamówienie ${order.orderNumber}`,
    `Złożone ${formatOrderDateTime(order.createdAt)}. Wartość: ${formatPLN(order.total)}.`,
    `Panel: ${adminUrl}`,
    [
      'KLIENT',
      customerFullName(order),
      order.email,
      phone,
      ...addressLines(order),
      shippingLabel(order.shippingMethodName),
      `Płatność: ${paymentLabel}`,
      invoice.length > 0 ? `Faktura: ${invoice.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    order.customerNote ? `UWAGI KLIENTA\n${order.customerNote}` : '',
    `PRODUKTY\n${itemsText(order)}`,
    totalsText(order),
  ]
    .filter(Boolean)
    .join('\n\n')

  return {
    subject,
    html: renderLayout({
      subject,
      preheader: `${customerFullName(order)} · ${order.shippingAddress.city} · ${paymentLabel}`,
      storeName,
      siteUrl,
      content,
      footerLines: [`Powiadomienie ze sklepu ${storeName}. Odpowiedź na tę wiadomość trafi bezpośrednio do klienta.`],
    }),
    text,
  }
}

/* ---------- Płatność zaksięgowana ---------- */

export function paymentReceivedEmail(order: Order, context: EmailContext): EmailContent {
  const { settings, siteUrl } = context
  const storeName = storeNameOf(settings)
  const subject = `${order.isTest ? '[TEST] ' : ''}Płatność za zamówienie ${order.orderNumber} zaksięgowana`
  const url = orderPageUrl(order, siteUrl)
  const intro = `Otrzymaliśmy płatność w kwocie ${formatPLN(order.total)} za zamówienie nr ${order.orderNumber}. Dziękujemy — przystępujemy do realizacji.`
  const next = 'Gdy zamówienie będzie gotowe do wysyłki, damy Ci znać osobną wiadomością.'

  const content = [
    order.isTest ? testNoticeHtml : '',
    heading('Płatność zaksięgowana'),
    paragraph(escapeHtml(intro)),
    paragraph(escapeHtml(next), { soft: true }),
    button('Zobacz zamówienie', url),
  ].join('\n')

  return {
    subject,
    html: renderLayout({
      subject,
      preheader: `Zamówienie ${order.orderNumber} · ${formatPLN(order.total)}`,
      storeName,
      siteUrl,
      content,
      footerLines: customerFooter(context),
    }),
    text: [
      order.isTest ? testNoticeText.trim() : '',
      'Płatność zaksięgowana',
      intro,
      next,
      `Zobacz zamówienie: ${url}`,
      customerFooter(context).filter(Boolean).join('\n'),
    ]
      .filter(Boolean)
      .join('\n\n'),
  }
}

/* ---------- Zamówienie wysłane ---------- */

/** Dopuszczamy wyłącznie zwykłe adresy stron — nic innego nie trafi do odnośnika w e-mailu. */
export function safeTrackingUrl(value: string | null | undefined): string | null {
  const candidate = value?.trim()
  if (!candidate) return null
  try {
    const url = new URL(candidate)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  } catch {
    return null
  }
}

export function shippedEmail(order: Order, context: EmailContext): EmailContent {
  const { settings, siteUrl } = context
  const storeName = storeNameOf(settings)
  const subject = `${order.isTest ? '[TEST] ' : ''}Zamówienie ${order.orderNumber} jest w drodze`
  const url = orderPageUrl(order, siteUrl)
  const trackingUrl = safeTrackingUrl(order.trackingUrl)
  const trackingNumber = order.trackingNumber?.trim() || ''
  const phone = formatPhone(order.phone)

  const intro = `Twoje zamówienie nr ${order.orderNumber} jest już w drodze. Sposób dostawy: ${order.shippingMethodName}.`
  const callNote = phone
    ? `Przewoźnik skontaktuje się z Tobą pod numerem ${phone}, aby umówić termin dostawy.`
    : 'Przewoźnik skontaktuje się z Tobą, aby umówić termin dostawy.'
  const checkNote =
    'Przy odbiorze sprawdź, proszę, stan opakowania i mebla w obecności dostawcy. Gdyby coś było nie tak — spisz protokół i daj nam znać, zajmiemy się resztą.'

  const content = [
    order.isTest ? testNoticeHtml : '',
    heading('Twoje zamówienie jest w drodze'),
    paragraph(escapeHtml(intro)),
    trackingNumber ? panel(keyValues([['Numer przesyłki', escapeHtml(trackingNumber)]])) : '',
    trackingUrl ? button('Śledź przesyłkę', trackingUrl) : '',
    paragraph(escapeHtml(callNote)),
    subheading('Adres dostawy'),
    paragraph([`<strong>${escapeHtml(customerFullName(order))}</strong>`, ...addressLines(order).map((line) => escapeHtml(line))].join('<br>')),
    divider(),
    paragraph(escapeHtml(checkNote), { soft: true }),
    paragraph(
      [['Zobacz zamówienie', url] as [string, string], ...withdrawalLink(order, siteUrl)].map(([label, href]) => link(label, href)).join(' · '),
      { soft: true },
    ),
  ].join('\n')

  return {
    subject,
    html: renderLayout({
      subject,
      preheader: trackingNumber ? `Numer przesyłki: ${trackingNumber}` : order.shippingMethodName,
      storeName,
      siteUrl,
      content,
      footerLines: customerFooter(context),
    }),
    text: [
      order.isTest ? testNoticeText.trim() : '',
      'Twoje zamówienie jest w drodze',
      intro,
      trackingNumber ? `Numer przesyłki: ${trackingNumber}` : '',
      trackingUrl ? `Śledzenie przesyłki: ${trackingUrl}` : '',
      callNote,
      ['ADRES DOSTAWY', customerFullName(order), ...addressLines(order)].join('\n'),
      checkNote,
      [`Zobacz zamówienie: ${url}`, ...withdrawalLink(order, siteUrl).map(([label, href]) => `${label}: ${href}`)].join('\n'),
      customerFooter(context).filter(Boolean).join('\n'),
    ]
      .filter(Boolean)
      .join('\n\n'),
  }
}

/* ---------- Wiadomość z formularza kontaktowego (dla sprzedawcy) ---------- */

export function contactMessageEmail(
  message: Pick<Message, 'name' | 'email' | 'phone' | 'message' | 'source'> & { id?: number; kind?: Message['kind'] | null },
  context: EmailContext,
): EmailContent {
  const { settings, siteUrl } = context
  const storeName = storeNameOf(settings)
  const isSamples = message.kind === 'samples'
  const isSignup = message.kind === 'waitlist'
  const subject = isSamples
    ? `Zamówienie próbek tkanin: ${message.name}`
    : isSignup
      ? `${message.source === 'Newsletter' ? 'Zapis do newslettera' : 'Prośba o powiadomienie'}: ${message.name}`
      : `Wiadomość ze sklepu od: ${message.name}`
  const title = isSamples
    ? 'Nowe zamówienie próbek tkanin'
    : isSignup
      ? message.source === 'Newsletter'
        ? 'Nowy zapis do newslettera'
        : 'Prośba o powiadomienie o dostępności'
      : 'Nowa wiadomość ze sklepu'
  const phone = formatPhone(message.phone)
  const adminUrl = message.id ? `${siteUrl}/admin/collections/messages/${message.id}` : `${siteUrl}/admin/collections/messages`

  const content = [
    heading(title),
    keyValues([
      ['Od', escapeHtml(message.name)],
      ['E-mail', link(message.email, `mailto:${message.email}`)],
      ['Telefon', phone ? link(phone, `tel:${message.phone}`) : ''],
      ['Dotyczy', escapeHtml(message.source ?? '')],
    ]),
    subheading(isSamples ? 'Próbki i adres' : isSignup ? 'Zgłoszenie' : 'Treść'),
    panel(escapeMultiline(message.message)),
    button('Otwórz w panelu', adminUrl),
  ].join('\n')

  return {
    subject,
    html: renderLayout({
      subject,
      preheader: message.message.slice(0, 120),
      storeName,
      siteUrl,
      content,
      footerLines: [`Wiadomość z formularza kontaktowego sklepu ${storeName}. Odpowiedź trafi bezpośrednio do nadawcy.`],
    }),
    text: [
      title,
      [`Od: ${message.name}`, `E-mail: ${message.email}`, phone ? `Telefon: ${phone}` : '', message.source ? `Dotyczy: ${message.source}` : '']
        .filter(Boolean)
        .join('\n'),
      message.message,
      `Panel: ${adminUrl}`,
    ].join('\n\n'),
  }
}

/* ---------- Opinie ---------- */

/** Prośba o opinię — gdy zamówienie zostało zrealizowane. Odnośnik prowadzi do formularza na stronie zamówienia. */
export function reviewRequestEmail(order: Order, context: EmailContext): EmailContent {
  const { settings, siteUrl } = context
  const storeName = storeNameOf(settings)
  const subject = `${order.isTest ? '[TEST] ' : ''}Jak oceniasz zamówienie ${order.orderNumber}?`
  const url = `${orderPageUrl(order, siteUrl)}#opinie`
  const titles = [...new Set(order.items.map((item) => item.title))]
  const intro =
    'Mamy nadzieję, że mebel dobrze się sprawdza. Napisz w kilku zdaniach, jak Ci się z niego korzysta — Twoja opinia pomoże innym w wyborze, a nam w pracy nad ofertą.'

  const content = [
    order.isTest ? testNoticeHtml : '',
    heading('Jak się sprawuje Twój mebel?'),
    paragraph(escapeHtml(intro)),
    panel(titles.map((title) => `<strong>${escapeHtml(title)}</strong>`).join('<br>')),
    button('Wystaw opinię', url),
    paragraph(escapeHtml('Opinia zajmie minutę. Publikujemy wszystkie opinie zgodne z regulaminem — pozytywne i krytyczne.'), { soft: true }),
  ].join('\n')

  return {
    subject,
    html: renderLayout({ subject, preheader: 'Twoja opinia pomoże innym w wyborze.', storeName, siteUrl, content, footerLines: customerFooter(context) }),
    text: [order.isTest ? testNoticeText.trim() : '', 'Jak się sprawuje Twój mebel?', intro, titles.join('\n'), `Wystaw opinię: ${url}`]
      .filter(Boolean)
      .join('\n\n'),
  }
}

/** Powiadomienie dla sklepu o nowej opinii do sprawdzenia. */
export function reviewNotificationEmail(
  review: { id: number; rating: number; title?: string | null; body: string; authorName: string },
  productTitle: string,
  context: EmailContext,
): EmailContent {
  const { settings, siteUrl } = context
  const storeName = storeNameOf(settings)
  const stars = `${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}`
  const subject = `Nowa opinia do sprawdzenia: ${stars} ${productTitle}`
  const adminUrl = `${siteUrl}/admin/collections/reviews/${review.id}`

  const content = [
    heading('Nowa opinia do sprawdzenia'),
    keyValues([
      ['Produkt', escapeHtml(productTitle)],
      ['Ocena', `${stars} (${review.rating}/5)`],
      ['Podpis', escapeHtml(review.authorName)],
      ['Tytuł', escapeHtml(review.title ?? '')],
    ]),
    subheading('Treść'),
    panel(escapeMultiline(review.body)),
    button('Otwórz w panelu', adminUrl),
    paragraph(escapeHtml('Opublikuj każdą opinię zgodną z regulaminem, także krytyczną. Odrzucaj tylko spam, obraźliwe treści albo dane osobowe.'), {
      soft: true,
    }),
  ].join('\n')

  return {
    subject,
    html: renderLayout({ subject, preheader: review.body.slice(0, 120), storeName, siteUrl, content, footerLines: [`Powiadomienie ze sklepu ${storeName}.`] }),
    text: [subject, `Podpis: ${review.authorName}`, review.title ?? '', review.body, `Panel: ${adminUrl}`].filter(Boolean).join('\n\n'),
  }
}

/** Odrzucona opinia: powód i droga odwołania (regulamin, zasady opinii). */
export function reviewRejectedEmail(
  review: { title?: string | null; body: string; rejectionReason?: string | null },
  productTitle: string,
  order: Order,
  context: EmailContext,
): EmailContent {
  const { settings, siteUrl } = context
  const storeName = storeNameOf(settings)
  const subject = `Twoja opinia o produkcie ${productTitle} nie została opublikowana`
  const reason = review.rejectionReason?.trim() || 'Opinia nie spełnia zasad opisanych w regulaminie.'
  const appeal =
    'Jeśli nie zgadzasz się z tą decyzją, odpowiedz na tę wiadomość w ciągu 14 dni i napisz dlaczego. Rozpatrzymy odwołanie w ciągu 14 dni. Możesz też poprosić o usunięcie opinii i wystawić nową.'

  return {
    subject,
    html: renderLayout({
      subject,
      preheader: reason.slice(0, 120),
      storeName,
      siteUrl,
      content: [
        heading('Nie opublikowaliśmy Twojej opinii'),
        paragraph(escapeHtml(`Dziękujemy za opinię o produkcie ${productTitle}. Nie możemy jej pokazać w sklepie z tego powodu:`)),
        panel(escapeMultiline(reason)),
        paragraph(escapeHtml('Ocena nie miała na to wpływu — publikujemy także krytyczne opinie.')),
        paragraph(escapeHtml(appeal)),
        paragraph(link('Regulamin sklepu', `${siteUrl}/${LEGAL_SLUGS.terms}`), { soft: true }),
        subheading('Twoja opinia'),
        paragraph(escapeMultiline([review.title, review.body].filter(Boolean).join('\n')), { soft: true }),
      ].join('\n'),
      footerLines: customerFooter(context),
    }),
    text: [subject, `Powód: ${reason}`, 'Ocena nie miała na to wpływu.', appeal, `Zamówienie: ${order.orderNumber}`, review.body].join('\n\n'),
  }
}

/* ---------- Odstąpienie od umowy ---------- */

type WithdrawalData = {
  id: number
  orderNumber: string
  name: string
  email: string
  items: string
  note?: string | null
  submittedAt: string
  /** W zamówieniu jest mebel szyty na zamówienie, którego prawo odstąpienia nie obejmuje. */
  hasCustomMade?: boolean
}

const withdrawalRows = (data: WithdrawalData): Array<[string, string]> => [
  ['Data i godzina', escapeHtml(formatOrderDateTime(data.submittedAt))],
  ['Zamówienie', escapeHtml(data.orderNumber)],
  ['Imię i nazwisko', escapeHtml(data.name)],
]

/** Potwierdzenie dla klienta: pełna treść oświadczenia z datą i godziną oraz dalsze kroki. */
export function withdrawalReceiptEmail(data: WithdrawalData, context: EmailContext): EmailContent {
  const { settings, siteUrl } = context
  const storeName = storeNameOf(settings)
  const subject = `Potwierdzenie otrzymania oświadczenia o odstąpieniu — zamówienie ${data.orderNumber}`
  const intro = 'Potwierdzamy, że dotarło do nas oświadczenie o odstąpieniu od umowy. Zachowaj tę wiadomość — jest dowodem jego złożenia.'
  const steps = [
    ...(data.hasCustomMade
      ? ['Prawo odstąpienia nie obejmuje mebli szytych na zamówienie w tkaninie z próbnika. Jeśli oświadczenie dotyczy takiego mebla, odpiszemy osobno.']
      : []),
    'Mebel odeślij lub przekaż nam w ciągu 14 dni od złożenia oświadczenia. Odpowiedz na tę wiadomość, a pomożemy zorganizować transport. Jeśli nie masz jeszcze mebla, nie musisz nic robić.',
    'Pieniądze, razem z kosztem najtańszej oferowanej dostawy, zwrócimy w ciągu 14 dni od otrzymania oświadczenia. Możemy poczekać ze zwrotem, aż mebel do nas wróci albo potwierdzisz jego nadanie.',
  ]
  return {
    subject,
    html: renderLayout({
      subject,
      preheader: intro,
      storeName,
      siteUrl,
      content: [
        heading('Otrzymaliśmy Twoje oświadczenie'),
        paragraph(escapeHtml(intro)),
        panel(keyValues(withdrawalRows(data))),
        subheading('Czego dotyczy'),
        paragraph(escapeMultiline(data.items)),
        data.note ? subheading('Uwagi') + paragraph(escapeMultiline(data.note)) : '',
        subheading('Co dalej'),
        ...steps.map((step) => paragraph(escapeHtml(step))),
        paragraph(link('Zasady zwrotów', `${siteUrl}/${LEGAL_SLUGS.returns}`), { soft: true }),
      ].join('\n'),
      footerLines: [sellerLine(settings), [settings.contact?.email, formatPhone(settings.contact?.phone)].filter(Boolean).join(' · ')],
    }),
    text: [
      'Otrzymaliśmy Twoje oświadczenie',
      intro,
      `Data i godzina: ${formatOrderDateTime(data.submittedAt)}\nZamówienie: ${data.orderNumber}\nImię i nazwisko: ${data.name}`,
      `CZEGO DOTYCZY\n${data.items}`,
      data.note ? `UWAGI\n${data.note}` : '',
      `CO DALEJ\n${steps.join('\n')}`,
    ]
      .filter(Boolean)
      .join('\n\n'),
  }
}

/** Powiadomienie dla sklepu o odstąpieniu. */
export function withdrawalNotificationEmail(data: WithdrawalData, matched: boolean, context: EmailContext): EmailContent {
  const { settings, siteUrl } = context
  const storeName = storeNameOf(settings)
  const subject = `Odstąpienie od umowy: zamówienie ${data.orderNumber}`
  const adminUrl = `${siteUrl}/admin/collections/withdrawals/${data.id}`
  const customNote = data.hasCustomMade
    ? ' Uwaga: w tym zamówieniu są meble szyte na zamówienie, których prawo odstąpienia nie obejmuje — sprawdź pozycje w panelu.'
    : ''
  const note = matched
    ? 'Masz 14 dni od daty zgłoszenia na zwrot pieniędzy. Możesz poczekać ze zwrotem, aż mebel wróci albo klient potwierdzi jego nadanie.' + customNote
    : 'Numer zamówienia i e-mail nie pasują do żadnego zamówienia w sklepie. Skontaktuj się z klientem i wskaż zamówienie w panelu.'
  return {
    subject,
    html: renderLayout({
      subject,
      preheader: `${data.name}, zamówienie ${data.orderNumber}`,
      storeName,
      siteUrl,
      content: [
        heading('Klient odstąpił od umowy'),
        keyValues([...withdrawalRows(data), ['E-mail', link(data.email, `mailto:${data.email}`)]]),
        subheading('Czego dotyczy'),
        panel(escapeMultiline(data.items)),
        data.note ? subheading('Uwagi klienta') + panel(escapeMultiline(data.note)) : '',
        paragraph(escapeHtml(note)),
        button('Otwórz w panelu', adminUrl),
      ].join('\n'),
      footerLines: [`Powiadomienie ze sklepu ${storeName}.`],
    }),
    text: [subject, `${data.name}, ${data.email}`, data.items, data.note ?? '', note, `Panel: ${adminUrl}`].filter(Boolean).join('\n\n'),
  }
}
