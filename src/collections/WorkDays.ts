import { APIError, type CollectionConfig } from 'payload'

import { isAdmin } from '@/access'
import { amountField } from '@/fields/amount'
import { isDay } from '@/lib/production/days'
import { SEGMENTS } from '@/lib/production/parts'
import { DAY_STATUSES, dayTotal, workMinutes } from '@/lib/production/pay'

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const time = (value: unknown) => !value || (typeof value === 'string' && TIME.test(value)) || 'Podaj godzinę, np. 07:30.'

/** Dzień pracy jednego pracownika. Pracownik wypełnia go na /praca, właściciel zatwierdza. */
export const WorkDays: CollectionConfig = {
  slug: 'work-days',
  labels: { singular: 'Dzień pracy', plural: 'Dni pracy' },
  admin: {
    useAsTitle: 'date',
    group: 'Produkcja',
    defaultColumns: ['date', 'employee', 'status', 'total'],
    description: 'Zapis pracy. Najwygodniej zatwierdzać dni na stronie /praca/zatwierdzanie — tutaj możesz coś poprawić ręcznie.',
  },
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  defaultSort: '-date',
  indexes: [{ fields: ['employee', 'date'], unique: true }],
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'employee', type: 'relationship', relationTo: 'employees', label: 'Pracownik', required: true, index: true, admin: { width: '40%' } },
        {
          name: 'date',
          type: 'text',
          label: 'Dzień',
          required: true,
          index: true,
          validate: (value: unknown) => isDay(value) || 'Podaj datę w zapisie RRRR-MM-DD, np. 2027-01-15.',
          admin: { width: '30%', placeholder: 'RRRR-MM-DD' },
        },
        {
          name: 'status',
          type: 'select',
          label: 'Stan',
          required: true,
          defaultValue: 'draft',
          index: true,
          options: DAY_STATUSES.map(({ value, label }) => ({ value, label })),
          admin: { width: '30%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'start', type: 'text', label: 'Początek', validate: time, admin: { width: '33%', placeholder: '07:00' } },
        { name: 'end', type: 'text', label: 'Koniec', validate: time, admin: { width: '33%', placeholder: '15:00' } },
        { name: 'breakMinutes', type: 'number', label: 'Przerwa (min)', min: 0, max: 600, admin: { width: '34%' } },
      ],
    },
    {
      name: 'entries',
      type: 'array',
      label: 'Wykonane elementy',
      labels: { singular: 'Element', plural: 'Elementy' },
      admin: { initCollapsed: true, components: { RowLabel: '@/components/admin/RowLabels#WorkEntryRowLabel' } },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'partName', type: 'text', label: 'Element', required: true, admin: { width: '40%' } },
            { name: 'productTitle', type: 'text', label: 'Mebel', required: true, admin: { width: '60%' } },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'segment',
              type: 'select',
              label: 'Dział',
              required: true,
              options: SEGMENTS.map(({ value, label }) => ({ value, label })),
              admin: { width: '40%' },
            },
            { name: 'quantity', type: 'number', label: 'Sztuk', required: true, min: 1, max: 200, admin: { width: '30%' } },
            amountField({ name: 'rate', label: 'Stawka (zł)', width: '30%' }),
          ],
        },
        { name: 'note', type: 'text', label: 'Uwaga', maxLength: 300 },
        {
          type: 'row',
          fields: [
            { name: 'orderNumber', type: 'text', label: 'Numer zamówienia', admin: { width: '50%', readOnly: true } },
            { name: 'card', type: 'relationship', relationTo: 'workshop-cards', label: 'Karta warsztatowa', admin: { width: '50%', readOnly: true } },
          ],
        },
        { name: 'partId', type: 'text', admin: { hidden: true } },
        { name: 'shopOrder', type: 'relationship', relationTo: 'orders', admin: { hidden: true } },
        { name: 'orderItem', type: 'text', admin: { hidden: true } },
      ],
    },
    {
      name: 'extras',
      type: 'array',
      label: 'Inne prace',
      labels: { singular: 'Praca', plural: 'Inne prace' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'description', type: 'text', label: 'Co zostało zrobione', required: true, maxLength: 300, admin: { width: '50%' } },
            { name: 'minutes', type: 'number', label: 'Czas (min)', min: 0, max: 1440, admin: { width: '25%' } },
            amountField({ name: 'amount', label: 'Kwota (zł)', width: '25%' }),
          ],
        },
      ],
    },
    { name: 'workerNote', type: 'textarea', label: 'Uwagi pracownika', maxLength: 1000 },
    { name: 'ownerComment', type: 'textarea', label: 'Odpowiedź właściciela', maxLength: 1000, admin: { description: 'Pracownik zobaczy ją przy tym dniu.' } },
    {
      type: 'row',
      fields: [
        amountField({ name: 'total', label: 'Razem (zł)', readOnly: true, width: '33%' }),
        { name: 'missing', type: 'number', label: 'Pozycje bez stawki', admin: { readOnly: true, width: '33%' } },
        { name: 'minutes', type: 'number', label: 'Czas pracy (min)', admin: { readOnly: true, width: '34%' } },
      ],
    },
    {
      name: 'payout',
      type: 'relationship',
      relationTo: 'payouts',
      label: 'Wypłata',
      index: true,
      admin: { position: 'sidebar', readOnly: true, description: 'Dzień objęty wypłatą jest zamknięty. Żeby go zmienić, cofnij wypłatę na stronie /praca/wyplaty.' },
    },
    { name: 'submittedAt', type: 'date', label: 'Wysłano', admin: { position: 'sidebar', readOnly: true } },
    { name: 'approvedAt', type: 'date', label: 'Zatwierdzono', admin: { position: 'sidebar', readOnly: true } },
  ],
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        const day = await req.payload.findByID({ collection: 'work-days', id, depth: 0, req, select: { payout: true } })
        if (day.payout) throw new APIError('Ten dzień jest już wypłacony. Żeby go usunąć, cofnij najpierw wypłatę.', 400, null, true)
      },
    ],
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        // Wypłacony dzień jest zamknięty: wypłata zmienia tylko powiązanie, a treść i stan zostają.
        if (originalDoc?.payout && data.payout === undefined) data.payout = originalDoc.payout
        if (originalDoc?.payout && data.payout) throw new APIError('Ten dzień jest już wypłacony. Żeby go zmienić, cofnij najpierw wypłatę.', 400, null, true)
        const next = { ...originalDoc, ...data }
        const status = next.status ?? 'draft'
        // Stawka zapisuje się przy elemencie, więc późniejsza zmiana cennika nie rusza pracy już wykonanej.
        let entries = next.entries ?? []
        if (status !== 'approved' || originalDoc?.status !== 'approved') {
          const { withRates } = await import('@/lib/production/rates')
          entries = await withRates(req, entries)
        }
        const { total, missing } = dayTotal(entries, next.extras ?? [])
        if (status === 'approved' && missing > 0) {
          throw new APIError('Nie można zatwierdzić dnia, w którym brakuje stawek lub kwot. Uzupełnij je i spróbuj ponownie.', 400, null, true)
        }
        const now = new Date().toISOString()
        return {
          ...data,
          entries,
          total,
          missing,
          minutes: workMinutes(next.start, next.end, next.breakMinutes),
          submittedAt: status === 'draft' || status === 'returned' ? null : (next.submittedAt ?? now),
          approvedAt: status === 'approved' ? (next.approvedAt ?? now) : null,
        }
      },
    ],
  },
}
