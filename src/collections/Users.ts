import { APIError, ValidationError, type CollectionConfig } from 'payload'

import { isAdmin, isShopUser, nobodyField } from '@/access'
import { MIN_OWNER_PASSWORD } from '@/lib/security/password'
import { getSiteUrl } from '@/lib/site'

const hiddenField = { read: nobodyField, create: nobodyField, update: nobodyField }

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Użytkownik', plural: 'Użytkownicy' },
  admin: {
    useAsTitle: 'email',
    group: 'Administracja',
    defaultColumns: ['name', 'email', 'twoFactor', 'createdAt'],
    description: 'Osoby, które mogą logować się do panelu sklepu. Każde konto widzi wszystko: dane klientów, wypłaty i faktury.',
  },
  auth: {
    tokenExpiration: 60 * 60 * 8,
    maxLoginAttempts: 5,
    lockTime: 10 * 60 * 1000,
    cookies: { sameSite: 'Lax', secure: getSiteUrl().startsWith('https://') },
  },
  access: {
    admin: ({ req }) => isShopUser(req),
    read: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
    unlock: isAdmin,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Imię i nazwisko',
    },
    {
      name: 'twoFactor',
      type: 'checkbox',
      label: 'Logowanie dwustopniowe',
      defaultValue: false,
      access: { create: nobodyField, update: nobodyField },
      admin: { position: 'sidebar', readOnly: true, description: 'Włączysz je na stronie /praca/bezpieczenstwo.' },
    },
    // `hidden` usuwa te pola z każdej odpowiedzi, także z konta wczytanego przy logowaniu, które panel wysyła do przeglądarki.
    // Czyta je i zmienia tylko src/lib/security/owner.ts.
    { name: 'totpSecret', type: 'text', access: hiddenField, hidden: true },
    { name: 'totpLastStep', type: 'number', access: hiddenField, hidden: true },
    { name: 'recoveryCodes', type: 'json', access: hiddenField, hidden: true },
    { name: 'codeFails', type: 'number', defaultValue: 0, access: hiddenField, hidden: true },
    { name: 'codeLockedUntil', type: 'date', access: hiddenField, hidden: true },
  ],
  hooks: {
    beforeValidate: [
      ({ data, req }) => {
        const password: unknown = data?.password
        if (typeof password === 'string' && password.length > 0 && password.length < MIN_OWNER_PASSWORD) {
          throw new ValidationError({ collection: 'users', errors: [{ path: 'password', message: `Hasło musi mieć co najmniej ${MIN_OWNER_PASSWORD} znaków.` }] }, req.t)
        }
        return data
      },
    ],
    beforeLogin: [
      ({ user, req }) => {
        // Sprawdzenie obecnego hasła przy jego zmianie: hasło już pasuje, a nowa sesja nie jest potrzebna.
        if (req.context?.passwordCheck) throw new APIError('Hasło się zgadza.', 403, { passwordOk: true }, false)
        // Zwykły formularz panelu nie pyta o kod, dlatego przy włączonym drugim stopniu wpuszcza tylko strona /praca/logowanie.
        if (user.twoFactor && req.context?.secondFactor !== user.id) {
          throw new APIError('To konto wymaga kodu z aplikacji. Zaloguj się na stronie /praca/logowanie.', 403, { twoFactor: true }, true)
        }
        return user
      },
    ],
  },
}
