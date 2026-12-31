import type { Sheet } from '@/lib/nesting'
import type { Board } from '@/lib/types'

const mm = (value: number): string => String(value).replace('.', ',')

/** Rysunek rozkroju jednego arkusza. */
export function SheetDrawing({ sheet, material, index }: { sheet: Sheet; material: Board; index: number }) {
  const { sheetLength: length, sheetWidth: width } = material
  return (
    <figure className="break-inside-avoid">
      <svg aria-label={`Arkusz ${index}: ${sheet.placements.length} formatek`} className="h-auto w-full border border-line-strong bg-stage" role="img" viewBox={`0 0 ${length} ${width}`}>
        {sheet.placements.map((item, key) => {
          const label = `${item.code} · ${mm(item.length)}×${mm(item.width)}`
          // Napis biegnie wzdłuż dłuższego boku i nie wychodzi poza formatkę.
          const upright = item.width > item.length
          const [long, short] = upright ? [item.width, item.length] : [item.length, item.width]
          const size = Math.min(64, short * 0.55, (long * 0.92) / (label.length * 0.56))
          const [cx, cy] = [item.x + item.length / 2, item.y + item.width / 2]
          return (
            <g key={key}>
              <rect fill="#ffffff" height={item.width} stroke="#1c1a18" strokeWidth={5} width={item.length} x={item.x} y={item.y} />
              {size >= 16 && (
                <text fill="#1c1a18" fontSize={size} textAnchor="middle" transform={upright ? `rotate(-90 ${cx} ${cy})` : undefined} x={cx} y={cy + size * 0.35}>
                  {label}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <figcaption className="tabular mt-1.5 text-sm text-ink-soft">
        Arkusz {index} · wykorzystanie {Math.round(sheet.used * 100)}%
      </figcaption>
    </figure>
  )
}
