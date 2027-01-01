import type { Side } from '@/lib/constants'
import { cn } from '@/lib/cn'
import type { DrawingSize } from '@/lib/productInfo'
import type { PartKind } from '@/lib/production/parts'

type Props = {
  size: DrawingSize
  /** Łóżko rysujemy inaczej niż sofę: zagłówek u góry, poduszki i materac. */
  bed?: boolean
  /** Narożnik: po której stronie jest szezlong. */
  side?: Side | null
  corner?: boolean
  /** Numery elementów (karta warsztatowa); zwykły rysunek w sklepie ich nie ma. */
  marks?: Partial<Record<PartKind, string>>
  className?: string
}

const VIEW_W = 360
const MAX_DRAWING_H = 150
const MAX_BED_H = 200
const PAD_X = 40
const PAD_TOP = 34
const PAD_BOTTOM = 14
/** Miejsce na wymiary elementów pod rysunkiem. */
const PAD_LABELS = 32

const cm = (value: number) => `${String(value).replace('.', ',')} cm`

/**
 * Linia wymiarowa z kreskami na końcach. Podpis stoi w przerwie linii (pionowy — obrócony),
 * a gdy odcinek jest na to za krótki, obok niego: pod linią, po jej prawej stronie albo — przy krawędzi rysunku —
 * po zewnętrznej (`outside`: −1 w lewo, 1 w prawo).
 */
type MeasureProps = { x: number; y: number; length: number; label: string; vertical?: boolean; small?: boolean; outside?: -1 | 1 }

function Measure({ x, y, length, label, vertical = false, small = false, outside }: MeasureProps) {
  const tick = small ? 3.5 : 5
  const fontSize = small ? 10.5 : 12
  const gap = label.length * fontSize * 0.55 + 8
  const fits = length >= gap + 8
  const middle = (vertical ? y : x) + length / 2
  const turned = vertical && (fits || Boolean(outside))
  const textX = !vertical ? middle : fits ? x : outside ? x + outside * 11 : x + 6
  const line = fits
    ? vertical
      ? `V${middle - gap / 2} M${x} ${middle + gap / 2} V${y + length}`
      : `H${middle - gap / 2} M${middle + gap / 2} ${y} H${x + length}`
    : vertical
      ? `V${y + length}`
      : `H${x + length}`
  const ticks = vertical
    ? `M${x - tick} ${y} H${x + tick} M${x - tick} ${y + length} H${x + tick}`
    : `M${x} ${y - tick} V${y + tick} M${x + length} ${y - tick} V${y + tick}`
  return (
    <g>
      <path className="text-ink-soft" d={`M${x} ${y} ${line} ${ticks}`} fill="none" stroke="currentColor" strokeOpacity={small ? 0.7 : 1} />
      {!fits && vertical && !outside && <rect fill="var(--color-surface)" height={fontSize + 4} width={gap - 4} x={x + 3} y={middle - fontSize / 2 - 2} />}
      <text
        className="tabular fill-ink"
        fontSize={fontSize}
        fontWeight={500}
        textAnchor={vertical && !turned ? 'start' : 'middle'}
        transform={turned ? `rotate(-90 ${textX} ${middle})` : undefined}
        x={textX}
        y={(vertical ? middle : fits ? y : y + tick + fontSize * 0.75) + fontSize * 0.34}
      >
        {label}
      </text>
    </g>
  )
}

/** Kółko z numerem elementu z listy pod rysunkiem. */
function Mark({ x, y, label }: { x: number; y: number; label: string }) {
  const width = Math.max(18, label.length * 6.4 + 9)
  return (
    <g>
      <rect fill="var(--color-brand)" height={18} rx={9} width={width} x={x - width / 2} y={y - 9} />
      <text className="tabular" fill="var(--color-paper)" fontSize={11} fontWeight={600} textAnchor="middle" x={x} y={y + 3.9}>
        {label}
      </text>
    </g>
  )
}

