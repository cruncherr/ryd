import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access'
import { cabinetShape } from '@/lib/projects/types'

/** Własne szafki właściciela, dostępne w bibliotece każdego projektu. */
export const ProjectCabinets: CollectionConfig = {
  slug: 'project-cabinets',
  labels: { singular: 'Własna szafka', plural: 'Własne szafki' },
  admin: { hidden: true, useAsTitle: 'name' },
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  defaultSort: 'name',
  fields: [
    { name: 'name', type: 'text', required: true, maxLength: 80 },
    { name: 'shape', type: 'json', required: true, validate: (value: unknown) => cabinetShape.safeParse(value).success || 'Nieprawidłowa szafka.' },
  ],
}
