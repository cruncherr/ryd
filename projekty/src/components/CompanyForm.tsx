import { saveCompany } from '@/lib/actions'
import type { Company } from '@/lib/types'
import { useAction } from '@/ui/action'
import { Button } from '@/ui/Button'

const FIELDS: Array<{ name: keyof Company; label: string; max: number; wide?: boolean }> = [
  { name: 'name', label: 'Nazwa firmy', max: 160, wide: true },
  { name: 'street', label: 'Ulica i numer', max: 160, wide: true },
  { name: 'postalCode', label: 'Kod pocztowy', max: 10 },
  { name: 'city', label: 'Miejscowość', max: 120 },
  { name: 'nip', label: 'NIP', max: 20 },
  { name: 'phone', label: 'Telefon', max: 40 },
]

/** Dane wykonawcy, które klient widzi na ofercie. */
export function CompanyForm({ company }: { company: Company }) {
  const { pending, run } = useAction()
  return (
    <form
      className="mt-16 grid max-w-2xl gap-5 border-t border-line pt-8 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault()
        const data = Object.fromEntries(new FormData(event.currentTarget))
        run(() => saveCompany(data))
      }}
    >
      <h2 className="display-4 sm:col-span-2">Twoja firma na ofercie</h2>
      {FIELDS.map(({ name, label, max, wide }) => (
        <label className={wide ? 'sm:col-span-2' : undefined} key={name}>
          <span className="field-label">{label}</span>
          <input autoComplete="off" className="field-input" defaultValue={company[name]} maxLength={max} name={name} required={name === 'name'} />
        </label>
      ))}
      <Button className="justify-self-start" loading={pending} type="submit" variant="secondary">Zapisz dane firmy</Button>
    </form>
  )
}