/** Łóżko z góry: gruby zagłówek, dwie poduszki i brzeg kołdry. */
function BedLines({ x0, y0, w, d }: { x0: number; y0: number; w: number; d: number }) {
  const head = d * 0.065
  const rim = w * 0.04
  const pillowW = (w - rim * 2) / 2 - w * 0.05
  return (
    <g fill="none" stroke="currentColor">
      <path d={`M${x0} ${y0 + head} H${x0 + w}`} strokeOpacity={0.6} />
      <rect height={d - head - rim * 1.6} rx={4} strokeOpacity={0.35} width={w - rim * 2} x={x0 + rim} y={y0 + head + rim * 0.6} />
      {[0, 1].map((index) => (
        <rect
          height={d * 0.17}
          key={index}
          rx={5}
          strokeOpacity={0.45}
          width={pillowW}
          x={x0 + rim + w * 0.033 + index * (pillowW + w * 0.034)}
          y={y0 + head + rim * 1.4}
        />
      ))}
      <path d={`M${x0 + rim} ${y0 + d * 0.36} H${x0 + w - rim}`} strokeOpacity={0.35} />
    </g>
  )
}

/** Podział siedziska na poduchy — mniej więcej jedna na osobę. */
function cushionLines(start: number, end: number, scale: number): number[] {
  const count = Math.max(2, Math.min(3, Math.round((end - start) / (62 * scale))))
  return Array.from({ length: count - 1 }, (_, index) => start + ((end - start) / count) * (index + 1))
}

