import Link from 'next/link'

import { FavoriteButton } from '@/components/favorites/FavoriteButton'
import { RatingInline } from '@/components/reviews/RatingInline'
import { LowestPrice, Price } from '@/components/ui/Price'
import { SaleCountdown } from '@/components/ui/SaleCountdown'
import { ProductImage } from '@/components/ui/ProductImage'
import {
  availableVariants,
  awaitsDimensions,
  imageAlt,
  isPurchasable,
  primaryImage,
  priceView,
  productPath,
  secondaryImage,
} from '@/lib/catalog'
import { FabricSwatch } from '@/components/fabric/FabricSwatch'
import { cn } from '@/lib/cn'
import { areaId, configOptions, configuredPrice, findSize, lowestConfiguredPrice, priceVaries, resolveConfig, sizeQuery } from '@/lib/configurator'
import { bedMattress, heightText } from '@/lib/productInfo'
import { discountPercent } from '@/lib/money'
import type { RatingSummary } from '@/lib/reviews'
import { plural } from '@/lib/typography'
import { noOrphans } from '@/lib/typography'
import type { Product } from '@/payload-types'

type Props = {
  product: Product
  sizes: string
  /** Pierwszy rząd listy ładuje zdjęcia od razu. */
  eager?: boolean
  headingLevel?: 'h2' | 'h3'
  className?: string
  /** Pod ceną: termin końca promocji (sekcja „Promocje”). */
  showSaleEnd?: boolean
  /** Średnia ocen klientów — gwiazdki pod nazwą, gdy produkt ma opinie. */
  rating?: RatingSummary
  /** Karta w siatce, która na telefonie ma dwie kolumny: mniejszy tytuł i odstępy. */
  dense?: boolean
  /** Rozmiar materaca wybrany na liście, np. „160x200”: karta pokazuje jego cenę i prowadzi prosto do niego. */
  mattress?: string
}

