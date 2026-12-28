import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access'
import { revalidateAfterChange, revalidateAfterDelete } from '@/hooks/revalidate'
import { REVIEW_STATUSES } from '@/lib/constants'

/**
 * Opinie klientów. Wystawia je wyłącznie osoba, która kupiła produkt — formularz jest na stronie
 * jej zamówienia i działa dopiero po wysyłce. Opinia trafia do sklepu po sprawdzeniu w panelu.
 */
export const Reviews: CollectionConfig = {
  slug: 'reviews',
  labels: { singular: 'Opinia', plural: 'Opinie klientów' },
  admin: {
    useAsTitle: 'summary',
    group: 'Sprzedaż',
    defaultColumns: ['summary', 'product', 'rating', 'status', 'createdAt'],
    listSearchableFields: ['summary', 'authorName', 'body'],
    description:
      'Opinie od klientów, którzy kupili produkt w sklepie. Opublikuj każdą zgodną z regulaminem — także krytyczną. Odrzucaj tylko spam, obraźliwe treści albo dane osobowe. Ukrywanie negatywnych opinii jest zakazane.',
  },
  defaultSort: '-createdAt',
  // Opinie zapisuje serwer sklepu po sprawdzeniu zamówienia; klient widzi tylko opublikowane (przez zapytania serwera).
  access: {
    read: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  // Jedna opinia na produkt w jednym zamówieniu.
  indexes: [{ fields: ['order', 'product'], unique: true }],
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'status',
          type: 'select',
          label: 'Stan',
          required: true,
          defaultValue: 'pending',
          options: REVIEW_STATUSES.map(({ value, label }) => ({ value, label })),
          index: true,
          admin: { width: '34%' },
        },
        {
          name: 'rating',
          type: 'number',
          label: 'Ocena (1–5)',
          required: true,
          min: 1,
          max: 5,
          admin: { width: '33%', readOnly: true, step: 1 },
        },
        {
          name: 'authorName',
          type: 'text',
          label: 'Podpis',
          required: true,
          maxLength: 40,
          admin: { width: '33%', description: 'Tak widzą go klienci, np. „Anna T.”.' },
        },
      ],
    },
    { name: 'title', type: 'text', label: 'Tytuł', maxLength: 80, admin: { readOnly: true } },
    { name: 'body', type: 'textarea', label: 'Treść', required: true, admin: { readOnly: true } },
    {
      name: 'rejectionReason',
      type: 'textarea',
      label: 'Powód odrzucenia',
      maxLength: 500,
      admin: {
        condition: (data) => data?.status === 'rejected',
        description: 'Klient dostanie go e-mailem i zobaczy na stronie zamówienia. Napisz, który punkt zasad opinii naruszono.',
      },
      validate: (value: unknown, { siblingData }: { siblingData: unknown }) => {
        if ((siblingData as { status?: unknown })?.status !== 'rejected') return true
        return typeof value === 'string' && value.trim().length >= 10 ? true : 'Podaj powód odrzucenia (co najmniej 10 znaków) — klient ma prawo go znać.'
      },
    },
    {
      name: 'reply',
      type: 'textarea',
      label: 'Odpowiedź sklepu',
      maxLength: 1000,
      admin: { description: 'Opcjonalnie. Widoczna pod opinią jako odpowiedź sklepu.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'product',
          type: 'relationship',
          relationTo: 'products',
          label: 'Produkt',
          required: true,
          index: true,
          admin: { width: '50%', readOnly: true },
        },
        {
          name: 'order',
          type: 'relationship',
          relationTo: 'orders',
          label: 'Zamówienie',
          required: true,
          index: true,
          admin: { width: '50%', readOnly: true, description: 'Dowód zakupu — opinia jest zweryfikowana.' },
        },
      ],
    },
    {
      name: 'isTest',
      type: 'checkbox',
      label: 'Z zamówienia testowego',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Po uruchomieniu sprzedaży takie opinie przestają być widoczne w sklepie.',
      },
    },
    { name: 'summary', type: 'text', admin: { hidden: true } },
  ],
  hooks: {
    beforeChange: [
      ({ data, originalDoc }) => {
        const rating = data.rating ?? originalDoc?.rating
        const author = data.authorName ?? originalDoc?.authorName ?? ''
        const title = data.title ?? originalDoc?.title ?? ''
        data.summary = `${'★'.repeat(Math.max(0, Math.min(5, Number(rating) || 0)))} ${author}${title ? ` — ${title}` : ''}`.trim()
        return data
      },
    ],
    afterChange: [
      revalidateAfterChange,
      async ({ doc, previousDoc, operation, req }) => {
        // Odrzucenie (także wycofanie już opublikowanej opinii) — klient dostaje e-mail z powodem.
        if (operation === 'update' && doc.status === 'rejected' && previousDoc?.status !== 'rejected') {
          const { runAfterResponse } = await import('@/lib/afterResponse')
          runAfterResponse(req.payload, async () => {
            const { sendReviewRejectedEmail } = await import('@/lib/email/send')
            await sendReviewRejectedEmail(req.payload, doc.id)
          })
        }
        return doc
      },
    ],
    afterDelete: [revalidateAfterDelete],
  },
}
