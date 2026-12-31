import { cache } from 'react'

import { getPayloadClient } from '@/lib/payload'

export type CurrentCampaign = { announcement: string | null; homeTitle: string | null; homeText: string | null }

/** Kampania, która właśnie trwa — do paska nad menu i nagłówka na stronie głównej. Strony odświeżają się co 5 minut. */
export const getCurrentCampaign = cache(async (): Promise<CurrentCampaign | null> => {
  const payload = await getPayloadClient()
  const now = new Date().toISOString()
  const found = await payload.find({
    collection: 'campaigns',
    where: { and: [{ active: { equals: true } }, { startsAt: { less_than_equal: now } }, { endsAt: { greater_than: now } }] },
    sort: '-startsAt',
    depth: 0,
    limit: 1,
    pagination: false,
    select: { announcement: true, homeTitle: true, homeText: true },
  })
  const campaign = found.docs[0]
  return campaign ? { announcement: campaign.announcement?.trim() || null, homeTitle: campaign.homeTitle?.trim() || null, homeText: campaign.homeText?.trim() || null } : null
})
