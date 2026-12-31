import type { CollectionConfig } from 'payload'

import { isAdmin, nobodyField } from '@/access'
import { amountField } from '@/fields/amount'

export const PROPOSAL_STATUSES = [
  { value: 'open', label: 'Czeka na decyzję' },
  { value: 'accepted', label: 'Zaakceptowana' },
  { value: 'rejected', label: 'Nie teraz' },
  { value: 'done', label: 'Opłacona i wdrożona' },
] as const

/** Koszty do decyzji właściciela: ile, za co, co z tego będzie. Bez jego zgody nic nie jest kupowane. */
export const Proposals: CollectionConfig = {
  slug: 'proposals',
  labels: { singular: 'Inwestycja', plural: 'Inwestycje' },
  admin: {
    useAsTitle: 'title',
    group: 'Administracja',
    defaultColumns: ['title', 'oneOff', 'monthly', 'status'],
    description: 'Wydatki proponowane dla sklepu. Decyzję podejmujesz na stronie /praca/inwestycje.',
  },
  defaultSort: 'priority',
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    { name: 'title', type: 'text', label: 'Co kupujemy', required: true, maxLength: 120 },
    { name: 'summary', type: 'textarea', label: 'Po co', required: true, maxLength: 400 },
    {
      type: 'row',
      fields: [
        amountField({ name: 'oneOff', label: 'Koszt jednorazowy (zł)', width: '50%' }),
        amountField({ name: 'monthly', label: 'Koszt co miesiąc (zł)', width: '50%' }),
      ],
    },
    { name: 'costNote', type: 'text', label: 'Dopisek do kosztu', maxLength: 200 },
    { name: 'benefits', type: 'textarea', label: 'Co z tego masz', required: true, admin: { description: 'Jedna korzyść w linii.' } },
    { name: 'calculation', type: 'textarea', label: 'Rachunek' },
    { name: 'risk', type: 'textarea', label: 'Ryzyko' },
    { name: 'steps', type: 'textarea', label: 'Co się stanie po akceptacji', admin: { description: 'Jeden krok w linii.' } },
    {
      name: 'sources',
      type: 'array',
      label: 'Skąd ta cena',
      labels: { singular: 'Źródło', plural: 'Źródła' },
      fields: [
        { name: 'label', type: 'text', label: 'Nazwa', required: true },
        { name: 'url', type: 'text', label: 'Adres', required: true },
      ],
    },
    { name: 'priority', type: 'number', label: 'Kolejność', defaultValue: 100, admin: { position: 'sidebar' } },
    {
      name: 'status',
      type: 'select',
      label: 'Decyzja',
      required: true,
      defaultValue: 'open',
      index: true,
      options: PROPOSAL_STATUSES.map(({ value, label }) => ({ value, label })),
      admin: { position: 'sidebar' },
    },
    { name: 'decidedAt', type: 'date', label: 'Data decyzji', access: { update: nobodyField }, admin: { position: 'sidebar', readOnly: true } },
    { name: 'note', type: 'textarea', label: 'Uwaga właściciela', maxLength: 500 },
    { name: 'key', type: 'text', unique: true, index: true, admin: { hidden: true } },
  ],
}
