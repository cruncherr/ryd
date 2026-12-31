import type { CollectionConfig } from 'payload'

import { anyone, isAdmin } from '@/access'
import { polishSlugField } from '@/fields/slug'
import { revalidateAfterChange, revalidateAfterDelete } from '@/hooks/revalidate'
import { DELIVERY_SIZES, ROOMS } from '@/lib/constants'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Kategoria', plural: 'Kategorie' },
  admin: {
    useAsTitle: 'title',
    group: 'Sklep',
    defaultColumns: ['title', 'slug', 'sortOrder'],
    description: 'Grupy produktów, np. Sofy, Narożniki, Fotele. Kategoria pojawia się w sklepie, gdy ma choć jeden opublikowany produkt.',
  },
  defaultSort: 'sortOrder',
  access: {
    read: anyone,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Nazwa kategorii',
      required: true,
    },
    polishSlugField('title'),
    {
      name: 'description',
      type: 'textarea',
      label: 'Opis kategorii',
      admin: {
        description: 'Dwa–trzy zdania wyświetlane nad listą produktów.',
      },
    },
    {
      name: 'metaTitle',
      type: 'text',
      label: 'Tytuł w Google',
      maxLength: 60,
      admin: {
        description: 'Tak, jak szukają klienci, np. „Narożniki rozkładane z funkcją spania”. Puste — nazwa kategorii.',
      },
    },
    {
      name: 'rooms',
      type: 'select',
      hasMany: true,
      label: 'Pomieszczenia',
      options: ROOMS.map(({ value, label }) => ({ value, label })),
      admin: {
        description: 'W których pomieszczeniach pokazać produkty z tej kategorii (zakupy według pomieszczeń, np. „Salon”).',
      },
    },
    {
      name: 'deliverySize',
      type: 'select',
      label: 'Gabaryt dostawy',
      defaultValue: 'large',
      options: DELIVERY_SIZES.map(({ value, label }) => ({ value, label })),
      admin: {
        description: 'Od tego zależy cena transportu produktów z tej kategorii (Sklep → Metody dostawy).',
      },
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      label: 'Zdjęcie kategorii',
      admin: {
        description: 'Kafelek na stronie głównej i w menu. Puste — sklep weźmie zdjęcie pierwszego produktu z kategorii.',
      },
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
  ],
  hooks: {
    afterChange: [revalidateAfterChange],
    afterDelete: [revalidateAfterDelete],
  },
}
