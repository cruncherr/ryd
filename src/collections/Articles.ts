import type { Access, CollectionConfig } from 'payload'

import { isAdmin, isShopUser } from '@/access'
import { polishSlugField } from '@/fields/slug'
import { revalidateAfterChange, revalidateAfterDelete } from '@/hooks/revalidate'

/** Klient widzi tylko wpisy, których data publikacji już nadeszła. */
const publishedNow: Access = ({ req }) => {
  if (isShopUser(req)) return true
  return { active: { equals: true }, publishAt: { less_than_equal: new Date().toISOString() } }
}

/** Poradnik sklepu. Wpis pokazuje się sam, gdy nadejdzie jego data. */
export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: { singular: 'Wpis w poradniku', plural: 'Poradnik' },
  admin: {
    useAsTitle: 'title',
    group: 'Treści',
    defaultColumns: ['title', 'publishAt', 'active'],
    description: 'Porady, które ściągają klientów z wyszukiwarki. Wpis pojawia się w sklepie sam, w dniu publikacji.',
  },
  defaultSort: '-publishAt',
  access: {
    read: publishedNow,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    { name: 'title', type: 'text', label: 'Tytuł', required: true, maxLength: 120 },
    polishSlugField('title'),
    { name: 'lead', type: 'textarea', label: 'Wstęp', required: true, maxLength: 400, admin: { description: 'Jedno–dwa zdania z odpowiedzią na pytanie z tytułu.' } },
    { name: 'content', type: 'richText', label: 'Treść', required: true },
    { name: 'image', type: 'upload', relationTo: 'media', label: 'Zdjęcie' },
    { name: 'products', type: 'relationship', relationTo: 'products', hasMany: true, maxRows: 6, label: 'Produkty pod wpisem' },
    { name: 'category', type: 'relationship', relationTo: 'categories', label: 'Kategoria, do której prowadzi wpis' },
    {
      name: 'publishAt',
      type: 'date',
      label: 'Data publikacji',
      required: true,
      index: true,
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' }, description: 'Przyszła data — wpis czeka i pojawi się sam.' },
    },
    { name: 'active', type: 'checkbox', label: 'Pokazuj w sklepie', defaultValue: true, admin: { position: 'sidebar' } },
    { name: 'key', type: 'text', unique: true, index: true, admin: { hidden: true } },
    {
      type: 'collapsible',
      label: 'Wyszukiwarki (SEO)',
      admin: { initCollapsed: true },
      fields: [
        { name: 'metaTitle', type: 'text', label: 'Tytuł w wynikach wyszukiwania', admin: { description: 'Zostaw puste, aby użyć tytułu wpisu.' } },
        { name: 'metaDescription', type: 'textarea', label: 'Opis w wynikach wyszukiwania', maxLength: 200, admin: { description: 'Zostaw puste, aby użyć wstępu.' } },
      ],
    },
  ],
  hooks: { afterChange: [revalidateAfterChange], afterDelete: [revalidateAfterDelete] },
}
