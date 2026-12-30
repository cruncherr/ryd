import type { CollectionConfig, Field } from 'payload'

import { isAdmin } from '@/access'
import { amountField } from '@/fields/amount'
import { PART_KINDS, SEGMENTS } from '@/lib/production/parts'

const segmentOptions = SEGMENTS.map(({ value, label }) => ({ value, label }))

const centimeters = (name: string, label: string): Field => ({
  name,
  type: 'number',
  label,
  min: 0,
  admin: { width: '33%', step: 0.1 },
})

/** Karta warsztatowa: z jakich elementów składa się mebel, kto je robi i ile za nie płacimy. Jedna na produkt. */
export const WorkshopCards: CollectionConfig = {
  slug: 'workshop-cards',
  labels: { singular: 'Karta warsztatowa', plural: 'Karty warsztatowe' },
  admin: {
    useAsTitle: 'title',
    group: 'Produkcja',
    defaultColumns: ['title', 'verified', 'updatedAt'],
    listSearchableFields: ['title'],
    description: 'Elementy, wymiary i stawki dla każdego mebla. Karta powstaje sama razem z produktem — wystarczy ją sprawdzić.',
    components: { edit: { beforeDocumentControls: ['@/components/admin/WorkshopLink#WorkshopLink'] } },
  },
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  defaultSort: 'title',
  fields: [
    { name: 'title', type: 'text', label: 'Mebel', admin: { readOnly: true } },
    {
      name: 'product',
      type: 'relationship',
      relationTo: 'products',
      label: 'Produkt w sklepie',
      required: true,
      unique: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'verified',
      type: 'checkbox',
      label: 'Karta sprawdzona',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'Zaznacz, gdy elementy i wymiary się zgadzają. Do tego czasu pracownik widzi na rysunku ostrzeżenie „Projekt”.',
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Elementy i stawki',
          fields: [
            {
              name: 'parts',
              type: 'array',
              label: 'Elementy mebla',
              labels: { singular: 'Element', plural: 'Elementy' },
              admin: {
                description: 'Kolejność ustala numery na rysunku.',
                initCollapsed: true,
                components: { RowLabel: '@/components/admin/RowLabels#PartRowLabel' },
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'name', type: 'text', label: 'Nazwa', required: true, admin: { width: '40%', placeholder: 'np. Siedzisko' } },
                    {
                      name: 'kind',
                      type: 'select',
                      label: 'Rodzaj',
                      required: true,
                      defaultValue: 'other',
                      options: PART_KINDS.map(({ value, label }) => ({ value, label })),
                      admin: { width: '40%', description: 'Ustala miejsce na rysunku i stawkę z cennika.' },
                    },
                    { name: 'quantity', type: 'number', label: 'Sztuk na mebel', required: true, min: 1, max: 50, defaultValue: 1, admin: { width: '20%' } },
                  ],
                },
                {
                  name: 'segments',
                  type: 'select',
                  label: 'Które działy nad nim pracują',
                  hasMany: true,
                  required: true,
                  defaultValue: segmentOptions.map(({ value }) => value),
                  options: segmentOptions,
                },
                {
                  type: 'row',
                  fields: [centimeters('width', 'Szerokość (cm)'), centimeters('depth', 'Głębokość (cm)'), centimeters('height', 'Wysokość (cm)')],
                },
                {
                  name: 'materials',
                  type: 'textarea',
                  label: 'Materiały i uwagi',
                  maxLength: 1000,
                  admin: { rows: 3, placeholder: 'np. płyta 18 mm, listwy 40 × 20, pianka T30 6 cm' },
                },
                {
                  name: 'rates',
                  type: 'group',
                  label: 'Stawka za sztukę — tylko gdy inna niż w cenniku (zł)',
                  fields: [{ type: 'row', fields: SEGMENTS.map(({ value, label }) => amountField({ name: value, label, width: '25%' })) }],
                },
              ],
            },
          ],
        },
        {
          label: 'Wskazówki dla działów',
          fields: [
            {
              name: 'instructions',
              type: 'group',
              label: false,
              fields: SEGMENTS.map(({ value, label }) => ({
                name: value,
                type: 'textarea' as const,
                label,
                maxLength: 2000,
                admin: { rows: 4, description: 'Tylko to, co dotyczy tego mebla. Ogólne zasady działu są w „Cennik i zasady pracy”.' },
              })),
            },
          ],
        },
        {
          label: 'Własne rysunki',
          fields: [
            {
              name: 'drawings',
              type: 'array',
              label: 'Rysunki i zdjęcia',
              labels: { singular: 'Rysunek', plural: 'Rysunki' },
              fields: [
                { name: 'file', type: 'upload', relationTo: 'workshop-files', label: 'Plik', required: true },
                {
                  name: 'segments',
                  type: 'select',
                  label: 'Dla których działów',
                  hasMany: true,
                  options: segmentOptions,
                  admin: { description: 'Puste = dla wszystkich.' },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        const product = data.product ?? originalDoc?.product
        const id = typeof product === 'object' && product !== null ? product.id : product
        if (!id) return data
        const doc = await req.payload.findByID({ collection: 'products', id, depth: 0, disableErrors: true, select: { title: true }, req })
        return doc?.title ? { ...data, title: doc.title } : data
      },
    ],
    afterChange: [
      async ({ doc, req }) => {
        const { fillMissingRates } = await import('@/lib/production/rates')
        await fillMissingRates(req, doc.id)
        return doc
      },
    ],
  },
}
