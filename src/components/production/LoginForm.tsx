'use client'

import { useActionState } from 'react'

import { Button } from '@/components/ui/Button'
import { login } from '@/lib/production/actions'

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null)
  return (
    <form action={action} className="mt-8 grid gap-5">
      <div>
        <label className="field-label" htmlFor="username">
          Nazwa użytkownika
        </label>
        <input autoCapitalize="none" autoComplete="username" autoCorrect="off" className="field-input" id="username" name="username" required spellCheck={false} />
      </div>
      <div>
        <label className="field-label" htmlFor="password">
          Hasło
        </label>
        <input autoComplete="current-password" className="field-input" id="password" name="password" required type="password" />
      </div>
      {state && (
        <p className="text-danger" role="alert">
          {state.message}
        </p>
      )}
      <Button loading={pending} size="lg" type="submit" variant="brand">
        Zaloguj się
      </Button>
    </form>
  )
}
