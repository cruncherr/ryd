import type { CollectionConfig } from 'payload'

import { activeOrAdmin, isAdmin } from '@/access'
import { amountField } from '@/fields/amount'
import { revalidateAfterChange, revalidateAfterDelete } from '@/hooks/revalidate'

export const ShippingMethods: CollectionConfig = {
  slug: 'shipping-methods',
  labels: { singular: 'Metoda dostawy', plural: 'Metody dostawy' },
  admin: {
    useAsTitle: 'name',
    group: 'Sklep',
    defaultColumns: ['name', 'price', 'priceMedium', 'priceSmall', 'active'],
    description:
      'Sposoby dostawy, które klient wybiera przy składaniu zamówienia. Ceny mebli nie obejmują dostawy. Całe zamówienie jedzie jednym transportem, więc sklep liczy jedną cenę: za największą rzecz w koszyku.',
  },
  defaultSort: 'sortOrder',
  access: {
    read: activeOrAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Nazwa',
      required: true,
      admin: { placeholder: 'np. Dostawa kurierska z wniesieniem' },
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Opis dla klienta',
      admin: {
        description: 'Co obejmuje dostawa: wniesienie, montaż, kontakt telefoniczny przed dostawą itp.',
      },
    },
    {
      type: 'row',
      fields: [
        amountField({
          name: 'price',
          label: 'Duży mebel (zł brutto)',
          required: true,
          description: 'Sofy, narożniki, łóżka.',
          width: '33%',
        }),
        amountField({
          name: 'priceMedium',
          label: 'Średni gabaryt (zł brutto)',
          description: 'Fotele, krzesła, stoliki, materace. Puste — tej dostawy nie ma dla takich rzeczy.',
          width: '33%',
        }),
        amountField({
          name: 'priceSmall',
          label: 'Paczka (zł brutto)',
          description: 'Poduszki, panele. Puste — tej dostawy nie ma dla takich rzeczy.',
          width: '33%',
        }),
      ],
    },
    {
      name: 'deliveryTime',
      type: 'text',
      label: 'Czas dostawy',
      admin: { placeholder: 'np. 2–4 dni robocze od wysyłki' },
    },
    {
      name: 'allowCod',
      type: 'checkbox',
      label: 'Możliwa płatność przy odbiorze',
      defaultValue: true,
    },
    {
      name: 'active',
      type: 'checkbox',
      label: 'Aktywna (widoczna w zamówieniu)',
      defaultValue: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'sortOrder',
      type: 'number',
      label: 'Kolejność',
      defaultValue: 10,
      admin: {
        position: 'sidebar',
        description: 'Mniejsza liczba = wyżej na liście.',
      },
    },
    {
      name: 'sampleData',
      type: 'checkbox',
      label: 'Dane przykładowe — do sprawdzenia',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'Odznacz, gdy ustawisz prawdziwą cenę i opis tej dostawy.',
      },
    },
  ],
  hooks: {
    afterChange: [revalidateAfterChange],
    afterDelete: [revalidateAfterDelete],
  },
}
