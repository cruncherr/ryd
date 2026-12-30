import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Logo } from '@/components/brand/Logo'
import { LoginForm } from '@/components/production/LoginForm'
import { getViewer } from '@/lib/production/session'

export const metadata: Metadata = { title: 'Logowanie' }

export default async function LoginPage() {
  const viewer = await getViewer()
  if (viewer) redirect(viewer.role === 'owner' ? '/praca/zatwierdzanie' : '/praca')
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-12">
      <Logo className="h-4 w-auto self-start text-brand" name="VELURO" />
      <h1 className="display-3 mt-8">Panel pracy</h1>
      <p className="mt-3 text-ink-soft">Zaloguj się nazwą użytkownika i hasłem od właściciela.</p>
      <LoginForm />
      <p className="mt-8 border-t border-line pt-5 text-sm text-ink-soft">
        Jesteś właścicielem?{' '}
        <Link className="font-medium text-ink underline underline-offset-4" href="/admin" prefetch={false}>
          Zaloguj się w panelu sklepu
        </Link>
        , a potem wróć na tę stronę.
      </p>
    </main>
  )
}
