import type { CollectionConfig } from 'payload'

import { isAdmin, isShopUser } from '@/access'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Użytkownik', plural: 'Użytkownicy' },
  admin: {
    useAsTitle: 'email',
    group: 'Administracja',
    defaultColumns: ['name', 'email', 'createdAt'],
    description: 'Osoby, które mogą logować się do panelu sklepu.',
  },
  auth: {
    tokenExpiration: 60 * 60 * 8,
    maxLoginAttempts: 5,
    lockTime: 10 * 60 * 1000,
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
  ],
}
