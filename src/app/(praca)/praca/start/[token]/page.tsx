import type { Metadata } from 'next'
import Link from 'next/link'

import { Logo } from '@/components/brand/Logo'
import { SetupForm } from '@/components/production/SetupForm'
import { getPayloadClient } from '@/lib/payload'
import { MIN_OWNER_PASSWORD } from '@/lib/security/password'
import { isSetupOpen } from '@/lib/security/setup'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Konto szefa', referrer: 'no-referrer', robots: { index: false, follow: false } }

export default async function SetupPage({ params }: PageProps<'/praca/start/[token]'>) {
  const { token } = await params
  const open = await isSetupOpen(await getPayloadClient(), token)
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-12">
      <Logo className="h-4 w-auto self-start text-brand" name="VELURO" />
      {open ? (
        <>
          <h1 className="display-3 mt-8">Konto szefa</h1>
          <p className="mt-3 text-ink-soft">Wpisz swój e-mail i wymyśl hasło. Będziesz nimi logować się do całego sklepu. Hasła nie zna nikt poza Tobą.</p>
          <SetupForm minLength={MIN_OWNER_PASSWORD} token={token} />
          <p className="mt-6 text-sm text-ink-soft">Ten link działa tylko raz.</p>
        </>
      ) : (
        <>
          <h1 className="display-3 mt-8">Link już nie działa</h1>
          <p className="mt-3 text-ink-soft">
            Został użyty albo wygasł. Jeśli masz już konto,{' '}
            <Link className="font-medium text-ink underline underline-offset-4" href="/praca/logowanie">
              zaloguj się
            </Link>
            . Jeśli nie, poproś o nowy link.
          </p>
        </>
      )}
    </main>
  )
}
