import type { GlobalConfig } from 'payload'

import { isAdmin } from '@/access'
import { amountField } from '@/fields/amount'
import { PART_KINDS, SEGMENTS } from '@/lib/production/parts'

/** Cennik pracy: jedna tabela stawek dla wszystkich mebli. Osobno jest po to, żeby stawki nigdy nie trafiły do sklepu. */
export const Production: GlobalConfig = {
  slug: 'production',
  label: 'Cennik i zasady pracy',
  admin: {
    group: 'Produkcja',
    description:
      'Ile płacisz za jedną sztukę elementu w każdym dziale. Puste pole znaczy „stawka do ustalenia”. Gdy konkretny mebel ma inną stawkę, wpisz ją w jego karcie warsztatowej.',
  },
  access: { read: isAdmin, update: isAdmin },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Stawki za element',
          fields: [
            {
              name: 'rates',
              type: 'group',
              label: false,
              fields: PART_KINDS.filter(({ value }) => value !== 'other').map(({ value, label }) => ({
                name: value,
                type: 'group' as const,
                label,
                fields: [
                  {
                    type: 'row' as const,
                    fields: SEGMENTS.map((segment) => amountField({ name: segment.value, label: `${segment.label} (zł)`, width: '25%' })),
                  },
                ],
              })),
            },
          ],
        },
        {
          label: 'Zasady działów',
          description: 'Krótka lista kontrolna na każdym rysunku warsztatowym. Jedna zasada w linii.',
          fields: [
            {
              name: 'rules',
              type: 'group',
              label: false,
              fields: SEGMENTS.map(({ value, label }) => ({ name: value, type: 'textarea' as const, label, maxLength: 2000, admin: { rows: 6 } })),
            },
          ],
        },
      ],
    },
    // Klucze tworzy strona /praca/kalendarz; nie pokazujemy ich w panelu, żeby nikt nie zmienił ich przypadkiem.
    { name: 'calendarKey', type: 'text', admin: { hidden: true } },
    { name: 'reportKey', type: 'text', admin: { hidden: true } },
  ],
  hooks: {
    afterChange: [
      async ({ doc, req }) => {
        const { fillMissingRates } = await import('@/lib/production/rates')
        await fillMissingRates(req)
        return doc
      },
    ],
  },
}
