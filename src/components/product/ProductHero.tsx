'use client'

import { Check, Images, Minus, Plus, Rotate3d } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'

import { AnimatedPrice } from '@/components/ui/AnimatedPrice'
import { FavoriteButton } from '@/components/favorites/FavoriteButton'
import { SignupForm } from '@/components/forms/SignupForm'
import { RatingInline } from '@/components/reviews/RatingInline'
import { Price, SaleDetails } from '@/components/ui/Price'
import { buttonClass } from '@/components/ui/Button'
import { FabricSwatch } from '@/components/fabric/FabricSwatch'
import { trackAddToCart, trackViewItem } from '@/lib/analytics'
import { useCart } from '@/lib/cart/store'
import type { PriceView } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import {
  configLine,
  configuredPrice,
  findSize,
  isCustomMade,
  matchingVariantIndex,
  photoConfig,
  resolveConfig,
  toLineConfig,
  versionName,
  type ConfigOptions,
  type LineConfig,
  type SleepSize,
} from '@/lib/configurator'
import { CART_LIMITS, type DeliverySize } from '@/lib/constants'
import type { Model3D, Size3D } from '@/lib/models3d'
import { discountPercent, formatPLN } from '@/lib/money'
import { isStudioPhoto } from '@/lib/photos'
import type { RatingSummary } from '@/lib/reviews'
import { noOrphans } from '@/lib/typography'

import { Configurator } from './Configurator'
import { DeliveryEstimate } from './DeliveryEstimate'
import { Gallery, type GalleryImage } from './Gallery'
import { MatchSection, type MatchProduct } from './MatchSection'
import { Model3DView } from './Model3DView'

export type HeroVariant = {
  id: string
  name: string
  fabric: string | null
  /** Tkanina z próbnika, której kolor pokazują te zdjęcia. */
  fabricLinkId: number | null
  swatchColor: string
  available: boolean
  images: GalleryImage[]
  thumbUrl: string | null
}

export type ProductHeroData = {
  id: number
  slug: string
  title: string
  shortDescription: string | null
  price: PriceView
  priceNote: string | null
  availability: 'in_stock' | 'made_to_order' | 'unavailable'
  availabilityLabel: string
  leadTime: string | null
  /** Mebel czeka na wymiary: zamiast koszyka zapis na powiadomienie. */
  awaitsDimensions: boolean
  variants: HeroVariant[]
  /** Najważniejsze wymiary w jednym wierszu, np. „214 × 96 × 88 cm”. */
  dimensions: Array<{ label: string; value: string }>
  /** Opcje konfiguratora (tkaniny, nóżki, strona). */
  options: ConfigOptions
  configurable: boolean
  /** Rozmiar materaca, na który jest łóżko — do dobrania materaca w komplecie. */
  sleep?: SleepSize | null
  deliverySize: DeliverySize
  samplesEnabled: boolean
  /** Model do obracania na stronie: kształt i wymiary w centymetrach. */
  model3d?: { model: Model3D; size: Size3D; measured: boolean } | null
  /** Średnia ocen klientów — gwiazdki pod nazwą z odnośnikiem do opinii. */
  rating?: RatingSummary
}

type Props = {
  product: ProductHeroData
  breadcrumbs: ReactNode
  /** Informacje o dostawie, zwrocie i płatności — przygotowane na serwerze. */
  info: ReactNode
  /** Produkty do kompletu i rabat na każdy kolejny (0 — bez rabatu). */
  matches?: MatchProduct[]
  extraItemPercent?: number
}

const noSubscription = () => () => undefined
const sizeFromAddress = () => new URLSearchParams(window.location.search).get('rozmiar') ?? undefined

/**
 * Górna część strony produktu: galeria i panel zakupu z konfiguratorem.
 * Wybór klienta steruje jednocześnie ceną, zdjęciami i tym, co trafia do koszyka.
 */
