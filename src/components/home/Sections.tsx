import { ArrowRight, BedDouble, Check, Layers, MessageCircle, Ruler, RotateCcw, ShieldCheck, Truck, Wallet, type LucideIcon } from 'lucide-react'
import Link from 'next/link'

import { SignupForm } from '@/components/forms/SignupForm'
import { FunctionViewer } from '@/components/product/FunctionViewer'
import { ProductCard } from '@/components/product/ProductCard'
import { Stars } from '@/components/reviews/Stars'
import { ButtonLink } from '@/components/ui/Button'
import { Emphasis } from '@/components/ui/Emphasis'
import { ProductImage } from '@/components/ui/ProductImage'
import { Reveal } from '@/components/ui/Reveal'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { asMedia, functionViews, productPath } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import type { LatestReview } from '@/lib/reviewData'
import { formatAverage, reviewsLabel, type RatingSummary } from '@/lib/reviews'
import { noOrphans } from '@/lib/typography'
import { formatPhone } from '@/lib/validation'
import type { Homepage, Product, Setting } from '@/payload-types'

/** Ikona dobierana do treści atutu — właściciel wpisuje tylko tekst. */
function uspIcon(title: string): LucideIcon {
  const text = title.toLocaleLowerCase('pl')
  if (/próbk|tkanin|kolor/.test(text)) return Layers
  if (/spani|łóżk/.test(text)) return BedDouble
  if (/zwrot/.test(text)) return RotateCcw
  if (/płatno|odbior|raty/.test(text)) return Wallet
  if (/dostaw|wniesi|transport/.test(text)) return Truck
  if (/gwaranc|jakoś/.test(text)) return ShieldCheck
  if (/wymiar|zamówieni|szyt|miar/.test(text)) return Ruler
  if (/pomoc|dorad|kontakt/.test(text)) return MessageCircle
  return Check
}

