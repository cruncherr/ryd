import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'

import { addMonths, monthLabel } from '@/lib/production/days'

/** Poprzedni i następny miesiąc; dalej niż `max` nie ma czego oglądać. */
export function MonthSwitch({ base, month, max }: { base: string; month: string; max: string }) {
  return (
    <div className="-ml-3 flex items-center gap-1 sm:ml-0 print:hidden">
      <Link aria-label="Poprzedni miesiąc" className="icon-btn" href={`${base}?miesiac=${addMonths(month, -1)}`}>
        <ChevronLeft aria-hidden="true" size={20} strokeWidth={1.75} />
      </Link>
      <p className="min-w-36 text-center font-medium">{monthLabel(month)}</p>
      {month < max ? (
        <Link aria-label="Następny miesiąc" className="icon-btn" href={`${base}?miesiac=${addMonths(month, 1)}`}>
          <ChevronRight aria-hidden="true" size={20} strokeWidth={1.75} />
        </Link>
      ) : (
        <span className="size-11" />
      )}
    </div>
  )
}
