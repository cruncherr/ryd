import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { Logo } from '@/components/brand/Logo'
import { LoginForm } from '@/components/production/LoginForm'
import { getViewer } from '@/lib/production/session'

export const metadata: Metadata = { title: 'Logowanie' }

export default async function LoginPage() {
  const viewer = await getViewer()
  if (viewer) redirect(viewer.role === 'owner' ? '/praca/pulpit' : '/praca')
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-12">
      <Logo className="h-4 w-auto self-start text-brand" name="VELURO" />
      <h1 className="display-3 mt-8">Panel pracy</h1>
      <p className="mt-3 text-ink-soft">Pracownik wpisuje nazwę użytkownika od szefa, a szef swój adres e-mail.</p>
      <LoginForm />
    </main>
  )
}