/** Rzut z góry z naniesionymi wymiarami. */
export function DimensionDrawing({ size, bed = false, side = 'right', corner = false, marks, className }: Props) {
  const scale = Math.min((VIEW_W - PAD_X * 2) / size.width, (bed ? MAX_BED_H : MAX_DRAWING_H) / size.depth)
  const isCorner = !bed && (corner || Boolean(size.bodyDepth || size.chaiseWidth))
  const overall = size.estimated ? 'ok. ' : ''
  const about = size.approximate || size.estimated ? 'ok. ' : ''
  // Podpisy elementów: tylko te, które sprzedawca wpisał w panelu.
  const chaiseLabel = isCorner && size.chaiseWidth ? `${about}${cm(size.chaiseWidth)}` : null
  const bodyLabel = isCorner && size.bodyDepth ? `${about}${cm(size.bodyDepth)}` : null
  // Wysokość rysunku dopasowana do mebla — bez pustego pasa pod prostą sofą.
  const VIEW_H = Math.ceil(PAD_TOP + size.depth * scale + (chaiseLabel ? PAD_LABELS : PAD_BOTTOM))
  const w = size.width * scale
  const d = size.depth * scale
  const x0 = (VIEW_W - w) / 2
  const y0 = PAD_TOP

  // Proporcje elementów mebla: oparcie, boki, poduchy — tylko po to, by rysunek czytał się jak sofa.
  const back = Math.min(22 * scale, d * 0.28)
  const arm = Math.min((size.armWidth ?? Math.max(12, size.width * 0.075)) * scale, w * 0.16)
  const bodyDepth = isCorner ? Math.min((size.bodyDepth ?? Math.round(size.depth * 0.58)) * scale, d) : d
  const chaise = isCorner ? Math.min((size.chaiseWidth ?? Math.round(size.width * 0.36)) * scale, w * 0.6) : 0
  const right = side !== 'left'

  const outline = isCorner
    ? right
      ? `M${x0} ${y0} H${x0 + w} V${y0 + d} H${x0 + w - chaise} V${y0 + bodyDepth} H${x0} Z`
      : `M${x0} ${y0} H${x0 + w} V${y0 + bodyDepth} H${x0 + chaise} V${y0 + d} H${x0} Z`
    : `M${x0} ${y0} H${x0 + w} V${y0 + d} H${x0} Z`

  // Podział siedziska na poduchy (bez szezlonga).
  const seatStart = isCorner ? (right ? x0 + arm : x0 + chaise) : x0 + arm
  const seatEnd = isCorner ? (right ? x0 + w - chaise : x0 + w - arm) : x0 + w - arm

  const seatX = (seatStart + seatEnd) / 2
  const seatY = y0 + back + (bodyDepth - back) / 2
  const markPlaces: Partial<Record<PartKind, Array<[number, number]>>> = bed
    ? {
        headboard: [[x0 + w / 2, y0 + d * 0.0325]],
        rail: [
          [x0, y0 + d * 0.6],
          [x0 + w, y0 + d * 0.6],
        ],
        footboard: [[x0 + w / 2, y0 + d]],
      }
    : {
        seat: [[seatX, seatY - (marks?.sleeper ? 11 : 0)]],
        sleeper: [[seatX, seatY + 13]],
        chaise: [[right ? x0 + w - chaise / 2 : x0 + chaise / 2, y0 + d * 0.72]],
        back: [[seatX + 26, y0 + back / 2]],
        headrest: [[seatX - 26, y0 + back / 2]],
        arm: [...(!isCorner || right ? [[x0 + arm / 2, seatY] as [number, number]] : []), ...(!isCorner || !right ? [[x0 + w - arm / 2, seatY] as [number, number]] : [])],
      }

  return (
    <figure className={cn('m-0', className)}>
      <svg
        aria-label={[
          `Rzut z góry: szerokość ${overall}${cm(size.width)}, ${bed ? 'długość' : 'głębokość'} ${overall}${cm(size.depth)}`,
          chaiseLabel && `szezlong ${chaiseLabel} szerokości`,
          bodyLabel && `głębokość bez szezlonga ${bodyLabel}`,
        ]
          .filter(Boolean)
          .join(', ')}
        className="drawing block h-auto w-full text-ink"
        role="img"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      >
        <path d={outline} fill="var(--color-surface)" stroke="currentColor" strokeLinejoin="round" strokeWidth={1.25} />
        {bed && <BedLines d={d} w={w} x0={x0} y0={y0} />}
        {!bed && (
          <>
            {/* Oparcie */}
            <path
              d={`M${x0 + (isCorner && !right ? 0 : arm)} ${y0 + back} H${x0 + w - (isCorner && right ? 0 : arm)}`}
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.45}
            />
            {/* Boki */}
            {(!isCorner || right) && (
              <path d={`M${x0 + arm} ${y0 + back} V${y0 + bodyDepth}`} fill="none" stroke="currentColor" strokeOpacity={0.45} />
            )}
            {(!isCorner || !right) && (
              <path d={`M${x0 + w - arm} ${y0 + back} V${y0 + bodyDepth}`} fill="none" stroke="currentColor" strokeOpacity={0.45} />
            )}
            {isCorner && (
              <path
                d={right ? `M${x0 + w - chaise} ${y0 + back} V${y0 + bodyDepth}` : `M${x0 + chaise} ${y0 + back} V${y0 + bodyDepth}`}
                fill="none"
                stroke="currentColor"
                strokeDasharray="3 3"
                strokeOpacity={0.4}
              />
            )}
            {cushionLines(seatStart, seatEnd, scale).map((x) => (
              <path d={`M${x} ${y0 + back} V${y0 + bodyDepth}`} fill="none" key={x} stroke="currentColor" strokeOpacity={0.22} />
            ))}
          </>
        )}

        {marks &&
          Object.entries(markPlaces).flatMap(([kind, places]) => {
            const label = marks[kind as PartKind]
            return label ? places.map(([x, y]) => <Mark key={`${kind}-${x}`} label={label} x={x} y={y} />) : []
          })}

        <Measure label={`${overall}${cm(size.width)}`} length={w} x={x0} y={y0 - 16} />
        {/* Pełna głębokość zawsze po stronie szezlonga, a głębokość samego siedziska — po przeciwnej. */}
        <Measure label={`${overall}${cm(size.depth)}`} length={d} outside={isCorner && !right ? -1 : 1} vertical x={isCorner && !right ? x0 - 14 : x0 + w + 14} y={y0} />
        {bodyLabel && <Measure label={bodyLabel} length={bodyDepth} outside={right ? -1 : 1} small vertical x={right ? x0 - 14 : x0 + w + 14} y={y0} />}
        {chaiseLabel && <Measure label={chaiseLabel} length={chaise} small x={right ? x0 + w - chaise : x0} y={y0 + d + 12} />}
      </svg>
    </figure>
  )
}

