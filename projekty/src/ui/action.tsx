import { useTransition, type ReactNode } from 'react'
import { toast } from 'sonner'

export type ActionResult = { ok: true; message?: string } | { ok: false; message: string }

/** Uruchamia zapis, pilnuje podwójnych kliknięć i mówi, co się stało. */
export function useAction() {
  const [pending, start] = useTransition()
  const run = (action: () => Promise<ActionResult>, after?: () => void) =>
    start(async () => {
      try {
        const result = await action()
        if (result.ok) {
          if (result.message) toast(result.message)
          after?.()
        } else toast.error(result.message)
      } catch {
        toast.error('Nie udało się zapisać. Sprawdź internet i spróbuj ponownie.')
      }
    })
  return { pending, run }
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-panel)] border border-dashed border-line-strong px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-[46ch] text-ink-soft">{children}</div>}
    </div>
  )
}

let asked = { text: '', at: 0 }
/** Potwierdzenie bez okna przeglądarki, którego strona w Claude nie pokazuje: ten sam przycisk trzeba nacisnąć drugi raz. */
export function confirmTwice(text: string): boolean {
  const sure = asked.text === text && Date.now() - asked.at < 8000
  asked = sure ? { text: '', at: 0 } : { text, at: Date.now() }
  if (!sure) toast(`${text} Kliknij jeszcze raz, żeby potwierdzić.`, { duration: 8000, position: 'top-center' })
  return sure
}
