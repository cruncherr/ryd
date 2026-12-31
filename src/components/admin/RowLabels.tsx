'use client'

import { useRowLabel } from '@payloadcms/ui'

/**
 * Czytelne nagłówki wierszy w panelu: zamiast „Kolor 01” widać „Grafitowy · 8 zdjęć”.
 */

function Label({ children }: { children: React.ReactNode }) {
  return <span style={{ fontWeight: 500 }}>{children}</span>
}

const pad = (rowNumber: number | undefined) => String((rowNumber ?? 0) + 1).padStart(2, '0')

function photosLabel(count: number): string {
  if (count === 1) return '1 zdjęcie'
  const lastDigit = count % 10
  const lastTwo = count % 100
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} zdjęcia`
  return `${count} zdjęć`
}

export function VariantRowLabel() {
  const { data, rowNumber } = useRowLabel<{ name?: string; images?: unknown[]; available?: boolean }>()
  const count = Array.isArray(data?.images) ? data.images.length : 0
  return (
    <Label>
      {data?.name || `Kolor ${pad(rowNumber)}`}
      {count > 0 ? ` · ${photosLabel(count)}` : ''}
      {data?.available === false ? ' · wyłączony' : ''}
    </Label>
  )
}

export function FunctionViewRowLabel() {
  const { data, rowNumber } = useRowLabel<{ label?: string }>()
  return <Label>{data?.label || `Widok ${pad(rowNumber)}`}</Label>
}

export function TitleRowLabel() {
  const { data, rowNumber } = useRowLabel<{ title?: string }>()
  return <Label>{data?.title || `Pozycja ${pad(rowNumber)}`}</Label>
}

export function SpecRowLabel() {
  const { data, rowNumber } = useRowLabel<{ label?: string; value?: string }>()
  if (!data?.label) return <Label>{`Pozycja ${pad(rowNumber)}`}</Label>
  return <Label>{data.value ? `${data.label}: ${data.value}` : data.label}</Label>
}

export function FillingRowLabel() {
  const { data, rowNumber } = useRowLabel<{ part?: string; material?: string; density?: number | null }>()
  if (!data?.part) return <Label>{`Element ${pad(rowNumber)}`}</Label>
  return <Label>{[data.part, data.material, data.density ? `${data.density} kg/m³` : null].filter(Boolean).join(' · ')}</Label>
}

export function NavRowLabel() {
  const { data, rowNumber } = useRowLabel<{ label?: string; url?: string }>()
  if (!data?.label) return <Label>{`Pozycja ${pad(rowNumber)}`}</Label>
  return <Label>{data.url ? `${data.label} → ${data.url}` : data.label}</Label>
}

export function OrderItemRowLabel() {
  const { data, rowNumber } = useRowLabel<{ title?: string; variantName?: string; quantity?: number }>()
  if (!data?.title) return <Label>{`Pozycja ${pad(rowNumber)}`}</Label>
  return (
    <Label>
      {data.quantity ? `${data.quantity} × ` : ''}
      {data.title}
      {data.variantName ? ` · ${data.variantName}` : ''}
    </Label>
  )
}

export function FabricColorRowLabel() {
  const { data, rowNumber } = useRowLabel<{ name?: string; code?: string; swatchColor?: string; available?: boolean }>()
  return (
    <Label>
      {data?.swatchColor && (
        <span
          aria-hidden="true"
          style={{
            display: 'inline-block',
            width: 12,
            height: 12,
            borderRadius: 999,
            background: data.swatchColor,
            marginRight: 8,
            verticalAlign: '-1px',
            boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / 0.15)',
          }}
        />
      )}
      {data?.name || `Kolor ${pad(rowNumber)}`}
      {data?.code ? ` · ${data.code}` : ''}
      {data?.available === false ? ' · wyłączony' : ''}
    </Label>
  )
}

export function OptionRowLabel() {
  const { data, rowNumber } = useRowLabel<{ name?: string; priceDelta?: number }>()
  if (!data?.name) return <Label>{`Opcja ${pad(rowNumber)}`}</Label>
  const delta = typeof data.priceDelta === 'number' && data.priceDelta !== 0 ? ` · +${data.priceDelta} zł` : ''
  return <Label>{`${data.name}${delta}`}</Label>
}

export function SizeRowLabel() {
  const { data, rowNumber } = useRowLabel<{ width?: number; length?: number; height?: number; priceDelta?: number; available?: boolean }>()
  if (!data?.width || !data.length) return <Label>{`Rozmiar ${pad(rowNumber)}`}</Label>
  const delta = typeof data.priceDelta === 'number' && data.priceDelta !== 0 ? ` · +${data.priceDelta} zł` : ''
  return <Label>{`${data.width} × ${data.length} cm${data.height ? `, wys. ${data.height} cm` : ''}${delta}${data.available === false ? ' · niedostępny' : ''}`}</Label>
}

export function PartRowLabel() {
  const { data, rowNumber } = useRowLabel<{ name?: string; quantity?: number; width?: number; depth?: number; height?: number }>()
  const size = [data?.width, data?.depth, data?.height]
  const sizeText = size.some(Boolean) ? ` · ${size.map((value) => value || '?').join(' × ')} cm` : ''
  return (
    <Label>
      {(rowNumber ?? 0) + 1}. {data?.name || 'Element'}
      {data?.quantity && data.quantity > 1 ? ` × ${data.quantity}` : ''}
      {sizeText}
    </Label>
  )
}

export function WorkEntryRowLabel() {
  const { data, rowNumber } = useRowLabel<{ partName?: string; productTitle?: string; quantity?: number; rate?: number | null }>()
  if (!data?.partName) return <Label>{`Element ${pad(rowNumber)}`}</Label>
  const rate = typeof data.rate === 'number' ? `${data.rate} zł/szt.` : 'brak stawki'
  return <Label>{[`${data.partName} × ${data.quantity ?? 1}`, data.productTitle, rate].filter(Boolean).join(' · ')}</Label>
}

export function StageRowLabel() {
  const { data, rowNumber } = useRowLabel<{ name?: string; days?: number; waitAfter?: number }>()
  if (!data?.name) return <Label>{`Etap ${pad(rowNumber)}`}</Label>
  return <Label>{`${pad(rowNumber)}. ${data.name} · ${data.days ?? 1} dn.${data.waitAfter ? ` + ${data.waitAfter} dn. czekania` : ''}`}</Label>
}
