import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access'
import { WITHDRAWAL_STATUSES } from '@/lib/constants'

/**
 * Oświadczenia o odstąpieniu od umowy złożone na stronie sklepu. Oświadczenie jest skuteczne
 * z chwilą wysłania, dlatego treści i daty nie da się zmienić — panel służy do obsługi zwrotu.
 */
export const Withdrawals: CollectionConfig = {
  slug: 'withdrawals',
  labels: { singular: 'Odstąpienie od umowy', plural: 'Odstąpienia od umowy' },
  admin: {
    useAsTitle: 'orderNumber',
    group: 'Sprzedaż',
    defaultColumns: ['orderNumber', 'name', 'status', 'submittedAt', 'order'],
    listSearchableFields: ['orderNumber', 'name', 'email'],
    description:
      'Klient odstąpił od umowy na stronie sklepu i dostał potwierdzenie e-mailem. Masz 14 dni od daty zgłoszenia na zwrot pieniędzy (możesz poczekać, aż mebel wróci albo klient potwierdzi nadanie).',
  },
  defaultSort: '-submittedAt',
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'status',
          type: 'select',
          label: 'Obsługa',
          required: true,
          defaultValue: 'new',
          index: true,
          options: WITHDRAWAL_STATUSES.map(({ value, label }) => ({ value, label })),
          admin: { width: '34%' },
        },
        {
          name: 'submittedAt',
          type: 'date',
          label: 'Data i godzina zgłoszenia',
          required: true,
          admin: { width: '33%', readOnly: true, date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' } },
        },
        {
          name: 'order',
          type: 'relationship',
          relationTo: 'orders',
          label: 'Zamówienie',
          index: true,
          admin: {
            width: '33%',
            description: 'Puste: numer i e-mail nie pasują do żadnego zamówienia. Oświadczenie i tak trzeba rozpatrzyć — wskaż zamówienie ręcznie.',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'orderNumber', type: 'text', label: 'Numer zamówienia', required: true, admin: { width: '34%', readOnly: true } },
        { name: 'name', type: 'text', label: 'Imię i nazwisko', required: true, admin: { width: '33%', readOnly: true } },
        { name: 'email', type: 'email', label: 'E-mail do potwierdzenia', required: true, admin: { width: '33%', readOnly: true } },
      ],
    },
    { name: 'items', type: 'textarea', label: 'Czego dotyczy', required: true, admin: { readOnly: true } },
    { name: 'note', type: 'textarea', label: 'Uwagi klienta', admin: { readOnly: true } },
    { name: 'internalNote', type: 'textarea', label: 'Notatka wewnętrzna', admin: { description: 'Widoczna tylko w panelu.' } },
    {
      name: 'confirmation',
      type: 'select',
      label: 'Potwierdzenie dla klienta',
      options: [
        { value: 'sent', label: 'Wysłane e-mailem' },
        { value: 'skipped', label: 'NIE wysłane — poczta sklepu nie jest podłączona' },
        { value: 'failed', label: 'NIE wysłane — błąd poczty' },
      ],
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Klient musi dostać potwierdzenie. Jeśli nie wyszło, wyślij je ręcznie.',
      },
    },
    { name: 'isTest', type: 'checkbox', label: 'Z zamówienia testowego', defaultValue: false, admin: { position: 'sidebar', readOnly: true } },
  ],
}