export function ProductCard({ product, sizes, eager = false, headingLevel: Heading = 'h3', className, showSaleEnd = false, rating, dense = false, mattress }: Props) {
  const first = primaryImage(product)
  const second = secondaryImage(product)
  const basePrice = priceView(product)
  const options = configOptions(product)
  const chosen = findSize(options, mattress)
  const varies = !chosen && priceVaries(options)
  // Gdy cena zależy od tkaniny, karta pokazuje najniższą możliwą — „od … zł”.
  const priced = (base: number) => (chosen ? configuredPrice(base, resolveConfig(options, { mattress: chosen.id })) : varies ? lowestConfiguredPrice(base, options) : base)
  const price = {
    current: priced(basePrice.current),
    regular: basePrice.regular !== null ? priced(basePrice.regular) : null,
    lowest30: basePrice.lowest30 !== null ? priced(basePrice.lowest30) : null,
    saleEndsAt: basePrice.saleEndsAt,
  }
  const variants = availableVariants(product)
  const fabricColors = options.fabrics.flatMap((fabric) =>
    fabric.colors.filter((color) => color.available).map((color) => ({ ...color, type: fabric.type, key: `${fabric.id}-${color.id}` })),
  )
  const sizeCount = new Set(options.sizes?.filter((size) => size.available).map(areaId)).size
  const bed = bedMattress(product)
  const awaiting = awaitsDimensions(product)
  const unavailable = !isPurchasable(product)
  const badge = unavailable
    ? awaiting
      ? 'Wkrótce'
      : 'Chwilowo niedostępny'
    : price.regular !== null
      ? `−${discountPercent(basePrice.regular ?? price.regular, basePrice.current)}%`
      : product.badge

  return (
    <article className={cn('group relative', className)}>
      <div className="stage aspect-[4/3]">
        <ProductImage
          alt={imageAlt(first, product.title)}
          className={cn(
            'transition-opacity duration-[350ms] ease-out',
            second && 'group-hover:opacity-0 group-focus-within:opacity-0',
          )}
          eager={eager}
          media={first}
          sizes={sizes}
        />
        {second && (
          <ProductImage
            alt=""
            className="opacity-0 transition-opacity duration-[350ms] ease-out group-hover:opacity-100 group-focus-within:opacity-100"
            media={second}
            sizes={sizes}
          />
        )}
        {badge && (
          <span
            className={cn(
              'absolute top-4 left-4 rounded-full px-3 py-1.5 text-xs leading-none font-semibold',
              dense && 'max-md:top-2.5 max-md:left-2.5 max-md:px-2 max-md:py-1',
              price.regular !== null && !unavailable ? 'bg-accent text-white' : 'bg-paper text-ink',
            )}
          >
            {badge}
          </span>
        )}
      </div>

      <FavoriteButton className={cn('absolute top-2 right-2 z-10', dense && 'max-md:top-0.5 max-md:right-0.5')} id={product.id} title={product.title} />

      {/* Długa nazwa i długa cena nie ściskają się nawzajem: gdy brakuje miejsca, cena przechodzi pod nazwę. */}
      <div className={cn('mt-5 flex flex-wrap items-start justify-between gap-x-5 gap-y-2', dense && 'max-md:mt-3 max-md:gap-y-1.5')}>
        <div className="min-w-0 flex-1 basis-48">
          <Heading className={cn('display-4 line-clamp-3', dense && 'max-md:text-[1.0625rem]')}>
            {/* Link rozciągnięty na całą kartę: klikalne jest zdjęcie i opis. */}
            <Link className="outline-none after:absolute after:inset-0 after:rounded-[var(--radius-panel)] focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ink" href={productPath(product) + (chosen ? sizeQuery(chosen) : '')}>
              {noOrphans(product.title)}
            </Link>
          </Heading>
          {chosen || sizeCount > 1 ? (
            <p className="mt-2 text-sm text-ink-soft">
              {[chosen?.height ? null : heightText(product), chosen ? chosen.name : `${sizeCount}\u00a0${plural(sizeCount, 'rozmiar', 'rozmiary', 'rozmiarów')}`].filter(Boolean).join(' · ')}
            </p>
          ) : fabricColors.length > 0 ? (
            <div className="mt-2 flex items-center gap-2.5 text-sm text-ink-soft">
              <span aria-hidden="true" className="flex -space-x-1">
                {fabricColors.slice(0, 6).map((color) => (
                  <FabricSwatch className="size-4 rounded-full ring-2 ring-paper" color={color.swatchColor} key={color.key} type={color.type} />
                ))}
              </span>
              <span className="truncate">
                {bed && `${bed}\u00a0cm · `}
                {`${fabricColors.length}\u00a0${plural(fabricColors.length, 'kolor', 'kolory', 'kolorów')}`}
              </span>
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-2.5 text-sm text-ink-soft">
              <span aria-hidden="true" className="flex gap-1">
                {variants.slice(0, 5).map((variant) => (
                  <span
                    className="size-3.5 rounded-full ring-1 ring-black/10"
                    key={variant.id ?? variant.name}
                    style={{ backgroundColor: variant.swatchColor }}
                  />
                ))}
              </span>
              <span className="truncate">
                {variants.length === 1
                  ? variants[0]?.name
                  : `${variants.length} ${variants.length < 5 ? 'kolory' : 'kolorów'}`}
              </span>
            </div>
          )}
        </div>
        <Price className="shrink-0 pt-0.5 text-[1.0625rem]" prefix={varies ? 'od' : undefined} price={price} />
      </div>
      {/* Najniższa cena z 30 dni musi stać przy każdej obniżce, także na liście. */}
      {price.regular !== null && price.lowest30 !== null && <LowestPrice className="mt-1.5" value={price.lowest30} />}
      {rating && rating.count > 0 && <RatingInline className="mt-2" size={14} summary={rating} />}
      {showSaleEnd && price.regular !== null && price.saleEndsAt && <SaleCountdown className="mt-2" compact endsAt={price.saleEndsAt} />}
    </article>
  )
}
