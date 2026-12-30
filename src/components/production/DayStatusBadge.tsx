import { cn } from '@/lib/cn'
import { DAY_STATUSES, type DayStatus } from '@/lib/production/pay'

const STYLES: Record<DayStatus, string> = {
  draft: 'border border-line-strong',
  submitted: 'bg-stage',
  returned: 'bg-notice',
  approved: 'bg-success text-white',
}

export function DayStatusBadge({ status }: { status: DayStatus }) {
  return <span className={cn('inline-flex h-7 items-center rounded-full px-3 text-[0.8125rem] font-medium whitespace-nowrap', STYLES[status])}>{DAY_STATUSES.find((item) => item.value === status)?.label}</span>
}
