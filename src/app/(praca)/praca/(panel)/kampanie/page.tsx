import type { Metadata } from 'next'
import Link from 'next/link'

import { ArticleSwitch, CampaignSwitch } from '@/components/office/Decisions'
import { campaignPrice, isRunning } from '@/lib/campaigns/plan'
import { PRODUCT_SELECT, toCampaignProduct, toPlan } from '@/lib/campaigns/sync'
import { cn } from '@/lib/cn'
import { getPayloadClient } from '@/lib/payload'
import { relId } from '@/lib/production/board'
import { requireOwner } from '@/lib/production/session'
import type { Campaign } from '@/payload-types'

export const metadata: Metadata = { title: 'Kampanie i poradnik' }

const day = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', timeZone: 'Europe/Warsaw' })
const full = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Warsaw' })

export default async function CampaignsPage() {
  await requireOwner()
  const payload = await getPayloadClient()
  const now = new Date()
  const [campaigns, categories, products, articles] = await Promise.all([
    payload.find({ collection: 'campaigns', depth: 0, pagination: false, sort: 'startsAt', where: { endsAt: { greater_than: now.toISOString() } } }),
    payload.find({ collection: 'categories', depth: 0, pagination: false, select: { title: true } }),
    payload.find({ collection: 'products', depth: 0, pagination: false, where: { _status: { equals: 'published' } }, select: PRODUCT_SELECT }),
    payload.find({ collection: 'articles', depth: 0, pagination: false, sort: 'publishAt', select: { title: true, slug: true, publishAt: true, active: true } }),
  ])
  const names = new Map(categories.docs.map((category) => [category.id, category.title]))
  const running = campaigns.docs.filter((campaign) => isRunning(toPlan(campaign), now))
  const next = campaigns.docs.filter((campaign) => !running.includes(campaign))

  const row = (campaign: Campaign, live: boolean) => {
    const plan = toPlan(campaign)
    const places = (campaign.categories ?? []).flatMap((item) => names.get(relId(item) ?? 0) ?? [])
    // Liczymy tylko trwające i najbliższe: przy odległych ceny mogą się jeszcze zmienić.
    const count = live ? products.docs.filter((product) => relId(product.campaign) === campaign.id).length : products.docs.filter((product) => 'price' in campaignPrice(plan, toCampaignProduct(product), now)).length
    return (
      <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 py-4" key={campaign.id}>
        <div className={cn('min-w-0 flex-1 basis-72', !campaign.active && 'text-ink-soft')}>
          <p>
            <Link className="font-medium underline-offset-4 hover:underline" href={`/admin/collections/campaigns/${campaign.id}`} prefetch={false}>
              {campaign.name}
            </Link>{' '}
            {campaign.percent ? <span className="tabular font-medium">−{campaign.percent}%</span> : null}
            {!campaign.active && ' · odwołana'}
          </p>
          <p className="text-sm text-ink-soft">
            {day.format(new Date(campaign.startsAt))} – {full.format(new Date(campaign.endsAt))}
          </p>
          <p className="text-sm text-ink-soft">
            {campaign.percent ? `${places.length > 0 ? places.join(', ') : 'Cały sklep'} · produktów z obniżką: ${count}` : 'Tylko informacja na pasku, bez obniżek'}
          </p>
        </div>
        <CampaignSwitch active={campaign.active !== false} id={campaign.id} name={campaign.name} />
      </li>
    )
  }

  return (
    <>
      <h1 className="display-3">Kampanie i poradnik</h1>
      <p className="mt-3 max-w-[62ch] text-ink-soft">
        Promocje włączają się i kończą same, o północy. Zmieniają się ceny, pasek nad menu i nagłówek na stronie głównej. Przed promocją i po niej wraca cena regularna, więc obniżka jest zawsze prawdziwa.
      </p>

      <section aria-labelledby="teraz" className="mt-9">
        <h2 className="display-4" id="teraz">
          Teraz
        </h2>
        {running.length === 0 ? <p className="mt-2 text-ink-soft">Żadna promocja teraz nie trwa.</p> : <ul className="mt-3 divide-y divide-line border-y border-line">{running.map((campaign) => row(campaign, true))}</ul>}
      </section>

      <section aria-labelledby="nastepne" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="display-4" id="nastepne">
            Następne
          </h2>
          <Link className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="/admin/collections/campaigns/create" prefetch={false}>
            Dodaj kampanię
          </Link>
        </div>
        <ul className="mt-3 divide-y divide-line border-y border-line">{next.map((campaign) => row(campaign, false))}</ul>
      </section>

      <section aria-labelledby="poradnik" className="mt-12">
        <h2 className="display-4" id="poradnik">
          Poradnik
        </h2>
        <p className="mt-2 max-w-[62ch] text-ink-soft">Porady, po które klienci wchodzą z wyszukiwarki. Każda pojawia się sama w swoim dniu.</p>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {articles.docs.map((article) => {
            const published = new Date(article.publishAt) <= now
            return (
              <li className="flex flex-wrap items-center justify-between gap-x-6 py-2" key={article.id}>
                <div className={cn('min-w-0 flex-1 basis-72', !article.active && 'text-ink-soft')}>
                  <Link className="font-medium underline-offset-4 hover:underline" href={published && article.active ? `/poradnik/${article.slug}` : `/admin/collections/articles/${article.id}`} prefetch={false}>
                    {article.title}
                  </Link>
                  <p className="text-sm text-ink-soft">
                    {!article.active ? 'Ukryty' : published ? `W sklepie od ${full.format(new Date(article.publishAt))}` : `Pojawi się ${full.format(new Date(article.publishAt))}`}
                  </p>
                </div>
                <ArticleSwitch active={article.active !== false} id={article.id} title={article.title} />
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}
