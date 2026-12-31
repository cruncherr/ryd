import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access'
import { amountField } from '@/fields/amount'
import { revalidateAfterChange, revalidateAfterDelete } from '@/hooks/revalidate'

/**
 * Kampanie sklepu według harmonogramu. Sklep sam wpisuje ceny promocyjne produktom (patrz src/lib/campaigns/sync.ts),
 * a potem sam je zdejmuje. Promocji ustawionej ręcznie przy produkcie kampania nigdy nie rusza.
 */
export const Campaigns: CollectionConfig = {
  slug: 'campaigns',
  labels: { singular: 'Kampania', plural: 'Kampanie' },
  admin: {
    useAsTitle: 'name',
    group: 'Sklep',
    defaultColumns: ['name', 'startsAt', 'endsAt', 'percent', 'active'],
    description:
      'Harmonogram promocji. Ceny, pasek nad menu i nagłówek na stronie głównej zmieniają się same w podanym terminie. Produktów, które w ostatnich 30 dniach były tańsze, kampania nie obniża.',
  },
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  defaultSort: 'startsAt',
  fields: [
    { name: 'name', type: 'text', label: 'Nazwa', required: true, maxLength: 80 },
    {
      type: 'row',
      fields: [
        { name: 'startsAt', type: 'date', label: 'Początek', required: true, index: true, admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } } },
        {
          name: 'endsAt',
          type: 'date',
          label: 'Koniec',
          required: true,
          index: true,
          admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } },
          validate: (value: unknown, { siblingData }: { siblingData: unknown }) => {
            const start = (siblingData as { startsAt?: string }).startsAt
            if (!value) return 'To pole jest wymagane.'
            return !start || new Date(value as string) > new Date(start) || 'Koniec musi być później niż początek.'
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'percent',
          type: 'number',
          label: 'Obniżka (%)',
          min: 1,
          max: 50,
          admin: { width: '50%', description: 'Puste — kampania tylko informuje (pasek nad menu), bez zmiany cen.' },
        },
        amountField({ name: 'minPrice', label: 'Nie schodź poniżej (zł)', width: '50%', description: 'Produkt, który po obniżce kosztowałby mniej, zostaje w cenie regularnej.' }),
      ],
    },
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      label: 'Kategorie',
      admin: { description: 'Puste — cały sklep.' },
    },
    { name: 'announcement', type: 'text', label: 'Pasek nad menu', maxLength: 160, admin: { description: 'Na czas kampanii zastępuje zwykły pasek. Hasła rozdziel znakiem „·”.' } },
    {
      type: 'row',
      fields: [
        { name: 'homeTitle', type: 'text', label: 'Nagłówek na stronie głównej', maxLength: 80, admin: { width: '50%' } },
        { name: 'homeText', type: 'text', label: 'Zdanie pod nagłówkiem', maxLength: 200, admin: { width: '50%' } },
      ],
    },
    {
      name: 'active',
      type: 'checkbox',
      label: 'Włączona',
      defaultValue: true,
      admin: { position: 'sidebar', description: 'Odznacz, żeby odwołać kampanię. Ceny wrócą same.' },
    },
    { name: 'key', type: 'text', unique: true, index: true, admin: { hidden: true } },
  ],
  hooks: {
    afterChange: [
      async (args) => {
        const { scheduleSync } = await import('@/lib/campaigns/sync')
        if (!args.req.context.skipRevalidate) scheduleSync(args.req.payload)
        return revalidateAfterChange(args)
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        // Najpierw zdejmujemy ceny. Po usunięciu kampanii produkt nie wie już, skąd miał promocję.
        const { syncNow } = await import('@/lib/campaigns/sync')
        await req.payload.update({ collection: 'campaigns', id, data: { active: false }, depth: 0, context: { skipRevalidate: true } })
        await syncNow(req.payload)
      },
    ],
    afterDelete: [
      async (args) => {
        const { scheduleSync } = await import('@/lib/campaigns/sync')
        if (!args.req.context.skipRevalidate) scheduleSync(args.req.payload)
        return revalidateAfterDelete(args)
      },
    ],
  },
}
