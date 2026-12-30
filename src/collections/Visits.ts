import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access'

/**
 * Licznik odwiedzin sklepu: ile razy danego dnia otwarto stronę i skąd przyszli goście.
 * Same sumy — bez ciasteczek, adresów IP i czegokolwiek, co wskazywałoby konkretną osobę.
 */
export const Visits: CollectionConfig = {
  slug: 'visits',
  labels: { singular: 'Odwiedziny', plural: 'Odwiedziny' },
  admin: { hidden: true },
  access: { read: isAdmin, create: () => false, update: () => false, delete: isAdmin },
  timestamps: false,
  indexes: [{ fields: ['day', 'path', 'source'], unique: true }],
  fields: [
    { name: 'day', type: 'text', label: 'Dzień', required: true, index: true },
    { name: 'path', type: 'text', label: 'Strona', required: true },
    { name: 'source', type: 'text', label: 'Skąd', required: true },
    { name: 'views', type: 'number', label: 'Odsłony', required: true, defaultValue: 0 },
    { name: 'visits', type: 'number', label: 'Wejścia', required: true, defaultValue: 0 },
  ],
}
