import { sql } from '@payloadcms/db-postgres'
import { z } from 'zod'

import { syncWhenDue } from '@/lib/campaigns/sync'
import { articlePath, categoryPath, productPath } from '@/lib/catalog'
import { today } from '@/lib/production/days'
import { getPayloadClient } from '@/lib/payload'
import { getArticles, getCategories, getProducts, getPublishedPageSlugs } from '@/lib/queries'
import { clientFingerprint, rateLimit } from '@/lib/rateLimit'
import { ROOMS } from '@/lib/constants'
import { roomPath } from '@/lib/rooms'
import { sharedQuery } from '@/lib/sharedQuery'
import { getSiteUrl } from '@/lib/site'
import { TOPICS, topicPath } from '@/lib/topics'
import { countedPath, isBot, sourceName } from '@/lib/visits'

const body = z.object({ path: z.string().startsWith('/').max(300), first: z.boolean(), referrer: z.string().max(500), tag: z.string().max(60) })

/** Adresy, które naprawdę istnieją w sklepie. Zapamiętane, bo ta lista jest potrzebna przy każdym wejściu. */
const getKnownPaths = sharedQuery('adresy', async (): Promise<string[]> => {
  const [products, categories, pages, articles] = await Promise.all([getProducts(), getCategories(), getPublishedPageSlugs(), getArticles()])
  return [
    '/',
    '/sklep',
    '/szukaj',
    '/tkaniny',
    '/koszyk',
    '/zamowienie',
    '/zamowienie/potwierdzenie',
    '/kontakt',
    '/ulubione',
    '/poradnik',
    ...products.map(productPath),
    ...categories.map(categoryPath),
    ...TOPICS.map(topicPath),
    ...ROOMS.map((room) => roomPath(room.value)),
    ...articles.map(articlePath),
    ...pages.map((page) => `/${page.slug}`),
  ]
})

const done = () => new Response(null, { status: 204 })

/** Dolicza jedną odsłonę. Zapisuje wyłącznie sumy na dzień — bez ciasteczek, adresu IP i danych gościa. */
export async function POST(request: Request): Promise<Response> {
  const payload = await getPayloadClient()
  // Własne wejścia właściciela i automaty nie zawyżają wyniku.
  if (isBot(request.headers.get('user-agent')) || request.headers.get('cookie')?.includes(`${payload.config.cookiePrefix}-token=`)) return done()
  if (!rateLimit(`licznik:${await clientFingerprint()}`, 200, 10 * 60_000)) return done()
  const parsed = body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return new Response(null, { status: 400 })

  syncWhenDue(payload)

  const known = new Set(await getKnownPaths())
  const { path, first, referrer, tag } = parsed.data
  const source = first ? sourceName(referrer, tag, new URL(getSiteUrl()).hostname) : 'W sklepie'
  await payload.db.drizzle.execute(sql`
    insert into visits (day, path, source, views, visits) values (${today()}, ${countedPath(path, known)}, ${source}, 1, ${first ? 1 : 0})
    on conflict (day, path, source) do update set views = visits.views + 1, visits = visits.visits + excluded.visits
  `)
  return done()
}
