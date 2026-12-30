import type { Access, CollectionConfig } from 'payload'

import { isAdmin, isShopUser } from '@/access'

/** Rysunki warsztatowe są wewnętrzne: widzi je właściciel i zalogowany, aktywny pracownik. */
const staff: Access = ({ req }) => isShopUser(req) || (req.user?.collection === 'employees' && req.user.active !== false)

export const WorkshopFiles: CollectionConfig = {
  slug: 'workshop-files',
  labels: { singular: 'Rysunek', plural: 'Własne rysunki' },
  admin: {
    group: 'Produkcja',
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'title', 'updatedAt'],
    description: 'Twoje rysunki i zdjęcia dla warsztatu (PDF, JPG, PNG). Nie są widoczne w sklepie.',
  },
  access: { read: staff, create: isAdmin, update: isAdmin, delete: isAdmin },
  upload: {
    staticDir: 'workshop-files',
    mimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
  },
  fields: [{ name: 'title', type: 'text', label: 'Opis', admin: { placeholder: 'np. Stelaż — wymiary listew' } }],
}
