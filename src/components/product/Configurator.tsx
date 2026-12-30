'use client'

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { FabricSwatch } from '@/components/fabric/FabricSwatch'
import {
  areaId,
  areaName,
  fabricSurcharge,
  versionLabel,
  type ConfigOptions,
  type LineConfig,
  type ResolvedConfig,
  type SizeOption,
} from '@/lib/configurator'
import { cn } from '@/lib/cn'
import type { Side } from '@/lib/constants'
import { formatPLN } from '@/lib/money'

type Props = {
  options: ConfigOptions
  resolved: ResolvedConfig
  /** Cena, którą płaci klient za wersję podstawową (promocyjna, jeśli trwa promocja). */
  basePrice: number
  onChange: (patch: Partial<LineConfig>) => void
  samplesEnabled: boolean
  /** Szycie na zamówienie w tkaninie z próbnika — bez prawa do zwrotu. */
  customMade: boolean
  /** Kolory ze zdjęć, których nie ma w próbniku — wersje standardowe mebla. */
  photoColors: Array<{ id: string; name: string; swatchColor: string; available: boolean }>
  photoColorId?: string
  onPhotoColor: (id: string) => void
  /** Powrót do koloru ze zdjęć (wersja standardowa); brak, gdy ten kolor jest niedostępny. */
  onStandard?: () => void
  /** Wersje ze zdjęć bez tkanin z próbnika, np. pokrowce materaca. */
  versions?: Array<{ id: string; name: string; swatchColor: string; available: boolean }>
}

const smallest = (sizes: SizeOption[], value: (size: SizeOption) => string | number | null): SizeOption[] =>
  sizes.filter((size, index) => sizes.findIndex((item) => value(item) === value(size)) === index)

function Step({ number, title, value, children }: { number: number; title: string; value?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="border-t border-line pt-5">
      {/* Legenda pływa, żeby zajęła całą szerokość — inaczej przeglądarki ignorują układ flex. */}
      <legend className="float-left mb-4 flex w-full items-baseline justify-between gap-4">
        <span className="shrink-0 text-[0.9375rem] font-medium">
          <span className="tabular mr-2 text-sm text-ink-faint">{String(number).padStart(2, '0')}</span>
          {title}
        </span>
        {value && <span className="min-w-0 truncate text-right text-sm text-ink-soft">{value}</span>}
      </legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  )
}

const signed = (amount: number) => (amount === 0 ? 'w cenie' : `${amount > 0 ? '+' : '−'}${formatPLN(Math.abs(amount))}`)

function SideIcon({ side }: { side: Side }) {
  return (
    <svg aria-hidden="true" className={cn('h-7 w-11 text-ink', side === 'left' && '-scale-x-100')} fill="none" viewBox="0 0 44 28">
      <path d="M2 3h40v22h-11V13H2z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M2 7.5h40" stroke="currentColor" strokeOpacity=".4" />
    </svg>
  )
}

/**
 * Wybór tkaniny, koloru i — zależnie od modelu — rozmiaru, strony szezlonga lub nóżek. Każda opcja pokazuje, ile kosztuje,
 * zanim klient ją kliknie — bez zgadywania i bez niespodzianek w koszyku.
 */
