import { ArrowRight, ArrowUpRight } from 'lucide-react'
import Link from 'next/link'

import { FabricSwatch } from '@/components/fabric/FabricSwatch'
import { ButtonLink } from '@/components/ui/Button'
import { Emphasis } from '@/components/ui/Emphasis'
import { ProductImage } from '@/components/ui/ProductImage'
import { Reveal } from '@/components/ui/Reveal'
import { SectionHeading } from '@/components/ui/SectionHeading'
import type { FabricType } from '@/lib/constants'
import { cn } from '@/lib/cn'
import { formatPLN } from '@/lib/money'
import { noOrphans, plural } from '@/lib/typography'
import type { Homepage, Media } from '@/payload-types'

export type CategoryTile = {
  title: string
  href: string
  count: number
  fromPrice: number | null
  image: Media | null
  imageAlt: string
}

/** Ile kolumn zajmuje próbnik — pełne nazwy klas, bo Tailwind szuka ich w kodzie. */
const SPAN = {
  phone: ['', 'col-span-1', 'col-span-2'],
  tablet: ['', 'md:col-span-1', 'md:col-span-2', 'md:col-span-3', 'md:col-span-4'],
  desktop: ['', 'xl:col-span-1', 'xl:col-span-2', 'xl:col-span-3', 'xl:col-span-4', 'xl:col-span-5', 'xl:col-span-6'],
} as const

type Props = {
  content: Homepage['categories']
  tiles: CategoryTile[]
  /** Kafelek próbnika — mozaika prawdziwych kolorów z panelu. */
  fabricTile: { swatches: Array<{ key: string; color: string; type: FabricType }>; colorCount: number } | null
}

/** Wiele kategorii: małe kafelki, w których jednym spojrzeniem widać całą ofertę. */
function CategoryGrid({ content, tiles, fabricTile }: Props) {
  // Próbnik dopełnia ostatni rząd, żeby żaden kafelek nie został w nim sam.
  const phone = 2 - (tiles.length % 2)
  const tablet = 4 - (tiles.length % 4)
  const desktop = 6 - (tiles.length % 6)
  const wide = phone + tablet + desktop > 3
  return (
    <section className="shell pt-16 md:pt-24">
      <SectionHeading eyebrow={content?.eyebrow} text={content?.text} title={content?.title || 'Czego szukasz?'} />
      <ul className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 md:mt-12 md:grid-cols-4 md:gap-x-5 md:gap-y-9 xl:grid-cols-6">
        {tiles.map((tile, index) => (
          <li key={tile.href}>
            <Reveal index={index % 6}>
              <Link className="group block" href={tile.href}>
                <span className="stage block aspect-square">
                  <span className="absolute inset-3 transition-transform duration-500 ease-[var(--ease-out)] group-hover:scale-[1.05] md:inset-4">
                    <ProductImage alt="" media={tile.image} sizes="(min-width: 1280px) 15vw, (min-width: 768px) 22vw, 45vw" />
                  </span>
                </span>
                <span className="mt-3 block leading-snug font-medium">{tile.title}</span>
                {tile.fromPrice !== null && <span className="tabular text-sm text-ink-soft">od {formatPLN(tile.fromPrice)}</span>}
              </Link>
            </Reveal>
          </li>
        ))}
        {fabricTile && (
          <li className={cn(SPAN.phone[phone], SPAN.tablet[tablet], SPAN.desktop[desktop])}>
            <Reveal className="h-full" index={tiles.length % 6}>
              <Link className="group flex h-full flex-col" href="/tkaniny">
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid gap-1.5 overflow-hidden rounded-[var(--radius-panel)] bg-brand p-4 md:p-5',
                    wide ? 'min-h-36 flex-1 auto-cols-fr grid-flow-col md:min-h-44' : 'aspect-square grid-cols-3',
                  )}
                >
                  {fabricTile.swatches.filter((_, index) => !wide || index % 5 === 0).slice(0, wide ? 16 : 9).map((swatch, index) => (
                    <FabricSwatch
                      className={cn('rounded-md transition-transform duration-300 ease-out group-hover:-translate-y-0.5', !wide && 'aspect-square', wide && index > 7 && 'max-md:hidden')}
                      color={swatch.color}
                      key={swatch.key}
                      style={{ transitionDelay: `${(index % 3) * 30}ms` }}
                      type={swatch.type}
                    />
                  ))}
                </span>
                <span className="mt-3 block leading-snug font-medium">Próbnik tkanin</span>
                <span className="text-sm text-ink-soft">próbki bezpłatnie</span>
              </Link>
            </Reveal>
          </li>
        )}
      </ul>
    </section>
  )
}