export function ProductHero({ product, breadcrumbs, info, matches = [], extraItemPercent = 0 }: Props) {
  const firstAvailable = product.variants.find((variant) => variant.available) ?? product.variants[0]
  const [variantId, setVariantId] = useState(firstAvailable?.id ?? '')
  const [config, setConfig] = useState<LineConfig>(() => photoConfig(product.options, firstAvailable))
  const [quantity, setQuantity] = useState(1)
  const [justAdded, setJustAdded] = useState(false)
  const [ctaVisible, setCtaVisible] = useState(true)
  const [in3d, setIn3d] = useState(false)
  const cta = useRef<HTMLDivElement>(null)
  const addedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const add = useCart((state) => state.add)
  const openCart = useCart((state) => state.open)

  const { options, configurable } = product
  const usesFabrics = options.fabrics.length > 0
  // Adres z rozmiarem (`?rozmiar=160x200`, np. z filtra albo reklamy) otwiera stronę od razu z tym materacem.
  const linkedSize = useSyncExternalStore(noSubscription, sizeFromAddress, () => undefined)
  const resolved = useMemo(
    () => resolveConfig(options, { ...config, mattress: config.mattress ?? findSize(options, linkedSize)?.id }) ?? resolveConfig(options, config) ?? resolveConfig(options, {}),
    [options, config, linkedSize],
  )

  // Zdjęcia: przy tkaninach z próbnika — wariant w wybranym kolorze, jeśli sprzedawca go sfotografował.
  const matchedIndex = resolved?.fabric
    ? matchingVariantIndex(product.variants, resolved.fabric.id, resolved.color?.name)
    : product.variants.findIndex((item) => item.id === variantId)
  const photoVariant = (matchedIndex >= 0 ? product.variants[matchedIndex] : undefined) ?? firstAvailable
  // Klient ma wiedzieć, które obrazy są wizualizacją, a które fotografią gotowego mebla.
  const studioCount = (photoVariant?.images ?? []).filter((image) => isStudioPhoto(image.url)).length
  const studioNote = studioCount === 0 ? null : studioCount < (photoVariant?.images.length ?? 0) ? 'Pierwsze zdjęcia to wizualizacje odtworzone według mebla. Dalej w galerii są jego prawdziwe zdjęcia.' : 'Zdjęcia w tym kolorze to wizualizacje odtworzone według mebla.'
  const showsOtherColor = Boolean(resolved?.fabric) && matchedIndex < 0
  const { model3d } = product
  const bedSize = resolved?.size
  const size3d = useMemo<Size3D | null>(() => {
    if (!model3d) return null
    // Rama łóżka ma stałą grubość, więc wybrany materac zmienia tylko środek.
    if (model3d.model.group === 'lozko' && bedSize) return { width: model3d.size.width - (product.sleep?.width ?? 160) + bedSize.width, depth: model3d.size.depth - (product.sleep?.length ?? 200) + bedSize.length, height: bedSize.height ?? model3d.size.height }
    return model3d.size
  }, [model3d, bedSize, product.sleep])
  const swatch3d = resolved?.fabric ? resolved.color : null
  const color3d = swatch3d?.swatchColor ?? photoVariant?.swatchColor
  const image3d = swatch3d?.imageUrl
  const upholstery3d = useMemo(() => (color3d ? { color: color3d, imageUrl: image3d } : null), [color3d, image3d])
  const customMade = isCustomMade(resolved, product.variants)
  const linkedStandard = photoConfig(options, firstAvailable)
  const standard: LineConfig | null = linkedStandard.fabric
    ? linkedStandard
    : options.photoColor
      ? { fabric: undefined, color: undefined }
      : null

  const purchasable =
    product.availability !== 'unavailable' && !product.awaitsDimensions && Boolean(photoVariant) && (resolved?.fabric ? Boolean(resolved.color?.available) : Boolean(photoVariant?.available))

  const price: PriceView = {
    current: configuredPrice(product.price.current, resolved),
    regular: product.price.regular !== null ? configuredPrice(product.price.regular, resolved) : null,
    lowest30: product.price.lowest30 !== null ? configuredPrice(product.price.lowest30, resolved) : null,
    saleEndsAt: product.price.saleEndsAt ?? null,
  }

  // Na telefonie, gdy główny przycisk zniknie z ekranu, pokazujemy pasek zakupu na dole.
  useEffect(() => {
    const element = cta.current
    if (!element) return
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[0]
      if (entry) setCtaVisible(entry.isIntersecting)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => () => {
    if (addedTimer.current) clearTimeout(addedTimer.current)
  }, [])

  // Pomiar „obejrzano produkt” — raz na wejście na stronę i tylko za zgodą klienta.
  const { id: productId, title: productTitle } = product
  const basePrice = product.price.current
  useEffect(() => {
    trackViewItem({ id: productId, name: productTitle, price: basePrice, quantity: 1 })
  }, [productId, productTitle, basePrice])

  const onSale = price.regular !== null
  const variantName = configLine(resolved, versionName(resolved, product.variants, photoVariant?.name))
  /** Wybrany mebel jako pozycja koszyka. */
  const line =
    photoVariant && purchasable
      ? {
          productId: product.id,
          variantId: photoVariant.id,
          config: configurable && resolved ? toLineConfig(resolved) : undefined,
          title: product.title,
          variantName,
          slug: product.slug,
          unitPrice: price.current,
          imageUrl: photoVariant.thumbUrl,
          customMade: customMade || undefined,
          onSale: onSale || undefined,
          deliverySize: product.deliverySize,
        }
      : null

  const addToCart = () => {
    if (!line) return
    add(line, quantity)
    trackAddToCart({ id: product.id, name: product.title, variant: variantName, price: price.current, quantity })
    setJustAdded(true)
    if (addedTimer.current) clearTimeout(addedTimer.current)
    addedTimer.current = setTimeout(() => setJustAdded(false), 2200)
    openCart()
  }

  const dot =
    product.availability === 'in_stock'
      ? 'bg-success'
      : product.availability === 'made_to_order'
        ? 'bg-[#b98a2b]'
        : 'bg-ink-faint'

  return (
    <>
      <div className="shell grid gap-x-12 gap-y-8 pt-3 lg:grid-cols-12 lg:pt-4">
        <div className={cn('min-w-0 lg:col-span-7', configurable && 'lg:sticky lg:top-24 lg:self-start')}>
          {/* Zmiana koloru to inny zestaw zdjęć — galeria zaczyna wtedy od nowa, od pierwszego zdjęcia. */}
          {in3d && model3d && size3d ? (
            <>
              <Model3DView model={model3d.model} size={size3d} title={product.title} upholstery={upholstery3d} />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <p className="text-sm text-ink-soft">{model3d.measured ? `Model w skali 1:1. ${model3d.model.group === 'lozko' ? 'Kolor i rozmiar zmieniają' : 'Kolor zmienia'} się razem z Twoim wyborem.` : 'Model odtworzony ze zdjęć mebla. Kolor zmienia się razem z Twoim wyborem.'}</p>
                <button className={buttonClass({ size: 'sm', variant: 'secondary' })} onClick={() => setIn3d(false)} type="button">
                  <Images aria-hidden="true" size={17} strokeWidth={1.75} />
                  Wróć do zdjęć
                </button>
              </div>
            </>
          ) : (
            <Gallery
              action={
                model3d && (
                  <button className="pressable inline-flex h-10 items-center gap-2 rounded-full bg-paper/90 px-3.5 text-sm font-medium shadow-sm" onClick={() => setIn3d(true)} type="button">
                    <Rotate3d aria-hidden="true" size={18} strokeWidth={1.75} />
                    Obejrzyj w 3D
                  </button>
                )
              }
              images={photoVariant?.images ?? []}
              key={photoVariant?.id ?? 'brak'}
              title={product.title}
            />
          )}
          {!in3d && studioNote && <p className="mt-3 text-sm text-ink-soft">{noOrphans(studioNote)}</p>}
          {!in3d && usesFabrics && resolved?.fabric && resolved.color && photoVariant && (
            <p className="mt-3 flex items-center gap-3 text-sm text-ink-soft">
              <FabricSwatch
                className="size-6 shrink-0 rounded-full"
                color={resolved.color.swatchColor}
                imageUrl={resolved.color.imageUrl}
                type={resolved.fabric.type}
              />
              <span>
                {showsOtherColor
                  ? noOrphans(`Na zdjęciach inny kolor tkaniny. Wybrany: ${resolved.fabric.name} ${resolved.color.name} — `)
                  : noOrphans('Kolor na zdjęciach jest zbliżony do wybranego. Dokładny odcień — ')}
                {product.samplesEnabled ? (
                  <Link className="link-line text-ink" href={`/tkaniny?probka=${resolved.fabric.id}-${resolved.color.id}`}>
                    {showsOtherColor ? 'zobacz go na próbce' : 'na bezpłatnej próbce'}
                  </Link>
                ) : showsOtherColor ? (
                  'odcień zobaczysz na próbce'
                ) : (
                  'na próbce'
                )}
                .
              </span>
            </p>
          )}
        </div>

        <div className="min-w-0 lg:col-span-5">
          <div className={cn(!configurable && 'lg:sticky lg:top-24')}>
            {breadcrumbs}
            {/* Bardzo długa nazwa dostaje mniejszy stopień pisma, żeby nie zajęła całego ekranu. */}
            <h1
              className={cn(
                'display-2 mt-4',
                product.title.length > 56 ? 'text-[clamp(1.625rem,1.3rem+1.3vw,2.375rem)]' : 'text-[clamp(2rem,1.5rem+2vw,3.125rem)]',
              )}
            >
              {noOrphans(product.title)}
            </h1>
            {product.rating && product.rating.count > 0 && <RatingInline className="mt-3" href="#opinie" summary={product.rating} />}
            {product.shortDescription && (
              <p className="mt-4 max-w-[46ch] text-[1.0625rem] text-ink-soft">{noOrphans(product.shortDescription)}</p>
            )}

            {configurable ? (
              <div className="tabular mt-7" data-price={price.current}>
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className={cn('text-[1.75rem] leading-none font-medium tracking-tight', onSale && 'text-accent')}>
                    {onSale && <span className="sr-only">Cena promocyjna: </span>}
                    <AnimatedPrice value={price.current} />
                  </span>
                  {onSale && (
                    <>
                      <s className="text-lg text-ink-faint">
                        <span className="sr-only">Cena regularna: </span>
                        {formatPLN(price.regular ?? 0)}
                      </s>
                      <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-white">
                        −{discountPercent(price.regular ?? 0, price.current)}%
                      </span>
                    </>
                  )}
                </p>
                <SaleDetails price={price} />
                <p className="mt-1.5 text-sm text-ink-soft">
                  {[product.priceNote, resolved?.size ? `rozmiar ${resolved.size.name}` : resolved?.fabric ? 'cena w wybranej tkaninie' : options.photoColor ? 'cena w kolorze ze zdjęć' : null].filter(Boolean).join(' · ')}
                </p>
              </div>
            ) : (
              <Price className="mt-7" mode="full" note={product.priceNote} price={price} />
            )}

            {product.dimensions.length > 0 && (
              <dl className="tabular mt-6 flex flex-wrap gap-x-7 gap-y-2 border-t border-line pt-5 text-sm">
                {product.dimensions.map((row) => (
                  <div key={row.label}>
                    <dt className="text-ink-soft">{row.label}</dt>
                    <dd className="mt-0.5 font-medium whitespace-nowrap">{row.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {configurable && resolved ? (
              <Configurator
                basePrice={product.price.current}
                customMade={customMade}
                onPhotoColor={(id) => {
                  setVariantId(id)
                  setConfig((current) => ({ ...current, fabric: undefined, color: undefined }))
                }}
                onStandard={standard ? () => setConfig((current) => ({ ...current, ...standard })) : undefined}
                onChange={(patch) => setConfig((current) => ({ ...(resolved ? toLineConfig(resolved) : current), ...patch }))}
                options={options}
                photoColorId={photoVariant?.id}
                photoColors={options.photoColor ? product.variants.filter((item) => item.fabricLinkId === null) : []}
                resolved={resolved}
                samplesEnabled={product.samplesEnabled}
                versions={options.fabrics.length === 0 ? product.variants : []}
              />
            ) : (
              product.variants.length > 0 &&
              photoVariant && (
                <fieldset className="mt-8">
                  <legend className="text-sm text-ink-soft">
                    Kolor: <span className="font-medium text-ink">{photoVariant.name}</span>
                    {photoVariant.fabric ? ` · ${photoVariant.fabric}` : ''}
                  </legend>
                  <div className="mt-3 flex flex-wrap gap-3">
                    {product.variants.map((item) => (
                      <label
                        className={cn('relative cursor-pointer', !item.available && 'cursor-not-allowed opacity-45')}
                        key={item.id}
                        title={item.available ? item.name : `${item.name} — niedostępny`}
                      >
                        <input
                          checked={item.id === photoVariant.id}
                          className="peer sr-only"
                          disabled={!item.available}
                          name="kolor"
                          onChange={() => setVariantId(item.id)}
                          type="radio"
                          value={item.id}
                        />
                        <span
                          aria-hidden="true"
                          className="pressable block size-10 rounded-full ring-1 ring-black/10 ring-offset-[3px] ring-offset-paper transition-[transform,box-shadow] duration-150 ease-out peer-checked:ring-[1.5px] peer-checked:ring-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[6px] peer-focus-visible:outline-ink"
                          style={{ backgroundColor: item.swatchColor }}
                        />
                        <span className="sr-only">
                          {item.name}
                          {item.available ? '' : ' (niedostępny)'}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )
            )}

            <p className={cn('flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm', configurable ? 'mt-8 border-t border-line pt-5' : 'mt-7')}>
              <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', dot)} />
              <span className="font-medium whitespace-nowrap">{product.availabilityLabel}</span>
              {product.leadTime && product.availability !== 'unavailable' && (
                <span className="text-ink-soft max-sm:basis-full max-sm:pl-[1.125rem]">{product.leadTime}</span>
              )}
            </p>

            {purchasable && product.availability === 'made_to_order' && <DeliveryEstimate leadTime={product.leadTime} />}

            {/* Na najwęższych telefonach przycisk przechodzi pod wybór ilości, zamiast wystawać poza ekran. */}
            <div className="mt-5 flex flex-wrap gap-2 sm:gap-3" ref={cta}>
              {purchasable ? (
                <>
                  <div className="flex h-14 shrink-0 items-center rounded-full border border-line-strong">
                    <button
                      aria-label="Zmniejsz ilość"
                      className="icon-btn disabled:opacity-35 max-sm:w-9"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                      type="button"
                    >
                      <Minus aria-hidden="true" size={16} strokeWidth={1.75} />
                    </button>
                    <span aria-live="polite" className="tabular w-6 text-center font-medium">
                      <span className="sr-only">Ilość: </span>
                      {quantity}
                    </span>
                    <button
                      aria-label="Zwiększ ilość"
                      className="icon-btn disabled:opacity-35 max-sm:w-9"
                      disabled={quantity >= CART_LIMITS.maxQuantityPerLine}
                      onClick={() => setQuantity((value) => Math.min(CART_LIMITS.maxQuantityPerLine, value + 1))}
                      type="button"
                    >
                      <Plus aria-hidden="true" size={16} strokeWidth={1.75} />
                    </button>
                  </div>
                  <button className={buttonClass({ size: 'lg', className: 'flex-1 basis-36 px-3 sm:px-5' })} onClick={addToCart} type="button">
                    {/* Zmiana napisu potwierdza dodanie; lekkie rozmycie łączy oba stany w jedno przejście. */}
                    <span
                      className="inline-flex animate-[label-swap_260ms_var(--ease-out)_both] items-center gap-2"
                      key={justAdded ? 'added' : 'idle'}
                    >
                      {justAdded ? (
                        <>
                          <Check aria-hidden="true" size={18} strokeWidth={2} />
                          Dodano
                        </>
                      ) : (
                        'Dodaj do koszyka'
                      )}
                    </span>
                  </button>
                  <FavoriteButton className="size-14 shrink-0 border border-line-strong" id={product.id} size={21} title={product.title} />
                </>
              ) : (
                <div className="w-full rounded-[var(--radius-panel)] border border-line-strong p-5 md:p-6">
                  <p className="font-medium">{product.awaitsDimensions ? 'Wkrótce w sprzedaży' : 'Chwilowo niedostępny'}</p>
                  <p className="mt-1 text-[0.9375rem] text-ink-soft">
                    {noOrphans(
                      product.awaitsDimensions
                        ? 'Uzupełniamy dokładne wymiary tego modelu. Zostaw imię i e-mail — napiszemy, gdy będzie można go zamówić.'
                        : 'Zostaw imię i e-mail — napiszemy, gdy ten produkt znów będzie dostępny.',
                    )}
                  </p>
                  <SignupForm
                    className="mt-5"
                    productId={product.id}
                    submitLabel="Powiadom mnie"
                    successText={product.awaitsDimensions ? 'Dziękujemy! Napiszemy, gdy tylko będzie można zamówić ten mebel.' : 'Dziękujemy! Napiszemy, gdy produkt wróci do sprzedaży.'}
                  />
                </div>
              )}
            </div>

            {info}
          </div>
        </div>
      </div>

      {line && matches.length > 0 && (
        <MatchSection
          extraItemPercent={extraItemPercent}
          main={{ line, quantity, sleep: resolved?.size ?? product.sleep ?? null, mattress: Boolean(resolved?.size), fabric: resolved?.fabric?.id, color: resolved?.color?.id, fabricName: resolved?.fabric && resolved.color ? `${resolved.fabric.name} ${resolved.color.name}` : null }}
          matches={matches}
        />
      )}

      {purchasable && (
        <div
          aria-hidden={ctaVisible}
          className={cn(
            'fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md transition-transform duration-300 ease-out lg:hidden',
            ctaVisible ? 'translate-y-full' : 'translate-y-0',
          )}
          inert={ctaVisible}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{product.title}</p>
              <p className="tabular truncate text-sm text-ink-soft">
                {formatPLN(price.current)}
                {configurable && resolved
                  ? ` · ${resolved.size?.name ?? (resolved.fabric ? `${resolved.fabric.name} ${resolved.color?.name ?? ''}` : (photoVariant?.name ?? ''))}`
                  : ''}
              </p>
            </div>
            <button className={buttonClass({ size: 'md', className: 'shrink-0' })} onClick={addToCart} type="button">
              Do koszyka
            </button>
          </div>
        </div>
      )}
    </>
  )
}
