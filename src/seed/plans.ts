import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { Payload } from 'payload'

import { syncCampaigns } from '@/lib/campaigns/sync'

import { ARTICLES } from './articles'
import { CAMPAIGNS, warsawTime } from './campaigns'
import { PROPOSALS, PROPOSAL_UPDATES } from './proposals'

/**
 * Plany prowadzenia sklepu: kampanie, wpisy do poradnika i wydatki do akceptacji. Dopisujemy je w kodzie, a wdrożenie
 * dodaje do sklepu brakujące. Każdy wpis trafia tam tylko raz: to, co właściciel zmieni albo usunie w panelu, zostaje po jego myśli.
 */
const context = { skipRevalidate: true }

async function addOnce<T extends { key: string }>(payload: Payload, prefix: string, items: T[], create: (item: T) => Promise<unknown>): Promise<number> {
  const markers = await payload.find({ collection: 'counters', depth: 0, pagination: false, where: { key: { like: `${prefix}:` } }, select: { key: true } })
  const known = new Set(markers.docs.map((marker) => marker.key))
  let added = 0
  for (const item of items) {
    const key = `${prefix}:${item.key}`
    if (known.has(key)) continue
    await create(item)
    await payload.create({ collection: 'counters', data: { key, value: 1 }, depth: 0 })
    added += 1
  }
  return added
}

export async function syncPlans(payload: Payload): Promise<string[]> {
  const done: string[] = []
  const [categories, products] = await Promise.all([
    payload.find({ collection: 'categories', depth: 0, pagination: false, select: { slug: true } }),
    payload.find({ collection: 'products', depth: 0, pagination: false, select: { slug: true } }),
  ])
  const categoryIds = new Map(categories.docs.map((doc) => [doc.slug, doc.id]))
  const productIds = new Map(products.docs.map((doc) => [doc.slug, doc.id]))

  const campaigns = await addOnce(payload, 'kampania', CAMPAIGNS, ({ key, from, to, categories: slugs = [], ...campaign }) =>
    payload.create({
      collection: 'campaigns',
      data: { ...campaign, key, startsAt: warsawTime(from, '00:00:00'), endsAt: warsawTime(to, '23:59:00'), categories: slugs.flatMap((slug) => categoryIds.get(slug) ?? []), active: true },
      context: { ...context },
    }),
  )
  if (campaigns > 0) done.push(`kampanie: ${campaigns}`)

  const proposals = await addOnce(payload, 'inwestycja', PROPOSALS, (item) => payload.create({ collection: 'proposals', data: { ...item, status: 'open' }, context: { ...context } }))
  if (proposals > 0) done.push(`inwestycje do akceptacji: ${proposals}`)

  for (const { key, was } of PROPOSAL_UPDATES) {
    const item = PROPOSALS.find((proposal) => proposal.key === key)
    const found = await payload.find({ collection: 'proposals', where: { and: [{ key: { equals: key } }, { status: { equals: 'open' } }, { summary: { equals: was } }] }, depth: 0, limit: 1 })
    if (!item || !found.docs[0]) continue
    await payload.update({ collection: 'proposals', id: found.docs[0].id, data: { title: item.title, summary: item.summary, costNote: item.costNote, benefits: item.benefits, steps: item.steps }, depth: 0, context: { ...context } })
    done.push(`zmieniona propozycja: ${key}`)
  }

  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  const articles = await addOnce(payload, 'poradnik', ARTICLES, async ({ key, on, products: slugs, category, image, ...article }) => {
    const markdown = await fs.readFile(path.resolve(process.cwd(), 'seed', 'content', 'poradnik', `${key}.md`), 'utf8')
    const photo = image ? await payload.find({ collection: 'media', where: { filename: { equals: `${image}.jpg` } }, limit: 1, depth: 0, select: { filename: true } }) : null
    await payload.create({
      collection: 'articles',
      data: {
        ...article,
        key,
        slug: key,
        generateSlug: false,
        content: convertMarkdownToLexical({ editorConfig, markdown }),
        image: photo?.docs[0]?.id ?? null,
        category: categoryIds.get(category) ?? null,
        products: slugs.flatMap((slug) => productIds.get(slug) ?? []),
        publishAt: warsawTime(on, '07:00:00'),
        active: true,
      },
      context: { ...context },
    })
  })
  if (articles > 0) done.push(`poradnik: ${articles}`)

  // Ceny z harmonogramu, żeby po wdrożeniu nie czekać na pierwszą wizytę.
  const result = await syncCampaigns(payload)
  if (result.changed > 0) done.push(`ceny z kampanii: ${result.changed}`)
  return done
}
