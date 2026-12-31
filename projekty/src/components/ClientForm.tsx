import { confirmTwice } from '@/ui/action'
import { useRouter } from '@/lib/nav'
import { toast } from 'sonner'
import { useTransition } from 'react'

import { Button } from '@/ui/Button'
import { createProject, deleteProject, updateClient } from '@/lib/actions'
import type { Client, Design } from '@/lib/types'

const FIELDS: Array<{ name: keyof Client; label: string; required?: boolean; type?: string; autoComplete: string; placeholder?: string; wide?: boolean; pattern?: string; title?: string }> = [
  { name: 'title', label: 'Nazwa projektu', required: true, autoComplete: 'off', placeholder: 'np. Kuchnia', wide: true },
  { name: 'firstName', label: 'Imię klienta', required: true, autoComplete: 'off' },
  { name: 'lastName', label: 'Nazwisko klienta', required: true, autoComplete: 'off' },
  { name: 'street', label: 'Ulica, numer domu i mieszkania', required: true, autoComplete: 'off', wide: true },
  { name: 'postalCode', label: 'Kod pocztowy', required: true, autoComplete: 'off', placeholder: '00-000', pattern: '\\d{2}-\\d{3}', title: 'Kod w postaci 00-000' },
  { name: 'city', label: 'Miejscowość', required: true, autoComplete: 'off' },
  { name: 'phone', label: 'Telefon', type: 'tel', autoComplete: 'off' },
  { name: 'email', label: 'E-mail', type: 'email', autoComplete: 'off' },
]

/** Dane klienta. Bez imienia, nazwiska i adresu projektu nie da się założyć. */
export function ClientForm({ id, client, design }: { id?: number; client?: Client; /** Gotowa kuchnia z kreatora. */ design?: Design }) {
  const [pending, start] = useTransition()
  const router = useRouter()
  return (
    <form
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault()
        const data = Object.fromEntries(new FormData(event.currentTarget))
        start(async () => {
          try {
            if (id) {
              const result = await updateClient(id, data)
              if (result.ok) toast(result.message ?? 'Zapisano.')
              else toast.error(result.message)
              return
            }
            const result = await createProject(data, design)
            if (result.ok) router.push(`/projekt/${result.id}${design ? '' : '/zdjecia'}`)
            else toast.error(result.message)
          } catch {
            toast.error('Nie udało się zapisać. Sprawdź internet i spróbuj ponownie.')
          }
        })
      }}
    >
      {FIELDS.map(({ name, label, wide, required, type = 'text', ...field }) => (
        <label className={wide ? 'sm:col-span-2' : undefined} key={name}>
          <span className="field-label">
            {label}
            {!required && <span className="font-normal text-ink-soft"> (nieobowiązkowe)</span>}
          </span>
          <input className="field-input" defaultValue={client?.[name] ?? (design && name === 'title' ? 'Kuchnia' : '')} maxLength={160} name={name} required={required} type={type} {...field} />
        </label>
      ))}
      <div className="sm:col-span-2">
        <Button loading={pending} type="submit" variant="brand">
          {id ? 'Zapisz dane' : 'Utwórz projekt'}
        </Button>
      </div>
    </form>
  )
}

export function DeleteProject({ id, name }: { id: number; name: string }) {
  const [pending, start] = useTransition()
  const router = useRouter()
  return (
    <Button
      loading={pending}
      onClick={() => {
        if (!confirmTwice(`Usunąć projekt „${name}” razem ze zdjęciami, wyceną i zadaniami? Tego nie da się cofnąć.`)) return
        start(async () => {
          const result = await deleteProject(id)
          if (result.ok) router.push('/')
          else toast.error(result.message)
        })
      }}
      variant="secondary"
    >
      Usuń projekt
    </Button>
  )
}
