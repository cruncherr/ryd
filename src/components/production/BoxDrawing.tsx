import type { PartSize } from '@/lib/production/parts'

const cm = (value: number | null, about: boolean) => (value === null ? '?' : `${about ? 'ok. ' : ''}${String(value).replace('.', ',')}`)

/** Bryła elementu z wymiarami w cm. Proporcje są prawdziwe, a znak „?” znaczy: wymiaru jeszcze nie podano. */
export function BoxDrawing({ size, name, className }: { size: PartSize; name: string; className?: string }) {
  const known = [size.width, size.depth, size.height].filter((value): value is number => value !== null)
  if (known.length === 0) return null
  const largest = Math.max(...known)
  // Brakujący wymiar rysujemy umownie, a bardzo cienkie elementy lekko pogrubiamy, żeby bryła była czytelna.
  const side = (value: number | null) => Math.max(value ?? largest * 0.4, largest * 0.08)
  const width = side(size.width)
  const height = side(size.height)
  const skew = side(size.depth) * 0.42
  const scale = Math.min(176 / (width + skew), 96 / (height + skew))
  const w = width * scale
  const h = height * scale
  const k = skew * scale
  const x = (260 - w - k) / 2 + 6
  const y = 12 + k
  const text = { fontSize: 13, fontWeight: 500, className: 'tabular fill-ink' }
  const label = [
    size.width !== null && `szerokość ${cm(size.width, size.estimated)} cm`,
    size.depth !== null && `głębokość ${cm(size.depth, size.estimated)} cm`,
    size.height !== null && `wysokość ${cm(size.height, size.estimated)} cm`,
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <svg aria-label={`${name}: ${label}`} className={className} role="img" viewBox={`0 0 260 ${Math.ceil(y + h + 26)}`}>
      <g fill="var(--color-surface)" stroke="currentColor" strokeLinejoin="round" strokeWidth={1.25}>
        <path d={`M${x} ${y} l${k} ${-k} h${w} l${-k} ${k} Z`} />
        <path d={`M${x + w} ${y} l${k} ${-k} v${h} l${-k} ${k} Z`} fill="var(--color-stage)" />
        <rect height={h} width={w} x={x} y={y} />
      </g>
      <text {...text} textAnchor="middle" x={x + w / 2} y={y + h + 18}>
        {cm(size.width, size.estimated)}
      </text>
      <text {...text} textAnchor="end" x={x - 7} y={y + h / 2 + 4.5}>
        {cm(size.height, size.estimated)}
      </text>
      <text {...text} textAnchor="start" x={x + w + k / 2 + 9} y={y + h - k / 2 + 12}>
        {cm(size.depth, size.estimated)}
      </text>
    </svg>
  )
}
