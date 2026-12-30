import { APIError, ValidationError, type CollectionConfig, type Endpoint } from 'payload'

import { isAdmin } from '@/access'
import { formatAccount, isAccount } from '@/lib/office/account'
import { SEGMENTS } from '@/lib/production/parts'

const MIN_PASSWORD = 8

/**
 * Pracownik loguje się wyłącznie na stronie /praca (patrz src/lib/production/session.ts).
 * Wejścia przez API panelu są zamknięte — w szczególności „pierwsze konto”, które w nowej, pustej
 * kolekcji pozwalałoby założyć konto komukolwiek z zewnątrz.
 */
const closed = (path: string): Endpoint => ({
  path,
  method: 'post',
  handler: () => Response.json({ message: 'Zaloguj się na stronie /praca.' }, { status: 403 }),
})

export const Employees: CollectionConfig = {
  slug: 'employees',
  labels: { singular: 'Pracownik', plural: 'Pracownicy' },
  admin: {
    useAsTitle: 'name',
    group: 'Produkcja',
    defaultColumns: ['name', 'username', 'segments', 'active'],
    description:
      'Konta do panelu pracownika pod adresem /praca. Pracownik nie widzi panelu sklepu, danych klientów, cen sprzedaży ani pracy innych osób.',
  },
  auth: {
    loginWithUsername: { allowEmailLogin: false, requireEmail: false, requireUsername: true },
    tokenExpiration: 60 * 60 * 24 * 14,
    maxLoginAttempts: 8,
    lockTime: 10 * 60 * 1000,
  },
  access: {
    admin: () => false,
    read: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
    unlock: isAdmin,
  },
  endpoints: ['/login', '/first-register', '/forgot-password', '/reset-password', '/refresh-token'].map(closed),
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Imię i nazwisko',
      required: true,
    },
    {
      name: 'segments',
      type: 'select',
      label: 'Działy',
      hasMany: true,
      required: true,
      options: SEGMENTS.map(({ value, label }) => ({ value, label })),
      admin: { description: 'Pracownik widzi rysunki, zadania i stawki tylko z tych działów. Możesz wybrać kilka.' },
    },
    {
      name: 'bankAccount',
      type: 'text',
      label: 'Numer konta do wypłat',
      validate: (value: unknown) => !value || isAccount(value) || 'Sprawdź numer konta: powinien mieć 26 cyfr, a ten ma literówkę.',
      hooks: { beforeChange: [({ value }) => (value ? formatAccount(String(value)) : value)] },
      admin: { placeholder: '00 0000 0000 0000 0000 0000 0000', description: 'Widzisz go tylko Ty. Pokazuje się przy wypłacie na stronie /praca/wyplaty.' },
    },
    {
      name: 'active',
      type: 'checkbox',
      label: 'Aktywne konto',
      defaultValue: true,
      admin: {
        position: 'sidebar',
        description: 'Odznacz, gdy ktoś przestaje u Ciebie pracować. Straci dostęp od razu, a jego rozliczenia zostaną.',
      },
    },
  ],
  hooks: {
    beforeValidate: [
      ({ data, req }) => {
        const password: unknown = data?.password
        if (typeof password === 'string' && password.length > 0 && password.length < MIN_PASSWORD) {
          throw new ValidationError({ collection: 'employees', errors: [{ path: 'password', message: `Hasło musi mieć co najmniej ${MIN_PASSWORD} znaków.` }] }, req.t)
        }
        return data
      },
    ],
    beforeLogin: [
      ({ user }) => {
        if (user.active === false) throw new APIError('To konto jest wyłączone.', 403, null, true)
        return user
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        const [days, payouts] = await Promise.all([
          req.payload.count({ collection: 'work-days', where: { employee: { equals: id } }, req }),
          req.payload.count({ collection: 'payouts', where: { employee: { equals: id } }, req }),
        ])
        if (days.totalDocs + payouts.totalDocs > 0) {
          throw new APIError('Ten pracownik ma zapisane dni pracy lub wypłaty. Zamiast usuwać, odznacz „Aktywne konto” — rozliczenia zostaną.', 400, null, true)
        }
      },
    ],
  },
}
