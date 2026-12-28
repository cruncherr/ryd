import { cn } from '@/lib/cn'

const STAR = 'M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z'

type Props = {
  /** Ocena 0–5, także ułamkowa (np. średnia 4,6). */
  value: number
  /** Rozmiar gwiazdki w pikselach. */
  size?: number
  className?: string
}

/**
 * Pięć gwiazdek; wypełnienie odpowiada ocenie co do części gwiazdki. Czysto wizualne —
 * ocenę słownie podaje zawsze tekst obok (dla czytników ekranu i przy wyszukiwaniu).
 */
export function Stars({ value, size = 16, className }: Props) {
  const clamped = Math.max(0, Math.min(5, value))
  return (
    // w-fit: wypełnienie to procent szerokości pojemnika, więc pojemnik nie może się rozciągnąć (np. w kolumnie flex)
    // — inaczej ocena 4 wyglądałaby jak 5.
    <span aria-hidden="true" className={cn('relative inline-flex w-fit shrink-0', className)} data-stars={clamped} style={{ height: size }}>
      <span className="flex gap-[2px] text-line-strong">
        {Array.from({ length: 5 }, (_, index) => (
          <svg fill="currentColor" height={size} key={index} viewBox="0 0 24 24" width={size}>
            <path d={STAR} />
          </svg>
        ))}
      </span>
      <span className="absolute inset-0 flex gap-[2px] overflow-hidden text-star" style={{ width: `${(clamped / 5) * 100}%` }}>
        {Array.from({ length: 5 }, (_, index) => (
          <svg className="shrink-0" fill="currentColor" height={size} key={index} viewBox="0 0 24 24" width={size}>
            <path d={STAR} />
          </svg>
        ))}
      </span>
    </span>
  )
}
