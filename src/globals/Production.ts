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
        {
          label: 'Etapy zamówienia',
          description: 'Kolejność prac przy każdym zamówieniu. Z tego i z terminów powstaje codzienny plan na stronie /praca/plan.',
          fields: [
            {
              name: 'stages',
              type: 'array',
              label: 'Etapy',
              labels: { singular: 'Etap', plural: 'Etapy' },
              maxRows: 20,
              admin: { initCollapsed: true, components: { RowLabel: '@/components/admin/RowLabels#StageRowLabel' } },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'name', type: 'text', label: 'Etap', required: true, maxLength: 60, admin: { width: '50%' } },
                    {
                      name: 'segment',
                      type: 'select',
                      label: 'Dział',
                      options: SEGMENTS.map(({ value, label }) => ({ value, label })),
                      admin: { width: '50%', description: 'Puste — etap wspólny dla wszystkich zamówień, także z samymi materacami.' },
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'days', type: 'number', label: 'Dni pracy', required: true, min: 1, max: 30, defaultValue: 1, admin: { width: '50%' } },
                    { name: 'waitAfter', type: 'number', label: 'Czekanie po etapie (dni robocze)', min: 0, max: 60, defaultValue: 0, admin: { width: '50%', description: 'Np. na dostawę tkaniny.' } },
                  ],
                },
                {
                  name: 'people',
                  type: 'relationship',
                  relationTo: 'employees',
                  hasMany: true,
                  maxRows: 10,
                  label: 'Kto to robi',
                  admin: { description: 'Puste — wszystkie osoby z działu, po kolei. Nieobecnych plan pomija.' },
                },
                {
                  name: 'together',
                  type: 'checkbox',
                  label: 'Jedna osoba może tego dnia zrobić kilka zamówień',
                  defaultValue: false,
                },
              ],
            },
          ],
        },
        {
          label: 'Dni wolne',
          description: 'Święta państwowe i weekendy plan zna sam. Tu wpisz tylko dodatkowe dni wolne w firmie.',
          fields: [
            {
              name: 'daysOff',
              type: 'array',
              label: 'Dodatkowe dni wolne',
              labels: { singular: 'Dzień wolny', plural: 'Dni wolne' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'day', type: 'date', label: 'Dzień', required: true, admin: { width: '40%', date: { pickerAppearance: 'dayOnly' } } },
                    { name: 'name', type: 'text', label: 'Opis', maxLength: 80, admin: { width: '60%', placeholder: 'np. inwentaryzacja' } },
                  ],
                },
              ],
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
