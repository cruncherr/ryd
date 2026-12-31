import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

/** Wstążka narzędzi: zakładki u góry, pod nimi przyciski z ikoną i podpisem. Na telefonie przewija się w bok. */
export function Ribbon<T extends string>({ tabs, value, onChange, lead, aside, children }: { tabs: ReadonlyArray<{ value: T; label: string }>; value: T; onChange: (value: T) => void; lead?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="border-b border-line bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-line pr-2">
        <div aria-label="Zakładki narzędzi" className="scroll-row !my-0 flex min-w-0" role="group">
          {tabs.map((tab) => (
            <button aria-pressed={value === tab.value} className={cn('min-h-10 shrink-0 border-b-2 px-3.5 text-sm font-medium', value === tab.value ? 'border-ink' : 'border-transparent text-ink-soft')} key={tab.value} onClick={() => onChange(tab.value)} type="button">
              {tab.label}
            </button>
          ))}
        </div>
        {aside}
      </div>
      <div className="scroll-row !my-0 flex items-stretch gap-1 px-2 py-1.5">
        {lead}
        {children}
      </div>
    </div>
  )
}

export function Tool({ icon: Icon, label, title, onClick, disabled, pressed }: { icon: LucideIcon; label: string; title?: string; onClick: () => void; disabled?: boolean; pressed?: boolean }) {
  return (
    <button
      aria-pressed={pressed}
      className={cn('pressable flex min-h-13 min-w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium whitespace-nowrap disabled:opacity-35', pressed ? 'bg-ink text-paper' : 'hover:bg-ink/6')}
      disabled={disabled}
      onClick={onClick}
      title={title}
      type="button"
    >
      <Icon aria-hidden="true" size={18} strokeWidth={1.6} />
      {label}
    </button>
  )
}

export const Divider = () => <span aria-hidden="true" className="mx-1 w-px shrink-0 bg-line" />
