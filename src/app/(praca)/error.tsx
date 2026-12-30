'use client'

import { useEffect } from 'react'

import { Button } from '@/components/ui/Button'

export default function WorkError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-16">
      <h1 className="display-3">Panel chwilowo nie działa</h1>
      <p className="mt-3 max-w-[50ch] text-ink-soft">Zapisana praca jest bezpieczna. Spróbuj ponownie za chwilę.</p>
      <Button className="mt-6" onClick={() => retry()}>
        Spróbuj ponownie
      </Button>
    </main>
  )
}
