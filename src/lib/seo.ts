import { articlePath, asCategory, asMedia, deliverySizeOf, isPurchasable, productPath, variantImages } from '@/lib/catalog'
import { deliveryFrom } from '@/lib/cart/totals'
import { configOptions, shownPrice, sizeQuery, versionLabel } from '@/lib/configurator'
import { effectivePrice, fromGrosze, isOnSale, toGrosze } from '@/lib/money'
import { absoluteUrl, getSiteUrl } from '@/lib/site'
import type { PublicReview } from '@/lib/reviewData'
import type { RatingSummary } from '@/lib/reviews'
import type { Article, Product, Setting, ShippingMethod } from '@/payload-types'

/**
 * Opisy stron w formacie, który rozumieją wyszukiwarki (schema.org). Dzięki nim Google może
 * pokazać przy wyniku cenę, dostępność i zdjęcie produktu. Podajemy wyłącznie to, co jest
 * w bazie — niczego nie zgadujemy.
 */

export type JsonLdData = Record<string, unknown>

const AVAILABILITY_URL: Record<Product['availability'], string> = {
  in_stock: 'https://schema.org/InStock',
  // Mebel robiony na zamówienie: można kupić od razu, wysyłka po czasie realizacji.
  made_to_order: 'https://schema.org/BackOrder',
  unavailable: 'https://schema.org/OutOfStock',
}

const clean = <T extends JsonLdData>(data: T): T =>
  Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0)),
  ) as T

function sellerReference(settings: Setting): JsonLdData {
  return clean({
    '@type': 'Organization',
    name: settings.company?.legalName?.trim() || settings.storeName || undefined,
    url: getSiteUrl(),
  })
}

export function organizationJsonLd(settings: Setting): JsonLdData {
  const { company, contact, social } = settings
  const hasAddress = Boolean(company?.street && company?.city)

  return clean({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${getSiteUrl()}/#sprzedawca`,
    name: settings.storeName || undefined,
    legalName: company?.legalName?.trim() || undefined,
    url: getSiteUrl(),
    email: contact?.email || undefined,
    telephone: contact?.phone || undefined,
    taxID: company?.nip?.trim() || undefined,
    address: hasAddress
      ? clean({
          '@type': 'PostalAddress',
          streetAddress: company?.street,
          postalCode: company?.postalCode || undefined,
          addressLocality: company?.city,
          addressCountry: 'PL',
        })
      : undefined,
    sameAs: [social?.instagram, social?.facebook, social?.pinterest].filter((url): url is string => Boolean(url)),
  })
}

export function websiteJsonLd(settings: Setting): JsonLdData {
  return clean({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: settings.storeName || undefined,
    description: settings.seo?.description || settings.tagline || undefined,
    url: getSiteUrl(),
    inLanguage: 'pl-PL',
    publisher: { '@id': `${getSiteUrl()}/#sprzedawca` },
  })
}

export type BreadcrumbItem = { name: string; path: string }

export function breadcrumbJsonLd(items: BreadcrumbItem[]): JsonLdData {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  }
}

export function articleJsonLd(article: Article, settings: Setting): JsonLdData {
  const image = asMedia(article.image)
  return clean({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.metaDescription || article.lead,
    datePublished: article.publishAt,
    dateModified: article.updatedAt > article.publishAt ? article.updatedAt : article.publishAt,
    inLanguage: 'pl-PL',
    mainEntityOfPage: absoluteUrl(articlePath(article)),
    image: image?.url ? absoluteUrl(image.url) : undefined,
    author: sellerReference(settings),
    publisher: sellerReference(settings),
  })
}

