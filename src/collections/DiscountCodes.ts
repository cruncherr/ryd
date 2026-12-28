import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access'
import { amountField } from '@/fields/amount'
import { normalizeCode } from '@/lib/cart/discounts'
import { DISCOUNT_KINDS } from '@/lib/constants'

/** Kody rabatowe wpisywane przy składaniu zamówienia. Listy kodów nie widać publicznie. */
export const DiscountCodes: CollectionConfig = {
  slug: 'discount-codes',
  labels: { singular: 'Kod rabatowy', plural: 'Kody rabatowe' },
  admin: {
    useAsTitle: 'code',
    group: 'Sklep',
    defaultColumns: ['code', 'kind', 'value', 'active', 'endsAt'],
    description:
      'Klient wpisuje kod przy składaniu zamówienia. Kod nie łączy się z rabatem na kolejne produkty — sklep nalicza korzystniejszy. Jeśli ogłaszasz kod publicznie (np. w reklamie „−10% na sofy”), podawaj też najniższą cenę z 30 dni przed obniżką.',
  },
  defaultSort: '-createdAt',
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'code',
          type: 'text',
          label: 'Kod',
          required: true,
          unique: true,
          index: true,
          minLength: 3,
          maxLength: 24,
          admin: { width: '40%', placeholder: 'np. JESIEN10', description: 'Litery i cyfry, bez spacji. Wielkość liter nie ma znaczenia.' },
          hooks: { beforeValidate: [({ value }) => (typeof value === 'string' ? normalizeCode(value) : value)] },
          validate: (value: unknown) =>
            typeof value === 'string' && /^[A-Z0-9-]{3,24}$/.test(value) ? true : 'Od 3 do 24 znaków: litery bez polskich znaków, cyfry i myślnik.',
        },
        {
          name: 'kind',
          type: 'select',
          label: 'Rodzaj rabatu',
          required: true,
          defaultValue: 'percent',
          options: DISCOUNT_KINDS.map(({ value, label }) => ({ value, label })),
          admin: { width: '35%' },
        },
        {
          name: 'value',
          type: 'number',
          label: 'Wysokość',
          required: true,
          min: 1,
          admin: { width: '25%', description: 'Procent (np. 10) albo złote (np. 100).' },
          validate: (value: unknown, { siblingData }: { siblingData: unknown }) => {
            if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 'Podaj liczbę większą od zera.'
            const kind = (siblingData as { kind?: unknown })?.kind
            if (kind === 'percent' && value > 90) return 'Rabat procentowy może wynosić najwyżej 90%.'
            return true
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        amountField({
          name: 'minSubtotal',
          label: 'Od jakiej kwoty zakupów (zł)',
          defaultValue: 0,
          description: 'Wartość produktów w koszyku. 0 — bez minimum.',
          width: '50%',
        }),
        {
          name: 'maxUses',
          type: 'number',
          label: 'Ile razy można użyć',
          min: 1,
          admin: { width: '50%', description: 'Liczą się złożone zamówienia, bez anulowanych. Puste — bez ograniczenia.' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'startsAt',
          type: 'date',
          label: 'Ważny od',
          admin: { width: '50%', date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' }, description: 'Puste — od razu.' },
        },
        {
          name: 'endsAt',
          type: 'date',
          label: 'Ważny do',
          admin: { width: '50%', date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' }, description: 'Puste — bez końca.' },
        },
      ],
    },
    {
      name: 'includeSale',
      type: 'checkbox',
      label: 'Działa też na produkty w promocji',
      defaultValue: false,
      admin: { description: 'Odznaczone: kod obniża tylko produkty w cenie regularnej.' },
    },
    { name: 'note', type: 'text', label: 'Notatka', admin: { description: 'Tylko dla Ciebie, np. „dla klientów z targów”.' } },
    { name: 'active', type: 'checkbox', label: 'Aktywny', defaultValue: true, admin: { position: 'sidebar' } },
  ],
}
