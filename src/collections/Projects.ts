import type { CollectionConfig, JSONField } from 'payload'
import type { ZodType } from 'zod'

import { isAdmin } from '@/access'
import { catalogSchema, designSchema, pricingSchema, PROJECT_STATUSES, tasksSchema } from '@/lib/projects/types'

/** Pole z opisem sprawdzanym przy każdym zapisie — uszkodzony projekt nigdy nie trafi do bazy. */
const checked = (name: string, schema: ZodType): JSONField => ({
  name,
  type: 'json',
  required: true,
  validate: (value: unknown) => schema.safeParse(value).success || 'Nieprawidłowe dane projektu.',
})

/** Projekty mebli na wymiar. Obsługuje je strona /praca/projekty; zawierają dane klientów, więc widzi je tylko właściciel. */
export const Projects: CollectionConfig = {
  slug: 'projects',
  labels: { singular: 'Projekt na wymiar', plural: 'Projekty na wymiar' },
  admin: { hidden: true, useAsTitle: 'title' },
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  defaultSort: '-updatedAt',
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 120 },
    { name: 'firstName', type: 'text', required: true, maxLength: 80 },
    { name: 'lastName', type: 'text', required: true, maxLength: 80 },
    { name: 'street', type: 'text', required: true, maxLength: 160 },
    { name: 'postalCode', type: 'text', required: true, maxLength: 6 },
    { name: 'city', type: 'text', required: true, maxLength: 100 },
    { name: 'phone', type: 'text', maxLength: 40 },
    { name: 'email', type: 'text', maxLength: 200 },
    { name: 'status', type: 'select', required: true, defaultValue: 'measure', index: true, options: PROJECT_STATUSES.map(({ value, label }) => ({ value, label })) },
    checked('design', designSchema),
    // Kopia cennika z dnia projektu: późniejsza zmiana cen nie zmienia wydanej oferty.
    checked('catalog', catalogSchema),
    checked('pricing', pricingSchema),
    checked('tasks', tasksSchema),
    { name: 'revision', type: 'number', required: true, defaultValue: 1 },
  ],
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({ collection: 'project-files', where: { project: { equals: id } }, req })
      },
    ],
  },
}