export function productJsonLd(
  product: Product,
  settings: Setting,
  shippingMethods: ShippingMethod[],
  rating?: RatingSummary,
  reviews: PublicReview[] = [],
): JsonLdData {
  const variants = product.variants ?? []
  const images = variants.flatMap((variant) => variantImages(variant)).map((image) => (image.url ? absoluteUrl(image.url) : null))
  const uniqueImages = [...new Set(images.filter((url): url is string => Boolean(url)))].slice(0, 8)
  const price = shownPrice(product, effectivePrice(product))
  const sizes = (configOptions(product).sizes ?? []).filter((size) => size.available)
  const category = asCategory(product.category)
  const colors = variants.filter((variant) => variant.available !== false && versionLabel(variant.name).label === 'Kolor').map((variant) => variant.name)
  const sku = variants.find((variant) => variant.sku)?.sku

  const cheapestShipping = deliveryFrom(shippingMethods)[deliverySizeOf(product)]

  // Wymiarów, których nikt nie zmierzył, nie podajemy wyszukiwarkom jako pewnych.
  const { width, depth, height } = product.dimensions?.estimated ? {} : (product.dimensions ?? {})
  const dimension = (value: number | null | undefined) =>
    typeof value === 'number' && value > 0 ? { '@type': 'QuantitativeValue', value, unitCode: 'CMT' } : undefined

  const summary = product.metaDescription || product.shortDescription || undefined
  const offer = (amount: number, query = '') =>
    clean({
      '@type': 'Offer',
      price: amount.toFixed(2),
      url: absoluteUrl(productPath(product)) + query,
      priceCurrency: 'PLN',
      // Cena promocyjna z terminem — wyszukiwarka wie, do kiedy obowiązuje.
      priceValidUntil: isOnSale(product) && product.saleEndsAt ? product.saleEndsAt.slice(0, 10) : undefined,
      availability: AVAILABILITY_URL[isPurchasable(product) ? product.availability : 'unavailable'],
      itemCondition: 'https://schema.org/NewCondition',
      seller: sellerReference(settings),
      shippingDetails:
        cheapestShipping !== null
          ? {
              '@type': 'OfferShippingDetails',
              shippingRate: { '@type': 'MonetaryAmount', value: cheapestShipping.toFixed(2), currency: 'PLN' },
              shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'PL' },
            }
          : undefined,
    })

  return clean({
    '@context': 'https://schema.org',
    '@type': sizes.length > 0 ? 'ProductGroup' : 'Product',
    name: product.title,
    description: summary,
    image: uniqueImages,
    sku: sku || undefined,
    category: category?.title,
    color: colors.length > 0 ? colors.join(', ') : undefined,
    material: product.materials?.trim() || undefined,
    width: sizes.length > 0 ? undefined : dimension(width),
    depth: sizes.length > 0 ? undefined : dimension(depth),
    // Przy kilku wysokościach materaca podaje ją każdy wariant osobno.
    height: sizes.some((size) => size.height) ? undefined : dimension(height),
    brand: product.manufacturer?.name?.trim() || settings.storeName ? { '@type': 'Brand', name: product.manufacturer?.name?.trim() || settings.storeName } : undefined,
    // Tylko prawdziwe, opublikowane opinie — Google karze za oceny, których klient nie zobaczy na stronie.
    aggregateRating:
      rating && rating.count > 0
        ? { '@type': 'AggregateRating', ratingValue: rating.average, reviewCount: rating.count, bestRating: 5, worstRating: 1 }
        : undefined,
    review:
      reviews.length > 0
        ? reviews.slice(0, 5).map((review) =>
            clean({
              '@type': 'Review',
              reviewRating: { '@type': 'Rating', ratingValue: review.rating, bestRating: 5, worstRating: 1 },
              author: { '@type': 'Person', name: review.authorName },
              datePublished: review.createdAt.slice(0, 10),
              name: review.title ?? undefined,
              reviewBody: review.body.slice(0, 500),
            }),
          )
        : undefined,
    ...(sizes.length > 0
      ? {
          // Materac: jeden model, a każdy rozmiar ma własną cenę i adres.
          productGroupID: String(product.id),
          variesBy: 'https://schema.org/size',
          hasVariant: sizes.map((size) =>
            clean({
              '@type': 'Product',
              name: `${product.title}, ${size.name}`,
              description: summary,
              image: uniqueImages[0],
              size: size.name,
              height: dimension(size.height),
              offers: offer(fromGrosze(toGrosze(effectivePrice(product)) + toGrosze(size.priceDelta)), sizeQuery(size)),
            }),
          ),
        }
      : { offers: offer(price) }),
  })
}

/** Lista produktów na stronie sklepu lub kategorii. */
export function productListJsonLd(products: Product[], name: string): JsonLdData {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: product.title,
      url: absoluteUrl(productPath(product)),
    })),
  }
}
