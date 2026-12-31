import type { Sheet } from '@/lib/projects/nesting'
import type { Board } from '@/lib/projects/types'

/** Rysunek rozkroju jednego arkusza. */
export function SheetDrawing({ sheet, material, index }: { sheet: Sheet; material: Board; index: number }) {
  const { sheetLength: length, sheetWidth: width } = material
  return (
    <figure className="break-inside-avoid">
      <svg aria-label={`Arkusz ${index}: ${sheet.placements.length} formatek`} className="h-auto w-full border border-line-strong bg-stage" role="img" viewBox={`0 0 ${length} ${width}`}>
        {sheet.placements.map((item, key) => {
          const type = Math.min(64, item.width * 0.55, item.length * 0.16)
          const upright = item.width > item.length * 1.6 && item.length < 260
          const [cx, cy] = [item.x + item.length / 2, item.y + item.width / 2]
          const size = upright ? Math.min(64, item.length * 0.55, item.width * 0.16) : type
          return (
            <g key={key}>
              <rect fill="#ffffff" height={item.width} stroke="#1c1a18" strokeWidth={5} width={item.length} x={item.x} y={item.y} />
              {size >= 16 && (
                <text fill="#1c1a18" fontSize={size} textAnchor="middle" transform={upright ? `rotate(-90 ${cx} ${cy})` : undefined} x={cx} y={cy + size * 0.35}>
                  {item.code} · {item.length}×{item.width}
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