export function Configurator({
  options,
  resolved,
  basePrice,
  onChange,
  samplesEnabled,
  customMade,
  photoColors,
  photoColorId,
  onPhotoColor,
  onStandard,
  versions = [],
}: Props) {
  let step = 0
  const { fabric: chosenFabric, color: chosenColor } = resolved
  const photoColor = chosenFabric ? undefined : photoColors.find((item) => item.id === photoColorId)
  const firstPhotoColor = photoColors.find((item) => item.available)

  // Materac wybiera się w dwóch krokach: powierzchnia spania, a potem wysokość (jeśli model ma więcej niż jedną).
  const { size } = resolved
  const sizes = options.sizes ?? []
  const areas = smallest(sizes, areaId)
  const heights = smallest(sizes, (item) => item.height).filter((item) => item.height !== null)
  /** Ten sam materac po zmianie jednej cechy; druga zostaje, jeśli producent robi takie połączenie. */
  const sizeWith = (area: string, height: number | null) =>
    sizes.find((item) => item.available && areaId(item) === area && item.height === height) ?? sizes.find((item) => item.available && areaId(item) === area)
  const version = versions.find((item) => item.id === photoColorId)

  return (
    <div className="mt-8 grid gap-6">
      {size && areas.length > 1 && (
        <Step number={++step} title="Rozmiar" value={<span className="text-ink">{areaName(size)}</span>}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {areas.map((area) => {
              const option = sizeWith(areaId(area), size.height)
              return (
                <label
                  className={cn('choice flex min-h-14 flex-col justify-center px-3.5 py-2', !option && 'cursor-not-allowed opacity-45')}
                  key={area.id}
                  title={option ? undefined : `${areaName(area)} — niedostępny`}
                >
                  <input
                    checked={areaId(area) === areaId(size)}
                    className="sr-only"
                    disabled={!option}
                    name="rozmiar"
                    onChange={() => option && onChange({ mattress: option.id })}
                    type="radio"
                    value={areaId(area)}
                  />
                  <span className="tabular text-[0.9375rem] leading-snug font-medium whitespace-nowrap">{areaName(area)}</span>
                  <span className="tabular text-[0.8125rem] text-ink-soft">{option ? formatPLN(basePrice + option.priceDelta) : 'niedostępny'}</span>
                </label>
              )
            })}
          </div>
        </Step>
      )}

      {size && heights.length > 1 && (
        <Step number={++step} title="Wysokość" value={<span className="text-ink">{String(size.height).replace('.', ',')} cm</span>}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {heights.map(({ height }) => {
              const option = sizes.find((item) => item.available && areaId(item) === areaId(size) && item.height === height)
              const label = `${String(height).replace('.', ',')} cm`
              return (
                <label
                  className={cn('choice flex min-h-14 flex-col justify-center px-3.5 py-2', !option && 'cursor-not-allowed opacity-45')}
                  key={height}
                  title={option ? undefined : `${label} — niedostępna w rozmiarze ${areaName(size)}`}
                >
                  <input
                    checked={height === size.height}
                    className="sr-only"
                    disabled={!option}
                    name="wysokosc"
                    onChange={() => option && onChange({ mattress: option.id })}
                    type="radio"
                    value={String(height)}
                  />
                  <span className="tabular text-[0.9375rem] leading-snug font-medium whitespace-nowrap">{label}</span>
                  <span className="tabular text-[0.8125rem] text-ink-soft">{option ? formatPLN(basePrice + option.priceDelta) : 'niedostępna'}</span>
                </label>
              )
            })}
          </div>
        </Step>
      )}

      {versions.length > 1 && version && (
        <Step number={++step} title={versionLabel(version.name).label} value={<span className="text-ink">{versionLabel(version.name).value}</span>}>
          <div className="flex flex-wrap gap-2">
            {versions.map((item) => (
              <label
                className={cn('choice flex h-11 items-center gap-2.5 rounded-full pr-4 pl-3', !item.available && 'cursor-not-allowed opacity-45')}
                key={item.id}
                title={item.available ? undefined : `${versionLabel(item.name).value} — niedostępny`}
              >
                <input
                  checked={item.id === version.id}
                  className="sr-only"
                  disabled={!item.available}
                  name="wersja"
                  onChange={() => onPhotoColor(item.id)}
                  type="radio"
                  value={item.id}
                />
                <span aria-hidden="true" className="size-5 rounded-full ring-1 ring-black/10" style={{ backgroundColor: item.swatchColor }} />
                <span className="text-sm font-medium whitespace-nowrap">{versionLabel(item.name).value}</span>
              </label>
            ))}
          </div>
        </Step>
      )}

      {options.fabrics.length > 0 && ((chosenFabric && chosenColor) || photoColor) && (
        <Step
          number={++step}
          title="Tkanina i kolor"
          value={
            chosenFabric ? (
              <>
                {chosenFabric.name} <span className="text-ink">{chosenColor?.name}</span>
              </>
            ) : (
              <span className="text-ink">{photoColor?.name}</span>
            )
          }
        >
          <div className="flex flex-wrap gap-2">
            {firstPhotoColor && (
              <label className="choice flex h-11 items-center gap-2 rounded-full px-4">
                <input
                  checked={!chosenFabric}
                  className="sr-only"
                  name="tkanina"
                  onChange={() => onPhotoColor(firstPhotoColor.id)}
                  type="radio"
                  value="ze-zdjec"
                />
                <span className="text-sm font-medium whitespace-nowrap">Kolor ze zdjęć</span>
                <span className="text-[0.8125rem] whitespace-nowrap text-ink-soft">w cenie</span>
              </label>
            )}
            {options.fabrics.map((fabric) => {
              const surcharge = fabricSurcharge(basePrice, fabric.surchargePercent)
              return (
                <label className="choice flex h-11 items-center gap-2 rounded-full px-4" key={fabric.id}>
                  <input
                    checked={fabric.id === chosenFabric?.id}
                    className="sr-only"
                    name="tkanina"
                    onChange={() => {
                      const color = fabric.colors.find((item) => item.available)
                      onChange({ fabric: fabric.id, color: color?.id })
                    }}
                    type="radio"
                    value={fabric.id}
                  />
                  <span className="text-sm font-medium whitespace-nowrap">{fabric.name}</span>
                  <span className="tabular text-[0.8125rem] whitespace-nowrap text-ink-soft">
                    {fabric.typeLabel.toLowerCase()} · {signed(surcharge)}
                  </span>
                </label>
              )
            })}
          </div>

          {chosenFabric && (chosenFabric.description || chosenFabric.features.length > 0) && (
            <div className="mt-4">
              {chosenFabric.description && <p className="max-w-[52ch] text-sm text-ink-soft">{chosenFabric.description}</p>}
              {(chosenFabric.supplier || chosenFabric.weight || chosenFabric.composition) && (
                <p className="mt-1.5 text-[0.8125rem] text-ink-faint">
                  {[chosenFabric.supplier && `Tkanina ${chosenFabric.supplier}`, chosenFabric.composition, chosenFabric.weight]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
              {chosenFabric.features.length > 0 && (
                <ul className="mt-2.5 flex flex-wrap gap-1.5">
                  {chosenFabric.features.map((feature) => (
                    <li className="rounded-full bg-stage px-2.5 py-1 text-xs font-medium text-ink-soft" key={feature.value}>
                      {feature.label}
                    </li>
                  ))}
                  {chosenFabric.martindale && (
                    <li className="tabular rounded-full bg-stage px-2.5 py-1 text-xs font-medium text-ink-soft">
                      {new Intl.NumberFormat('pl-PL', { useGrouping: 'always' } as Intl.NumberFormatOptions).format(chosenFabric.martindale)} cykli
                      Martindale
                    </li>
                  )}
                </ul>
              )}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-x-3.5 gap-y-3.5" role="presentation">
            {!chosenFabric &&
              photoColors.map((item) => (
                <label className="swatch-choice" key={item.id} title={item.available ? item.name : `${item.name} — niedostępny`}>
                  <input
                    checked={item.id === photoColorId}
                    className="peer sr-only"
                    disabled={!item.available}
                    name="kolor"
                    onChange={() => onPhotoColor(item.id)}
                    type="radio"
                    value={item.id}
                  />
                  <span aria-hidden="true" className="fabric block size-11" style={{ backgroundColor: item.swatchColor }} />
                  <span className="sr-only">
                    {item.name}
                    {item.available ? '' : ' (niedostępny)'}
                  </span>
                </label>
              ))}
            {chosenFabric?.colors.map((color) => (
              <label
                className="swatch-choice"
                key={color.id}
                title={`${chosenFabric.name} ${color.name}${color.available ? '' : ' — niedostępny'}`}
              >
                <input
                  checked={color.id === chosenColor?.id}
                  className="peer sr-only"
                  disabled={!color.available}
                  name="kolor"
                  onChange={() => onChange({ color: color.id })}
                  type="radio"
                  value={color.id}
                />
                <FabricSwatch className="size-11" color={color.swatchColor} imageUrl={color.imageUrl} type={chosenFabric.type} />
                <span className="sr-only">
                  {chosenFabric.name} {color.name}
                  {color.available ? '' : ' (niedostępny)'}
                </span>
              </label>
            ))}
          </div>

          {/* O prawie do zwrotu mówimy w chwili wyboru, a nie dopiero w koszyku. */}
          <div aria-live="polite" className="mt-5 rounded-xl bg-stage/60 px-4 py-3.5 text-sm">
            {customMade ? (
              <>
                <p className="font-medium">Szyjemy na Twoje zamówienie</p>
                <p className="mt-1 text-ink-soft">
                  To inna tkanina niż na zdjęciach, dlatego takiego mebla nie można zwrócić bez podania przyczyny. Reklamacja działa normalnie.
                </p>
                {onStandard && (
                  <button className="link-line mt-2 font-medium" onClick={onStandard} type="button">
                    Wróć do koloru ze zdjęć (14 dni na zwrot)
                  </button>
                )}
              </>
            ) : (
              <>
                <p className="font-medium">Kolor ze zdjęć — 14 dni na zwrot</p>
                <p className="mt-1 text-ink-soft">Mebel w innej tkaninie szyjemy na zamówienie, bez możliwości zwrotu.</p>
              </>
            )}
          </div>

          {samplesEnabled && (
            <Link
              className="group mt-5 inline-flex items-center gap-1.5 text-sm font-medium"
              href={chosenFabric && chosenColor ? `/tkaniny?probka=${chosenFabric.id}-${chosenColor.id}` : '/tkaniny'}
            >
              <span className="link-line">{chosenFabric ? 'Zamów bezpłatną próbkę tego koloru' : 'Zamów bezpłatne próbki innych tkanin'}</span>
              <ArrowRight aria-hidden="true" className="transition-transform duration-200 ease-out group-hover:translate-x-0.5" size={15} />
            </Link>
          )}
        </Step>
      )}

      {options.legs.length > 1 && resolved.legs && (
        <Step number={++step} title="Nóżki" value={resolved.legs.name}>
          <div className="flex flex-wrap gap-2">
            {options.legs.map((legs) => (
              <label className="choice flex h-11 items-center gap-2.5 rounded-full pr-4 pl-2.5" key={legs.id}>
                <input
                  checked={legs.id === resolved.legs?.id}
                  className="sr-only"
                  name="nozki"
                  onChange={() => onChange({ legs: legs.id })}
                  type="radio"
                  value={legs.id}
                />
                <span
                  aria-hidden="true"
                  className="size-6 rounded-full ring-1 ring-black/10"
                  style={{
                    background: `radial-gradient(circle at 32% 28%, rgb(255 255 255 / 0.45), transparent 48%), ${legs.swatchColor}`,
                  }}
                />
                <span className="text-sm font-medium whitespace-nowrap">{legs.name}</span>
                <span className="tabular text-[0.8125rem] whitespace-nowrap text-ink-soft">{signed(legs.priceDelta)}</span>
              </label>
            ))}
          </div>
        </Step>
      )}

      {options.sideChoice && resolved.side && (
        <Step number={++step} title="Strona szezlonga" value={resolved.side === 'left' ? 'Po lewej' : 'Po prawej'}>
          <div className="grid grid-cols-2 gap-2">
            {(['left', 'right'] as const).map((side) => (
              <label className="choice flex items-center gap-3 px-3.5 py-3" key={side}>
                <input
                  checked={resolved.side === side}
                  className="sr-only"
                  name="strona"
                  onChange={() => onChange({ side })}
                  type="radio"
                  value={side}
                />
                <SideIcon side={side} />
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] leading-snug font-medium">{side === 'left' ? 'Po lewej' : 'Po prawej'}</span>
                  <span className="block text-[0.8125rem] text-ink-soft">
                    {side === options.defaultSide ? 'jak na zdjęciach' : 'odbicie lustrzane'}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-2.5 text-[0.8125rem] text-ink-soft">Stronę określamy, stojąc przodem do mebla.</p>
        </Step>
      )}
    </div>
  )
}
