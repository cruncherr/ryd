import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access'

/**
 * Odhaczone etapy zamówień i ręczne przydziały osób. Resztę planu sklep liczy na bieżąco
 * (patrz src/lib/production/plan.ts), więc nie ma tu niczego, co mogłoby się zestarzeć.
 */
export const PlanSteps: CollectionConfig = {
  slug: 'plan-steps',
  labels: { singular: 'Etap zamówienia', plural: 'Etapy zamówień' },
  admin: { hidden: true },
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  indexes: [{ fields: ['order', 'stage'], unique: true }],
  fields: [
    { name: 'order', type: 'relationship', relationTo: 'orders', required: true, index: true },
    { name: 'stage', type: 'text', required: true },
    { name: 'employee', type: 'relationship', relationTo: 'employees' },
    { name: 'doneOn', type: 'text' },
    { name: 'doneBy', type: 'text' },
  ],
}
