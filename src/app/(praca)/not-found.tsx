import { ButtonLink } from '@/components/ui/Button'

export default function NotFound() {
  return (
    <div className="py-16">
      <h1 className="display-3">Nie ma tu takiej strony</h1>
      <p className="mt-3 max-w-[50ch] text-ink-soft">Mebel mógł zostać usunięty albo adres jest niepełny.</p>
      <ButtonLink className="mt-6" href="/praca">
        Wróć do panelu
      </ButtonLink>
    </div>
  )
}