/** Krótkie obietnice pod pierwszym ekranem. */
export function Usps({ items }: { items: Homepage['usps'] }) {
  if (!items?.length) return null

  return (
    <section aria-label="Dlaczego warto" className="shell">
      <ul className="grid grid-cols-2 gap-x-6 gap-y-8 border-b border-line py-10 md:grid-cols-4 md:gap-x-10 md:py-12">
        {items.map((item) => {
          const Icon = uspIcon(item.title)
          return (
            <li className="flex flex-col gap-3 sm:flex-row sm:gap-4" key={item.id ?? item.title}>
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-brand/[0.07] text-brand">
                <Icon size={19} strokeWidth={1.5} />
              </span>
              <div>
                <p className="font-medium leading-snug">{item.title}</p>
                {item.text && <p className="mt-1 text-sm text-ink-soft">{noOrphans(item.text)}</p>}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function ArrowLink({ href, children }: { href: string; children: string }) {
  return (
    <Link className="group inline-flex items-center gap-2 font-medium" href={href}>
      <span className="link-line">{children}</span>
      <ArrowRight
        aria-hidden="true"
        className="transition-transform duration-200 ease-out group-hover:translate-x-1"
        size={18}
        strokeWidth={1.5}
      />
    </Link>
  )
}

export function Collection({ content, products, ratings }: { content: Homepage['collection']; products: Product[]; ratings?: Map<number, RatingSummary> }) {
  if (products.length === 0) return null
  // Cztery albo osiem modeli: na szerokim ekranie pełne rzędy po cztery.
  const byFour = products.length === 4 || products.length >= 8

  return (
    <section className="shell section-y">
      <SectionHeading
        action={<ArrowLink href="/sklep">Zobacz wszystkie</ArrowLink>}
        eyebrow={content?.eyebrow}
        text={content?.text}
        title={content?.title || 'Kolekcja'}
      />
      <div
        className={cn(
          'mt-10 grid gap-x-3 gap-y-9 md:mt-16 md:gap-x-6 md:gap-y-12',
          products.length > 1 && 'grid-cols-2',
          products.length === 1
            ? 'md:grid-cols-1'
            : products.length === 2 || byFour
              ? 'md:grid-cols-2 xl:grid-cols-4'
              : 'md:grid-cols-2 lg:grid-cols-3',
          products.length === 2 && 'xl:grid-cols-2',
        )}
      >
        {products.slice(0, 8).map((product, index) => (
          <Reveal index={index % 4} key={product.id}>
            <ProductCard
              dense={products.length > 1}
              product={product}
              rating={ratings?.get(product.id)}
              sizes={
                products.length === 1
                  ? '(min-width: 1360px) 1250px, 92vw'
                  : byFour
                    ? '(min-width: 1280px) 23vw, 46vw'
                    : '(min-width: 1024px) 31vw, 46vw'
              }
            />
          </Reveal>
        ))}
      </div>
    </section>
  )
}

export function Functions({ content }: { content: Homepage['functions'] }) {
  const product = content?.product && typeof content.product === 'object' ? content.product : null
  const views = product ? functionViews(product) : []
  if (!content?.title || !product || views.length < 2) return null

  return (
    <section className="shell">
      <div className="section-y grid gap-10 border-t border-line lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-4 lg:pt-4">
          {content.eyebrow && <p className="eyebrow mb-4">{content.eyebrow}</p>}
          <h2 className="display-2">
            <Emphasis text={content.title} />
          </h2>
          {content.text && <p className="lead mt-5 max-w-[40ch]">{noOrphans(content.text)}</p>}
          <div className="mt-8">
            <ArrowLink href={productPath(product)}>{product.title}</ArrowLink>
          </div>
        </div>
        <FunctionViewer className="lg:col-span-8" sizes="(min-width: 1024px) 62vw, 92vw" views={views} />
      </div>
    </section>
  )
}

export function Quality({ content }: { content: Homepage['quality'] }) {
  const items = content?.items ?? []
  if (!content?.title || items.length === 0) return null

  return (
    <section className="shell scroll-mt-16" id="jakosc">
      <div className="section-y border-t border-line">
      <SectionHeading eyebrow={content.eyebrow} text={content.text} title={content.title} />
      <div className="mt-12 grid gap-x-6 gap-y-12 md:mt-16 md:grid-cols-3">
        {items.map((item, index) => {
          const image = asMedia(item.image)
          return (
            <Reveal index={index} key={item.id ?? item.title}>
              <article>
                {image && (
                  <div className="relative aspect-[4/5] overflow-hidden rounded-[var(--radius-panel)] bg-stage">
                    <ProductImage
                      alt={image.alt?.trim() || item.title}
                      fit="cover"
                      media={image}
                      sizes="(min-width: 768px) 31vw, 92vw"
                    />
                  </div>
                )}
                <h3 className="display-3 mt-6">{item.title}</h3>
                {item.text && <p className="mt-3 max-w-[42ch] text-ink-soft">{noOrphans(item.text)}</p>}
              </article>
            </Reveal>
          )
        })}
      </div>
      </div>
    </section>
  )
}

export function Story({ content }: { content: Homepage['story'] }) {
  if (!content?.title) return null

  return (
    <section className="shell">
      <div className="section-y grid gap-8 border-t border-line lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-7">
          {content.eyebrow && <p className="eyebrow mb-4">{content.eyebrow}</p>}
          <h2 className="display-2">
            <Emphasis text={content.title} />
          </h2>
        </div>
        <div className="lg:col-span-5 lg:pt-10">
          {content.text && <p className="lead">{noOrphans(content.text)}</p>}
          {content.linkLabel && content.linkUrl && (
            <div className="mt-8">
              <ArrowLink href={content.linkUrl}>{content.linkLabel}</ArrowLink>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export function ContactBand({ content, settings }: { content: Homepage['contact']; settings: Setting }) {
  if (!content?.title) return null
  const phone = settings.contact?.phone
  const email = settings.contact?.email

  return (
    <section className="shell pb-20 md:pb-28">
      <div className="grid gap-10 rounded-[22px] bg-ink px-7 py-14 text-paper md:grid-cols-2 md:items-end md:gap-16 md:px-14 md:py-20">
        <div>
          <h2 className="display-2">
            <Emphasis text={content.title} />
          </h2>
          {content.text && <p className="mt-5 max-w-[44ch] text-[1.0625rem] text-paper/70">{noOrphans(content.text)}</p>}
        </div>
        <div className="flex flex-col gap-6 md:items-end">
          {(phone || email) && (
            <div className="grid gap-1 md:text-right">
              {phone && (
                <a className="display-3 link-line w-fit md:ml-auto" href={`tel:${phone.replace(/[^+\d]/g, '')}`}>
                  {formatPhone(phone) || phone}
                </a>
              )}
              {email && (
                <a className="link-line w-fit text-[1.0625rem] text-paper/80 md:ml-auto" href={`mailto:${email}`}>
                  {email}
                </a>
              )}
              {settings.contact?.hours && <p className="mt-1 text-sm text-paper/60">{settings.contact.hours}</p>}
            </div>
          )}
          <ButtonLink href="/kontakt" size="lg" variant="light">
            Napisz do nas
          </ButtonLink>
        </div>
      </div>
    </section>
  )
}

/** Promocje: produkty z trwającą obniżką, od największej — z terminem końca promocji pod ceną. */
export function Promotions({ content, products, ratings }: { content: Homepage['promotions']; products: Product[]; ratings?: Map<number, RatingSummary> }) {
  if (products.length === 0) return null

  return (
    <section className="shell section-y" id="promocje">
      <SectionHeading
        action={<ArrowLink href="/sklep?filtr=promocje">Wszystkie promocje</ArrowLink>}
        eyebrow={content?.eyebrow}
        text={content?.text}
        title={content?.title || 'Promocje'}
      />
      <div className={cn('mt-12 grid gap-x-6 gap-y-12 md:mt-16 md:grid-cols-2', products.length >= 3 && 'lg:grid-cols-3')}>
        {products.slice(0, 6).map((product, index) => (
          <Reveal index={index % 3} key={product.id}>
            <ProductCard
              product={product}
              rating={ratings?.get(product.id)}
              showSaleEnd
              sizes={products.length >= 3 ? '(min-width: 1024px) 31vw, (min-width: 768px) 46vw, 92vw' : '(min-width: 768px) 46vw, 92vw'}
            />
          </Reveal>
        ))}
      </div>
    </section>
  )
}

/** Zapis do newslettera — ciemny pas pod koniec strony. */
export function NewsletterBand({ content }: { content: Homepage['newsletter'] }) {
  if (!content?.title) return null

  return (
    <section className="shell scroll-mt-20 pb-6" id="newsletter">
      <div className="grid gap-12 rounded-[22px] bg-brand px-7 py-14 text-paper md:px-14 md:py-20 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          {content.eyebrow && <p className="eyebrow mb-5 text-paper/60">{content.eyebrow}</p>}
          <h2 className="display-2">
            <Emphasis text={content.title} />
          </h2>
          {content.text && <p className="mt-6 max-w-[42ch] text-[1.0625rem] text-paper/70">{noOrphans(content.text)}</p>}
        </div>
        <div className="lg:col-span-7 lg:pt-2">
          <SignupForm submitLabel="Zapisz mnie" successText="Dziękujemy! Damy znać o kolejnych promocjach." tone="dark" />
          {content.note && <p className="mt-6 text-[0.8125rem] text-paper/50">{content.note}</p>}
        </div>
      </div>
    </section>
  )
}

/**
 * Najnowsze opinie z całego sklepu, bez wybierania samych dobrych, ze średnią ze wszystkich ocen.
 * Sekcja pojawia się dopiero z pierwszą opublikowaną opinią.
 */
export function LatestReviews({ reviews, overall }: { reviews: LatestReview[]; overall: RatingSummary }) {
  if (reviews.length === 0 || overall.count === 0) return null

  return (
    <section className="shell" id="opinie">
      <div className="section-y border-t border-line">
        <SectionHeading
          eyebrow="Opinie"
          text={`Średnia ${formatAverage(overall.average)} na 5 — ${reviewsLabel(overall.count)} od osób, które kupiły meble w naszym sklepie.`}
          title="Co mówią *klienci*"
        />
        <ul className="mt-12 grid gap-4 md:mt-16 md:grid-cols-3">
          {reviews.map((review, index) => (
            <li key={review.id}>
              <Reveal className="h-full" index={index}>
                <figure className="flex h-full flex-col rounded-[var(--radius-panel)] bg-surface p-6 md:p-7">
                  <Stars value={review.rating} />
                  <span className="sr-only">Ocena {review.rating} na 5</span>
                  <blockquote className="mt-4 flex-1">
                    {review.title && <p className="mb-2 font-medium">{review.title}</p>}
                    <p className="line-clamp-6 text-[0.9375rem] text-ink-soft">{review.body}</p>
                  </blockquote>
                  <figcaption className="mt-6 text-sm">
                    <span className="font-medium">{review.authorName}</span>
                    <Link className="link-line mt-0.5 block w-fit text-ink-soft" href={`/produkt/${review.productSlug}#opinie`}>
                      {review.productTitle}
                    </Link>
                  </figcaption>
                </figure>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
