import type { CollectionConfig } from 'payload'

import { isAdmin, nobody } from '@/access'
import { REPORT_STATUSES, REPORT_TOPICS } from '@/lib/office/reports'

/**
 * Anonimowe zgłoszenia ze strony /zgloszenie. Celowo bez godziny, adresu IP, konta i numeru kolejnego osoby:
 * nie da się pokazać tego, czego nie zapisano. Z kodu dostępu zostaje tylko skrót.
 */
export const Reports: CollectionConfig = {
  slug: 'reports',
  labels: { singular: 'Zgłoszenie', plural: 'Zgłoszenia anonimowe' },
  admin: {
    useAsTitle: 'topic',
    group: 'Biuro',
    defaultColumns: ['day', 'topic', 'status'],
    description: 'Zgłoszenia bez podpisu. Najwygodniej odpowiadać na stronie /praca/zgloszenia.',
  },
  access: { read: isAdmin, create: nobody, update: isAdmin, delete: isAdmin },
  timestamps: false,
  defaultSort: '-id',
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'day', type: 'text', label: 'Dzień', required: true, admin: { readOnly: true } },
        { name: 'topic', type: 'select', label: 'Temat', required: true, options: REPORT_TOPICS.map(({ value, label }) => ({ value, label })), admin: { readOnly: true } },
        { name: 'status', type: 'select', label: 'Stan', required: true, defaultValue: 'new', index: true, options: REPORT_STATUSES.map(({ value, label }) => ({ value, label })) },
      ],
    },
    { name: 'message', type: 'textarea', label: 'Treść', required: true, maxLength: 4000, admin: { readOnly: true } },
    { name: 'reply', type: 'textarea', label: 'Odpowiedź', maxLength: 4000, admin: { description: 'Zobaczy ją tylko osoba, która zna kod zgłoszenia.' } },
    { name: 'codeHash', type: 'text', required: true, unique: true, index: true, admin: { hidden: true }, access: { read: () => false, update: () => false } },
  ],
}