/** Widok z przodu: wysokość całości, siedziska, boku i nóżek oraz szerokość boku. */
export function FrontDrawing({ size, side = 'right', corner = false, className }: Omit<Props, 'bed'>) {
  const { height, seatHeight, armHeight, armWidth } = size
  if (!height || !seatHeight || !armHeight || !armWidth) return null

  const scale = Math.min((VIEW_W - PAD_X * 2) / size.width, MAX_DRAWING_H / height)
  const w = size.width * scale
  const x0 = (VIEW_W - w) / 2
  const top = 12
  const floor = top + height * scale
  const VIEW_H = Math.ceil(floor + PAD_LABELS)
  const up = (value: number) => floor - value * scale
  const right = side !== 'left'
  const overall = size.estimated ? 'ok. ' : ''
  const about = size.approximate || size.estimated ? 'ok. ' : ''

  const legHeight = size.legHeight ?? 0
  const legs = Math.max(legHeight * scale, 0)
  const arm = armWidth * scale
  const chaise = corner ? Math.min((size.chaiseWidth ?? Math.round(size.width * 0.36)) * scale, w * 0.6) : 0
  // Rysujemy wersję z szezlongiem po prawej i w razie potrzeby odbijamy ją w poziomie.
  const flip = (x: number, width = 0) => (right ? x0 + x : x0 + w - x - width)
  const seatEnd = corner ? w - chaise : w - arm
  const box = (x: number, width: number, from: number, to: number) => ({ x: flip(x, width), width, y: up(to), height: (to - from) * scale })
  const backTop = height
  const headrest = seatHeight + (height - seatHeight) * 0.62
  const middle = (arm + seatEnd) / 2
  const leg = (x: number) => <rect {...box(x, 5, 0, legHeight)} fill="currentColor" fillOpacity={0.75} key={x} stroke="none" />

  return (
    <figure className={cn('m-0', className)}>
      <svg
        aria-label={[
          `Widok z przodu: wysokość ${overall}${cm(height)}`,
          `siedzisko ${about}${cm(seatHeight)}`,
          `bok ${about}${cm(armHeight)} wysokości i ${about}${cm(armWidth)} szerokości`,
          legHeight > 0 && `nóżki ${about}${cm(legHeight)}`,
        ]
          .filter(Boolean)
          .join(', ')}
        className="drawing block h-auto w-full text-ink"
        role="img"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      >
        <path d={`M${x0 - 6} ${floor} H${x0 + w + 6}`} stroke="currentColor" strokeOpacity={0.25} />
        {legHeight > 0 && [6, w - 11, ...(corner ? [w - chaise + 4] : [])].map(leg)}
        <g fill="var(--color-surface)" stroke="currentColor" strokeLinejoin="round" strokeWidth={1.25}>
          {/* Oparcie z zagłówkami, za nim reszta mebla */}
          <rect {...box(arm * 0.9, w - arm * (corner ? 0.9 : 1.8), seatHeight, backTop)} rx={3} />
          <path d={`M${flip(arm * 0.9)} ${up(headrest)} H${flip(w - (corner ? 0 : arm * 0.9))}`} fill="none" strokeOpacity={0.4} strokeWidth={1} />
          <rect {...box(arm * 0.9, w - arm * (corner ? 0.9 : 1.8), legHeight, seatHeight)} rx={2} />
          <path
            d={`M${flip(arm)} ${up(legHeight + (seatHeight - legHeight) * 0.5)} H${flip(seatEnd)}`}
            fill="none"
            strokeOpacity={0.4}
            strokeWidth={1}
          />
          {corner && <rect {...box(w - chaise, chaise, legHeight, seatHeight)} rx={2} />}
          <rect {...box(0, arm, legHeight, armHeight)} rx={4} />
          {!corner && <rect {...box(w - arm, arm, legHeight, armHeight)} rx={4} />}
        </g>

        <Measure label={`${overall}${cm(height)}`} length={height * scale} outside={right ? 1 : -1} vertical x={flip(w + 14)} y={top} />
        <Measure label={`${about}${cm(armHeight)}`} length={armHeight * scale} outside={right ? -1 : 1} small vertical x={flip(-14)} y={up(armHeight)} />
        <Measure label={`${about}${cm(seatHeight)}`} length={seatHeight * scale} small vertical x={flip(middle)} y={up(seatHeight)} />
        <Measure label={`${about}${cm(armWidth)}`} length={arm} small x={flip(0, arm)} y={floor + 10} />
        {legs > 0 && (
          <>
            <path
              className="text-ink-soft"
              d={`M${flip(w - 26)} ${floor} V${up(legHeight)} M${flip(w - 26) - 3.5} ${floor} H${flip(w - 26) + 3.5} M${flip(w - 26) - 3.5} ${up(legHeight)} H${flip(w - 26) + 3.5}`}
              fill="none"
              stroke="currentColor"
            />
            <text className="tabular fill-ink" fontSize={10.5} fontWeight={500} textAnchor="middle" x={flip(w - 38)} y={floor + 21}>
              nóżki {about}
              {cm(legHeight)}
            </text>
          </>
        )}
      </svg>
    </figure>
  )
}
