import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access'
import { marksSchema } from '@/lib/projects/marks'

/** Zdjęcia pomieszczeń i odręczne rysunki. Prywatne: pokazują mieszkania klientów. */
export const ProjectFiles: CollectionConfig = {
  slug: 'project-files',
  labels: { singular: 'Zdjęcie projektu', plural: 'Zdjęcia projektów' },
  admin: { hidden: true, useAsTitle: 'filename' },
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  upload: { staticDir: 'project-files', mimeTypes: ['image/jpeg'] },
  fields: [
    { name: 'project', type: 'relationship', relationTo: 'projects', required: true, index: true },
    { name: 'marks', type: 'json', validate: (value: unknown) => value === null || value === undefined || marksSchema.safeParse(value).success || 'Nieprawidłowe wymiary.' },
  ],
}
