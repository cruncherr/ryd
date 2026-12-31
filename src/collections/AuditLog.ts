import type { CollectionConfig } from 'payload'

import { isAdmin, nobody } from '@/access'

/** Dziennik zmian: kto, kiedy i co zmienił. Sklep tylko dopisuje — wpisu nie da się poprawić ani usunąć z panelu. */
export const AuditLog: CollectionConfig = {
  slug: 'audit-log',
  labels: { singular: 'Wpis w dzienniku', plural: 'Dziennik zmian' },
  admin: {
    useAsTitle: 'what',
    group: 'Administracja',
    defaultColumns: ['createdAt', 'who', 'what'],
    description: 'Logowania i zmiany w sklepie. Zapisują się same, bez treści zmienionych pól.',
  },
  access: { read: isAdmin, create: nobody, update: nobody, delete: nobody },
  defaultSort: '-createdAt',
  fields: [
    { name: 'who', type: 'text', label: 'Kto', required: true },
    { name: 'what', type: 'text', label: 'Co', required: true },
    { name: 'kind', type: 'select', label: 'Rodzaj', required: true, index: true, options: [{ value: 'login', label: 'Logowanie' }, { value: 'change', label: 'Zmiana' }, { value: 'security', label: 'Bezpieczeństwo' }] },
  ],
}
