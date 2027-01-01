import Link from 'next/link'

import { BRAND_NAME, isBrandName, Logo } from '@/components/brand/Logo'
import { categoryPath } from '@/lib/catalog'
import { paymentSummary } from '@/lib/payments/labels'
import { WITHDRAWAL_LABEL, WITHDRAWAL_PATH } from '@/lib/constants'
import { roomPath, roomsWithCategories } from '@/lib/rooms'
import { noOrphans } from '@/lib/typography'
import { formatPhone } from '@/lib/validation'
import type { Category, Setting, ShippingMethod } from '@/payload-types'

import { CookieSettingsButton } from './CookieSettingsButton'

type Props = {
  settings: Setting
  categories: Array<Pick<Category, 'id' | 'title' | 'slug' | 'rooms'>>
  /** Aktywne sposoby dostawy — płatność przy odbiorze pokazujemy, tylko gdy któryś na nią pozwala. */
  shippingMethods?: ShippingMethod[]
}

function FooterHeading({ children }: { children: string }) {
  return <h2 className="eyebrow mb-5">{children}</h2>
}

const linkClass = 'link-line text-[0.9375rem]'

export function Footer({ settings, categories, shippingMethods }: Props) {
  const storeName = settings.storeName || BRAND_NAME
  const { contact, social, company } = settings
  const socials = [
    { label: 'Instagram', url: social?.instagram },
    { label: 'Facebook', url: social?.facebook },
    { label: 'Pinterest', url: social?.pinterest },
  ].filter((item): item is { label: string; url: string } => Boolean(item.url))

  const rooms = roomsWithCategories(categories)
  const paymentLabels = paymentSummary(settings, shippingMethods)

  const shopLinks = [
    { label: 'Wszystkie produkty', href: '/sklep' },
    ...categories.map((category) => ({ label: category.title, href: categoryPath(category) })),
    ...rooms.map((room) => ({ label: room.label, href: roomPath(room.value) })),
    { label: 'Próbnik tkanin', href: '/tkaniny' },
    { label: 'Poradnik', href: '/poradnik' },
    { label: 'Ulubione', href: '/ulubione' },
  ]

  const hasAnalytics = Boolean(settings.analytics?.ga4Id || settings.analytics?.metaPixelId)
  const legalLine = [company?.legalName, company?.nip ? `NIP ${company.nip}` : null].filter(Boolean).join(' · ')

  return (
    <footer className="border-t border-line">
      <div className="shell grid gap-12 py-16 md:grid-cols-2 md:gap-10 md:py-20 lg:grid-cols-[1.2fr_1.7fr_1fr_0.9fr]">
        <div className="max-w-sm">
          <p className="text-[1.3125rem] leading-none font-semibold tracking-[0.2em] uppercase">
            <Logo className="block h-4 w-auto text-brand" name={storeName} />
            {isBrandName(storeName) && <span className="sr-only">{storeName}</span>}
          </p>
          {settings.footerText && <p className="mt-5 text-[0.9375rem] text-ink-soft">{noOrphans(settings.footerText)}</p>}
          {socials.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
              {socials.map((item) => (
                <li key={item.label}>
                  <a className={linkClass} href={item.url} rel="noopener noreferrer" target="_blank">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <nav aria-label="Sklep">
          <FooterHeading>Sklep</FooterHeading>
          {/* Przy wielu kategoriach lista dzieli się na dwie kolumny. */}
          <ul className={`grid gap-3 ${shopLinks.length > 7 ? 'grid-cols-2 gap-x-6' : ''}`}>
            {shopLinks.map((item) => (
              <li key={item.href}>
                <Link className={linkClass} href={item.href}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Informacje">
          <FooterHeading>Informacje</FooterHeading>
          <ul className="grid gap-3">
            {(settings.footerNav ?? []).map((item) => (
              <li key={`${item.label}-${item.url}`}>
                <Link className={linkClass} href={item.url}>
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link className={linkClass} href="/kontakt">
                Kontakt
              </Link>
            </li>
            {/* Stały odnośnik do funkcji odstąpienia od umowy — wymagany prawem, więc nie zależy od menu w panelu. */}
            <li>
              <Link className={linkClass} href={WITHDRAWAL_PATH}>
                {WITHDRAWAL_LABEL}
              </Link>
            </li>
          </ul>
        </nav>

        <div>
          <FooterHeading>Kontakt</FooterHeading>
          <ul className="grid gap-3 text-[0.9375rem]">
            {contact?.phone && (
              <li>
                <a className={linkClass} href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}>
                  {formatPhone(contact.phone) || contact.phone}
                </a>
              </li>
            )}
            {contact?.email && (
              <li>
                <a className={linkClass} href={`mailto:${contact.email}`}>
                  {contact.email}
                </a>
              </li>
            )}
            {contact?.hours && <li className="text-ink-soft">{contact.hours}</li>}
            {!contact?.phone && !contact?.email && (
              <li>
                <Link className={linkClass} href="/kontakt">
                  Napisz do nas
                </Link>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="shell flex flex-col gap-3 py-6 text-[0.8125rem] text-ink-soft md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {storeName}
            {legalLine ? ` · ${legalLine}` : ''}
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {paymentLabels.length > 0 && <p>Płatności: {paymentLabels.join(', ')}</p>}
            {hasAnalytics && <CookieSettingsButton />}
          </div>
        </div>
      </div>
    </footer>
  )
}
