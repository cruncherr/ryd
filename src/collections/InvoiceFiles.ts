import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access'

/** Pliki faktur. Prywatne: otwiera je tylko właściciel. */
export const InvoiceFiles: CollectionConfig = {
  slug: 'invoice-files',
  labels: { singular: 'Plik faktury', plural: 'Pliki faktur' },
  admin: { group: 'Biuro', useAsTitle: 'filename', hidden: true },
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  upload: { staticDir: 'invoice-files', mimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] },
  fields: [],
}