export type RoomTile = {
  title: string
  href: string
  /** Jedno szerokie zdjęcie wybrane w panelu albo dwa meble z oferty. */
  images: Media[]
  /** Dwa meble tego samego rodzaju stoją obok siebie w tej samej wielkości. */
  twins: boolean
  links: Array<{ title: string; href: string }>
}

/** Zakupy według pomieszczeń: duże kafelki z zestawem mebli i skrótami do kategorii. */
export function RoomTiles({ content, tiles }: { content: Homepage['rooms']; tiles: RoomTile[] }) {
  if (tiles.length < 2) return null

  return (
    <section className="shell section-y">
      <SectionHeading eyebrow={content?.eyebrow} text={content?.text} title={content?.title || 'Urządź cały *pokój*'} />
      <ul className="mt-10 grid gap-4 md:mt-14 md:grid-cols-2 md:gap-5">
        {tiles.map((tile, index) => (
          <li key={tile.href}>
            <Reveal className="h-full" index={index % 2}>
              <div className="group stage relative flex h-full flex-col">
                <div className="relative z-10 flex items-start justify-between gap-4 p-5 pb-0 md:p-8 md:pb-0">
                  <h3 className="display-3">
                    <Link className="outline-none before:absolute before:inset-x-0 before:top-0 before:h-[200rem] focus-visible:underline" href={tile.href}>
                      {tile.title}
                    </Link>
                  </h3>
                  <span
                    aria-hidden="true"
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-paper transition-[transform,background-color] duration-200 ease-out group-hover:bg-ink group-hover:text-paper"
                  >
                    <ArrowUpRight size={18} strokeWidth={1.5} />
                  </span>
                </div>
                <div className="relative mx-3 aspect-[2/1] transition-transform duration-500 ease-[var(--ease-out)] group-hover:scale-[1.02]">
                  {tile.images.length > 1 ? (
                    tile.images.map((image, photo) => (
                      <span className={cn('absolute bottom-0', tile.twins ? (photo === 0 ? 'left-0 h-full w-1/2' : 'right-0 h-full w-1/2') : photo === 0 ? 'left-0 h-full w-[62%]' : 'right-0 h-[78%] w-[40%]')} key={image.id}>
                        <ProductImage alt="" media={image} sizes="(min-width: 768px) 28vw, 58vw" />
                      </span>
                    ))
                  ) : (
                    <ProductImage alt="" media={tile.images[0] ?? null} sizes="(min-width: 768px) 46vw, 92vw" />
                  )}
                </div>
                <ul className="relative z-10 mt-auto flex flex-wrap gap-2 p-5 pt-3 md:p-8 md:pt-4">
                  {tile.links.map((link) => (
                    <li key={link.href}>
                      <Link className="btn h-9 bg-paper px-3.5 text-[0.8125rem] transition-colors duration-150 hover:bg-ink hover:text-paper" href={link.href}>
                        {link.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Kafelki kategorii: zdjęcie modelu, liczba modeli i cena „od”; ostatni kafelek prowadzi do próbnika tkanin. */
export function CategoryTiles({ content, tiles, fabricTile }: Props) {
  if (tiles.length === 0) return null
  if (tiles.length > 5) return <CategoryGrid content={content} fabricTile={fabricTile} tiles={tiles} />
  const count = tiles.length + (fabricTile ? 1 : 0)
  // Cztery kafelki: dwa rzędy po dwa, a na szerokim ekranie jeden rząd — bez samotnego kafelka w drugim.
  const four = count === 4
  const shape = four ? 'aspect-[5/4] md:aspect-[4/5] lg:aspect-square xl:aspect-[3/4]' : 'aspect-[5/4] md:aspect-[4/5]'
  const padding = four ? 'p-5 md:p-7 xl:p-6' : 'p-5 md:p-7'

  return (
    <section className="shell pt-16 md:pt-24">
      <SectionHeading eyebrow={content?.eyebrow} text={content?.text} title={content?.title || 'Czego szukasz?'} />
      <ul className={cn('mt-10 grid gap-4 md:mt-12', four ? 'md:grid-cols-2 xl:grid-cols-4' : count >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
        {tiles.map((tile, index) => (
          <li key={tile.href}>
            <Reveal index={index}>
              <Link className={cn('group stage flex flex-col justify-between', shape, padding)} href={tile.href}>
                <div className="relative z-10 flex items-start justify-between gap-4">
                  <div>
                    <h3 className="display-3">{tile.title}</h3>
                    <p className="tabular mt-1.5 text-sm text-ink-soft">
                      {tile.count} {plural(tile.count, 'model', 'modele', 'modeli')}
                      {tile.fromPrice !== null ? ` · od ${formatPLN(tile.fromPrice)}` : ''}
                    </p>
                  </div>
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-paper transition-[transform,background-color] duration-200 ease-out group-hover:bg-ink group-hover:text-paper">
                    <ArrowUpRight aria-hidden="true" size={18} strokeWidth={1.5} />
                  </span>
                </div>
                <div className="relative -mx-2 aspect-[4/3] transition-transform duration-500 ease-[var(--ease-out)] group-hover:scale-[1.03] md:-mx-4">
                  <ProductImage alt={tile.imageAlt} media={tile.image} sizes={four ? '(min-width: 1280px) 23vw, (min-width: 768px) 46vw, 90vw' : '(min-width: 768px) 30vw, 90vw'} />
                </div>
              </Link>
            </Reveal>
          </li>
        ))}

        {fabricTile && (
          <li>
            <Reveal index={tiles.length}>
              <Link
                className={cn('group relative flex flex-col justify-between overflow-hidden rounded-[var(--radius-panel)] bg-brand text-paper', shape, padding)}
                href="/tkaniny"
              >
                <div className="relative z-10 flex items-start justify-between gap-4">
                  <div>
                    <h3 className="display-3">Próbnik tkanin</h3>
                    <p className="mt-1.5 text-sm text-paper/70">
                      {fabricTile.colorCount} {plural(fabricTile.colorCount, 'kolor', 'kolory', 'kolorów')} · próbki bezpłatnie
                    </p>
                  </div>
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-paper text-ink transition-transform duration-200 ease-out group-hover:rotate-45">
                    <ArrowUpRight aria-hidden="true" size={18} strokeWidth={1.5} />
                  </span>
                </div>
                <div aria-hidden="true" className="grid grid-cols-4 gap-2 md:gap-2.5">
                  {fabricTile.swatches.slice(0, 12).map((swatch, index) => (
                    <FabricSwatch
                      className="aspect-square rounded-lg transition-transform duration-300 ease-out group-hover:-translate-y-1"
                      color={swatch.color}
                      key={swatch.key}
                      type={swatch.type}
                      style={{ transitionDelay: `${(index % 4) * 30}ms` }}
                    />
                  ))}
                </div>
              </Link>
            </Reveal>
          </li>
        )}
      </ul>
    </section>
  )
}

/** Mocny akcent strony: pas w kolorze marki z trzema krokami zamówienia. */
export function Steps({ content }: { content: Homepage['steps'] }) {
  const items = content?.items ?? []
  if (!content?.title || items.length === 0) return null

  return (
    <section className="bg-brand text-paper">
      <div className="shell section-y grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          {content.eyebrow && <p className="eyebrow mb-4 text-paper/60">{content.eyebrow}</p>}
          <h2 className="display-2">
            <Emphasis text={content.title} />
          </h2>
          {content.text && <p className="mt-5 max-w-[42ch] text-[1.0625rem] text-paper/70">{noOrphans(content.text)}</p>}
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href="/sklep" size="lg" variant="light">
              Zobacz meble
            </ButtonLink>
            <ButtonLink href="/tkaniny" size="lg" variant="outline-light">
              Zamów próbki
            </ButtonLink>
          </div>
        </div>
        <ol className="lg:col-span-7">
          {items.map((item, index) => (
            <li className="grid grid-cols-[3.25rem_1fr] gap-x-5 border-t border-paper/15 py-7 last:pb-0 md:grid-cols-[5rem_1fr] md:py-9" key={item.id ?? item.title}>
              <Reveal index={index}>
                <span className="display-2 block font-[320] text-paper/45 italic">{String(index + 1).padStart(2, '0')}</span>
              </Reveal>
              <Reveal index={index}>
                <h3 className="display-3">{item.title}</h3>
                {item.text && <p className="mt-2.5 max-w-[48ch] text-paper/70">{noOrphans(item.text)}</p>}
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/** Link ze strzałką — wspólny dla sekcji strony głównej. */
export function MoreLink({ href, children }: { href: string; children: string }) {
  return (
    <Link className="group inline-flex items-center gap-2 font-medium" href={href}>
      <span className="link-line">{children}</span>
      <ArrowRight aria-hidden="true" className="transition-transform duration-200 ease-out group-hover:translate-x-1" size={18} strokeWidth={1.5} />
    </Link>
  )
}
