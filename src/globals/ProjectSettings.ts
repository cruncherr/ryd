import type { GlobalConfig } from 'payload'

import { isAdmin } from '@/access'
import { catalogSchema } from '@/lib/projects/types'

/** Cennik mebli na wymiar: płyty, obrzeża, okucia, stawki i marża. Edytuje go strona /praca/projekty/cennik. */
export const ProjectSettings: GlobalConfig = {
  slug: 'project-settings',
  label: 'Cennik mebli na wymiar',
  admin: { hidden: true },
  access: { read: isAdmin, update: isAdmin },
  fields: [
    {
      name: 'catalog',
      type: 'json',
      validate: (value: unknown) => value === null || value === undefined || catalogSchema.safeParse(value).success || 'Nieprawidłowy cennik.',
    },
  ],
}
