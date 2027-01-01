import type { Metadata } from 'next'

import { FabricShowcase } from '@/components/home/FabricShowcase'
import { Hero, type HeroSwatch } from '@/components/home/Hero'
import { Collection, ContactBand, Functions, LatestReviews, NewsletterBand, Promotions, Quality, Story, Usps } from '@/components/home/Sections'
import { CategoryTiles, RoomTiles, Steps, type CategoryTile, type RoomTile } from '@/components/home/Showcase'
import { JsonLd } from '@/components/seo/JsonLd'
import { getCurrentCampaign } from '@/lib/campaigns/current'
import { asCategory, asMedia, categoryImage, categoryPath, imageAlt, priceView, productPath } from '@/lib/catalog'
import { catalogItem, fromPrice } from '@/lib/catalogIndex'
import { discountPercent, isOnSale } from '@/lib/money'
import { fabricOption } from '@/lib/configurator'
import { getCategories, getFabrics, getHomepage, getProducts, getSettings } from '@/lib/queries'
import { getLatestReviews, getRatingSummaries } from '@/lib/reviewData'
import { mergeSummaries } from '@/lib/reviews'
import { roomPath, roomPhotos, roomsWithCategories } from '@/lib/rooms'
import { organizationJsonLd, websiteJsonLd } from '@/lib/seo'
import type { Product } from '@/payload-types'

// Tytuł i opis strony głównej pochodzą z ustawień sklepu (patrz layout); tu dochodzi tylko adres kanoniczny.
export const metadata: Metadata = {
  alternates: { canonical: '/' },
}

/** Wybrane meble dopełnione do ośmiu (pełne rzędy): najpierw z działów, których jeszcze nie widać. */
function fullRows(featured: Product[], all: Product[]): Product[] {
  const picked = [...featured]
  const categoryId = (product: Product) => asCategory(product.category)?.id
  for (const repeat of [false, true]) {
    for (const product of all) {
      if (picked.length >= 8) return picked
      if (picked.includes(product) || (!repeat && picked.some((item) => categoryId(item) === categoryId(product)))) continue
      picked.push(product)
    }
  }
  return picked
}

export default async function HomePage() {
  const [homepage, settings, featured, allProducts, categories, fabricDocs, ratings, latestReviews, campaign] = await Promise.all([
    getHomepage(),
    getSettings(),
    getProducts({ featuredOnly: true }),
    getProducts(),
    getCategories(),
    getFabrics(),
    getRatingSummaries(),
    getLatestReviews(3),
    getCurrentCampaign(),
  ])
  // Gdy żaden produkt nie jest oznaczony „Pokaż na stronie głównej”, pokazujemy całą ofertę.
  const products = featured.length > 0 ? fullRows(featured, allProducts) : allProducts

  const fabrics = fabricDocs.map(fabricOption).filter((fabric) => fabric.colors.some((color) => color.available))
  const swatches: HeroSwatch[] = fabrics.flatMap((fabric) =>
    fabric.colors.filter((color) => color.available).map((color) => ({ key: `${fabric.id}-${color.id}`, color: color.swatchColor, type: fabric.type })),
  )
  // Do zachęty w pierwszym ekranie: po jednym–dwa kolory z każdej tkaniny, żeby było widać różnorodność.
  const heroSwatches = fabrics.flatMap((fabric) =>
    fabric.colors
      .filter((color) => color.available)
      .slice(0, 2)
      .map((color) => ({ key: `${fabric.id}-${color.id}`, color: color.swatchColor, type: fabric.type })),
  )

  const tiles: CategoryTile[] = categories.flatMap((category) => {
    const inCategory = allProducts.filter((product) => asCategory(product.category)?.id === category.id)
    const first = inCategory[0]
    if (!first) return []
    const prices = inCategory.map((product) => fromPrice(product).price)
    const image = categoryImage(category, inCategory)
    return [
      {
        title: category.title,
        href: `/sklep/${category.slug}`,
        count: inCategory.length,
        fromPrice: prices.length > 0 ? Math.min(...prices) : null,
        image,
        imageAlt: imageAlt(image, category.title),
      },
    ]
  })

  const roomImages = new Map((homepage.rooms?.items ?? []).map((item) => [item.room, asMedia(item.image)]))
  const shown = new Set(tiles.map((tile) => tile.image?.id))
  const roomTiles: RoomTile[] = roomsWithCategories(categories).map((room) => ({
    title: room.label,
    href: roomPath(room.value),
    images: [roomImages.get(room.value) ?? roomPhotos(room, allProducts, shown)].flat(),
    twins: room.categories.length === 1,
    links: room.categories.map((category) => ({ title: category.title, href: categoryPath(category) })),
  }))

  // Etykieta „Na zdjęciu” — produkt, którego zdjęcie jest w pierwszym ekranie.
  const heroImageId = typeof homepage.hero?.image === 'object' ? homepage.hero?.image?.id : homepage.hero?.image
  const pictured = allProducts.find((product) =>
    (product.variants ?? []).some((variant) =>
      (variant.images ?? []).some((image) => (typeof image === 'object' ? image.id : image) === heroImageId),
    ),
  )
  const spotlight = pictured
    ? {
        title: pictured.title,
        href: productPath(pictured),
        ...fromPrice(pictured),
        discount: isOnSale(pictured) ? discountPercent(pictured.price, priceView(pictured).current) : 0,
        lowest30: catalogItem(pictured).lowest30,
      }
    : null

  const samplesEnabled = settings.samples?.enabled !== false

  // Promocje: tylko trwające obniżki, od największej.
  const onSale = allProducts
    .filter((product) => isOnSale(product))
    .sort((a, b) => {
      const discount = (product: Product) => discountPercent(product.price, priceView(product).current)
      return discount(b) - discount(a)
    })

  return (
    <>
      <JsonLd data={[organizationJsonLd(settings), websiteJsonLd(settings)]} />
      <Hero colorCount={swatches.length} fabricCount={fabrics.length} hero={homepage.hero} spotlight={spotlight} swatches={heroSwatches.slice(0, 7)} />
      <Usps items={homepage.usps} />
      <CategoryTiles
        content={homepage.categories}
        fabricTile={fabrics.length > 0 ? { swatches, colorCount: swatches.length } : null}
        tiles={tiles}
      />
      <Promotions
        content={campaign?.homeTitle ? { ...homepage.promotions, title: campaign.homeTitle, text: campaign.homeText } : homepage.promotions}
        products={onSale}
        ratings={ratings}
      />
      <RoomTiles content={homepage.rooms} tiles={roomTiles} />
      <Collection content={homepage.collection} products={products} ratings={ratings} />
      <LatestReviews overall={mergeSummaries([...ratings.values()])} reviews={latestReviews} />
      <Steps content={homepage.steps} />
      {fabrics.length > 0 && <FabricShowcase content={homepage.fabrics} fabrics={fabrics} samplesEnabled={samplesEnabled} />}
      <Functions content={homepage.functions} />
      <Quality content={homepage.quality} />
      <Story content={homepage.story} />
      <NewsletterBand content={homepage.newsletter} />
      <ContactBand content={homepage.contact} settings={settings} />
    </>
  )
}
