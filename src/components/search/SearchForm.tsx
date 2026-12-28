import { Search } from 'lucide-react'

import { cn } from '@/lib/cn'

/** Pole wyszukiwania na stronie wyników — zwykły formularz, działa też bez JavaScriptu. */
export function SearchForm({ defaultValue, className }: { defaultValue?: string; className?: string }) {
  return (
    <form action="/szukaj" className={cn('relative', className)} role="search">
      <label className="sr-only" htmlFor="szukaj-strona">
        Szukaj w sklepie
      </label>
      <input
        autoComplete="off"
        className="field-input h-14 rounded-full pr-14 pl-6 text-[1.0625rem]"
        defaultValue={defaultValue}
        id="szukaj-strona"
        key={defaultValue}
        maxLength={80}
        name="q"
        placeholder="np. zielony fotel"
        type="search"
      />
      <button aria-label="Szukaj" className="icon-btn absolute top-1.5 right-1.5" type="submit">
        <Search aria-hidden="true" size={20} strokeWidth={1.6} />
      </button>
    </form>
  )
}
