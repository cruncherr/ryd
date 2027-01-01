import { createLocalReq, type Payload } from 'payload'

import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import fs, { stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'

import sharp from 'sharp'

import {
  BED_CATEGORY,
  BEDS,
  CATEGORY,
  CONFIGURATORS,
  CORNER_CATEGORY,
  DETAIL_IMAGES,
  FABRICS,
  HOMEPAGE,
  HOMEPAGE_V2,
  HOMEPAGE_V4,
  HOMEPAGE_V5,
  LEGACY_SAMPLE_FABRICS,
  PAGES,
  PRODUCTS,
  SETTINGS,
  SETTINGS_V2,
  SETTINGS_V4,
  SETTINGS_V5,
  SEED_VERSION,
  SHIPPED_PAGES,
  SHIPPING,
  PRESTIGE_PRICES,
  PRESTIGE_SETTINGS,
  SAMPLE_PROMOTIONS,
  type SeedImage,
} from './data'

import {
  ALL_FABRICS,
  CATALOG,
  CATALOG_CATEGORIES,
  DISCOUNTS_V6,
  EXISTING_MATCHES,
  HOMEPAGE_V6,
  NO_LONGER_FEATURED,
  ROOM_IMAGES,
  SETTINGS_V6,
  SHIPPING_V6,
} from './catalog'

import {
  CARE_UPHOLSTERY,
  CORNERS_V7,
  FURNITURE,
  type Furniture,
  HOMEPAGE_V7,
  isComplete,
  REPLACED_SAMPLES,
  SHIPPED_CARE,
  USAGE_BY_CATEGORY,
} from './furniture'
import {
  BED_MATTRESS,
  CATEGORY_META_TITLES,
  type Mattress,
  MATTRESS_CATEGORY_TEXT,
  MATTRESS_CATEGORY_TEXT_V9,
  MATTRESS_MATCHES,
  MATTRESS_TEXTS,
  mattressMaterials,
  MATTRESSES,
  mattressSizes,
  SAMPLE_MATTRESSES,
  TOPPER_CATEGORY,
} from './mattresses'
import { ANNOUNCEMENT_V12, DELIVERY_SIZE_BY_CATEGORY, HOMEPAGE_V10, SETTINGS_V10, SHIPPING_V10, STAGES } from './offer'
import { NEW_MODELS } from './newModels'
import { BOARDS_REDONE, boardFile, isCloseUp, LUNA_COLOR, LUNA_SLUG, OWN_MODELS, SAMPLE_SOFAS } from './ownModels'
import { PARTNER_CHAIRS } from './partnerChairs'
import { SAFETY_BED, SAFETY_SEAT, SAFETY_SLEEPER } from './furnitureTexts'
import { STUDIO_EARLIER, STUDIO_HERO, STUDIO_LIVE, studioPhotos, studioViews } from './studio'
import { syncPlans } from './plans'
import { WORKSHOP_RULES } from './production'

import type { Product } from '@/payload-types'
import { proposedMeasures } from '@/lib/office/proposedMeasures'
import { ensureWorkshopCard } from '@/lib/production/cards'
import { richTextToPlainText } from '@/lib/richtext/plaintext'

const SEED_DIR = path.resolve(process.cwd(), 'seed')
// Każde wywołanie dostaje własną kopię: Payload i wtyczka magazynu zdjęć zapisują w kontekście znaczniki
// (np. skipCloudStorage po wgraniu pliku), więc wspólny obiekt sprawiłby, że kolejne zdjęcia nie trafią do magazynu.
const context = { skipRevalidate: true }

const relationId = (value: unknown) => (typeof value === 'object' && value !== null ? (value as { id: number }).id : (value as number))

/** Zdjęcie z katalogu seed/media wgrane do biblioteki (jeśli już jest — używamy istniejącego). */
async function ensureMedia(payload: Payload, file: string, alt: string): Promise<number> {
  const filename = `${path.basename(file)}.jpg`
  const existing = await payload.find({ collection: 'media', where: { filename: { equals: filename } }, limit: 1, depth: 0 })
  const found = existing.docs[0]
  if (found) return found.id
  const doc = await payload.create({
    collection: 'media',
    data: { alt },
    filePath: path.join(SEED_DIR, 'media', `${file}.jpg`),
    context: { ...context },
  })
  return doc.id
}

export type SeedResult =
  | { status: 'skipped'; reason: string }
  | { status: 'done'; created: Record<string, number> }

/**
 * Wgrywa dane startowe. Działa bezpiecznie przy ponownym uruchomieniu: tworzy tylko to,
 * czego jeszcze nie ma, i nigdy nie nadpisuje zmian wprowadzonych w panelu.
 * Bez opcji `force` uruchamia się tylko raz (znacznik w ustawieniach sklepu).
 */
export async function seed(payload: Payload, options: { force?: boolean } = {}): Promise<SeedResult> {
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  if (settings.seededAt && !options.force) {
    return { status: 'skipped', reason: 'Dane startowe zostały już wgrane wcześniej.' }
  }

  const created: Record<string, number> = { media: 0, categories: 0, products: 0, shipping: 0, pages: 0 }
  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  const toRichText = (markdown: string) => convertMarkdownToLexical({ editorConfig, markdown })

  // --- Zdjęcia -------------------------------------------------------------
  const mediaIds = new Map<string, number>()

  async function ensureImage(image: SeedImage): Promise<number> {
    const cached = mediaIds.get(image.file)
    if (cached) return cached

    const filename = `${image.file}.jpg`
    const existing = await payload.find({
      collection: 'media',
      where: { filename: { equals: filename } },
      limit: 1,
      depth: 0,
    })
    const found = existing.docs[0]
    if (found) {
      mediaIds.set(image.file, found.id)
      return found.id
    }

    const doc = await payload.create({
      collection: 'media',
      data: { alt: image.alt },
      filePath: path.join(SEED_DIR, 'media', filename),
      context: { ...context },
    })
    created.media = (created.media ?? 0) + 1
    mediaIds.set(image.file, doc.id)
    return doc.id
  }

  const altByFile = new Map<string, string>()
  for (const product of PRODUCTS) {
    for (const image of product.variant.images) altByFile.set(image.file, image.alt)
  }
  for (const image of DETAIL_IMAGES) altByFile.set(image.file, image.alt)
  const imageId = (file: string) => ensureImage({ file, alt: altByFile.get(file) ?? '' })

  // --- Kategoria -----------------------------------------------------------
  const existingCategory = await payload.find({
    collection: 'categories',
    where: { slug: { equals: CATEGORY.slug } },
    limit: 1,
    depth: 0,
  })
  let categoryId = existingCategory.docs[0]?.id
  if (!categoryId) {
    const category = await payload.create({
      collection: 'categories',
      data: { ...CATEGORY, sortOrder: 10 },
      context: { ...context },
    })
    categoryId = category.id
    created.categories = 1
  }

  // --- Produkty ------------------------------------------------------------
  const productIds = new Map<string, number>()
  for (const product of PRODUCTS) {
    const existing = await payload.find({
      collection: 'products',
      where: { slug: { equals: product.slug } },
      limit: 1,
      depth: 0,
      draft: true,
    })
    const found = existing.docs[0]
    if (found) {
      productIds.set(product.slug, found.id)
      continue
    }

    const images: number[] = []
    for (const image of product.variant.images) images.push(await ensureImage(image))

    const functionViews = []
    for (const view of product.functionViews) {
      functionViews.push({ label: view.label, caption: view.caption, image: await imageId(view.file) })
    }

    const doc = await payload.create({
      collection: 'products',
      data: {
        title: product.title,
        slug: product.slug,
        generateSlug: false,
        category: categoryId,
        shortDescription: product.shortDescription,
        price: product.price,
        availability: 'made_to_order',
        leadTime: product.leadTime,
        variants: [
          {
            name: product.variant.name,
            fabric: product.variant.fabric,
            swatchColor: product.variant.swatchColor,
            images,
            available: true,
          },
        ],
        functionViews,
        features: product.features,
        description: toRichText(product.description),
        specs: product.specs,
        care: product.care,
        featured: true,
        sortOrder: product.sortOrder,
        ...samplePromotion(product.slug),
        sampleData: true,
        _status: 'published',
      },
      context: { ...context },
    })
    productIds.set(product.slug, doc.id)
    created.products = (created.products ?? 0) + 1
  }

  // --- Metody dostawy ------------------------------------------------------
  const shippingCount = await payload.count({ collection: 'shipping-methods' })
  if (shippingCount.totalDocs === 0) {
    for (const method of SHIPPING) {
      await payload.create({
        collection: 'shipping-methods',
        data: { ...method, active: true, sampleData: true },
        context: { ...context },
      })
      created.shipping = (created.shipping ?? 0) + 1
    }
  }

  // --- Strony --------------------------------------------------------------
  for (const page of PAGES) {
    const existing = await payload.find({
      collection: 'pages',
      where: { slug: { equals: page.slug } },
      limit: 1,
      depth: 0,
      draft: true,
    })
    if (existing.docs[0]) continue

    const markdown = await fs.readFile(path.join(SEED_DIR, 'content', page.file), 'utf8')
    await payload.create({
      collection: 'pages',
      data: {
        title: page.title,
        slug: page.slug,
        generateSlug: false,
        lead: page.lead,
        content: toRichText(markdown),
        showCompanyDetails: page.showCompanyDetails,
        needsReview: true,
        _status: 'published',
      },
      context: { ...context },
    })
    created.pages = (created.pages ?? 0) + 1
  }

  // --- Strona główna -------------------------------------------------------
  const homepage = await payload.findGlobal({ slug: 'homepage', depth: 0 })
  if (!homepage.hero?.title) {
    const qualityItems = []
    for (const item of HOMEPAGE.quality.items) {
      qualityItems.push({ title: item.title, text: item.text, image: await imageId(item.imageFile) })
    }

    await payload.updateGlobal({
      slug: 'homepage',
      data: {
        needsReview: true,
        hero: {
          eyebrow: HOMEPAGE.hero.eyebrow,
          title: HOMEPAGE.hero.title,
          text: HOMEPAGE.hero.text,
          primaryLabel: HOMEPAGE.hero.primaryLabel,
          primaryUrl: HOMEPAGE.hero.primaryUrl,
          secondaryLabel: HOMEPAGE.hero.secondaryLabel,
          secondaryUrl: HOMEPAGE.hero.secondaryUrl,
          image: await imageId(HOMEPAGE.hero.imageFile),
        },
        usps: HOMEPAGE.usps,
        collection: HOMEPAGE.collection,
        functions: {
          eyebrow: HOMEPAGE.functions.eyebrow,
          title: HOMEPAGE.functions.title,
          text: HOMEPAGE.functions.text,
          product: productIds.get(HOMEPAGE.functions.productSlug),
        },
        quality: {
          eyebrow: HOMEPAGE.quality.eyebrow,
          title: HOMEPAGE.quality.title,
          text: HOMEPAGE.quality.text,
          items: qualityItems,
        },
        story: HOMEPAGE.story,
        contact: HOMEPAGE.contact,
      },
      context: { ...context },
    })
  }

  // --- Ustawienia sklepu ---------------------------------------------------
  await payload.updateGlobal({
    slug: 'settings',
    data: {
      storeName: settings.storeName || SETTINGS.storeName,
      tagline: settings.tagline || SETTINGS.tagline,
      headerNav: settings.headerNav?.length ? settings.headerNav : SETTINGS.headerNav,
      footerNav: settings.footerNav?.length ? settings.footerNav : SETTINGS.footerNav,
      footerText: settings.footerText || SETTINGS.footerText,
      seo: {
        title: settings.seo?.title || SETTINGS.seo.title,
        description: settings.seo?.description || SETTINGS.seo.description,
        image: settings.seo?.image || (await imageId(SETTINGS.seo.imageFile)),
      },
      seededAt: new Date().toISOString(),
    },
    context: { ...context },
  })

  return { status: 'done', created }
}

/** Przykładowa promocja z terminem (od teraz przez kilka dni) — tylko dla produktów z SAMPLE_PROMOTIONS. */
function samplePromotion(slug: string): { salePrice?: number; saleEndsAt?: string } {
  const promotion = SAMPLE_PROMOTIONS[slug]
  if (!promotion) return {}
  return { salePrice: promotion.salePrice, saleEndsAt: new Date(Date.now() + promotion.days * 24 * 60 * 60 * 1000).toISOString() }
}

/**
 * Uzupełnienia danych startowych dla sklepów, które wystartowały przed pojawieniem się konfiguratora:
 * biblioteka tkanin, wymiary i nóżki modeli, kategoria narożników, nowe sekcje strony głównej.
 *
 * Zasada: zmieniamy wyłącznie treści przykładowe, których właściciel jeszcze nie sprawdził
 * (produkt z zaznaczonym „Dane przykładowe”, strona główna z „Teksty przykładowe”) i tylko wtedy,
 * gdy dane miejsce jest puste. Uruchamiane przy każdym wdrożeniu — za drugim razem nie robi nic.
 */
export async function upgradeSeed(payload: Payload): Promise<string[]> {
  const done: string[] = []

  // --- Tkaniny ---------------------------------------------------------------
  // Biblioteka tkanin partnera (Toptextil): tworzymy brakujące kolekcje razem ze zdjęciami kolorów.
  const existingFabrics = await payload.find({ collection: 'fabrics', depth: 0, limit: 200, pagination: false })
  const existingNames = new Set(existingFabrics.docs.map((fabric) => fabric.name))
  const sortBase = existingFabrics.docs.filter((fabric) => !LEGACY_SAMPLE_FABRICS.includes(fabric.name)).length
  let createdFabrics = 0
  for (const [index, fabric] of FABRICS.entries()) {
    if (existingNames.has(fabric.name)) continue
    const colors = []
    for (const color of fabric.colors) {
      colors.push({
        name: color.name,
        swatchColor: color.swatchColor,
        available: true,
        image: color.swatchFile
          ? await ensureMedia(payload, path.join('tkaniny', color.swatchFile), `${fabric.name} ${color.name} — próbka tkaniny`)
          : null,
        photo: color.photoFile
          ? await ensureMedia(payload, path.join('tkaniny', color.photoFile), `${fabric.name} ${color.name} — tkanina na zbliżeniu`)
          : null,
      })
    }
    await payload.create({
      collection: 'fabrics',
      data: {
        name: fabric.name,
        type: fabric.type,
        surchargePercent: fabric.surchargePercent,
        description: fabric.description,
        features: fabric.features,
        composition: fabric.composition,
        martindale: fabric.martindale,
        weight: fabric.weight,
        supplier: fabric.supplier,
        datasheetUrl: fabric.datasheetUrl,
        colors,
        active: true,
        sortOrder: (sortBase + index + 1) * 10,
        // Dopłaty są propozycją sklepu — właściciel potwierdza je w panelu.
        sampleData: true,
      },
      context: { ...context },
    })
    createdFabrics += 1
  }
  if (createdFabrics > 0) done.push(`tkaniny: ${createdFabrics}`)

  const fabricDocs = await payload.find({ collection: 'fabrics', depth: 0, limit: 200, pagination: false })
  const fabricByName = new Map(fabricDocs.docs.map((fabric) => [fabric.name, fabric]))
  // Przykładowe tkaniny z pierwszej wersji (sprzed biblioteki Toptextil) — do zastąpienia.
  const legacyIds = new Set(
    fabricDocs.docs.filter((fabric) => fabric.sampleData && LEGACY_SAMPLE_FABRICS.includes(fabric.name)).map((fabric) => fabric.id),
  )

  // --- Kategoria narożników --------------------------------------------------
  const corners = await payload.find({
    collection: 'categories',
    where: { slug: { equals: CORNER_CATEGORY.slug } },
    limit: 1,
    depth: 0,
  })
  let cornerCategoryId = corners.docs[0]?.id
  const needsCorners = Object.values(CONFIGURATORS).some((config) => config.category === CORNER_CATEGORY.slug)
  if (!cornerCategoryId && needsCorners) {
    const created = await payload.create({
      collection: 'categories',
      data: { ...CORNER_CATEGORY, sortOrder: 20 },
      context: { ...context },
    })
    cornerCategoryId = created.id
    done.push('kategoria: Narożniki')
  }

  // --- Konfiguracja produktów ------------------------------------------------
  for (const [slug, config] of Object.entries(CONFIGURATORS)) {
    const found = await payload.find({ collection: 'products', where: { slug: { equals: slug } }, limit: 1, depth: 0 })
    const product = found.docs[0]
    if (!product || !product.sampleData) continue

    const photoFabric = fabricByName.get(config.photo.fabric)
    const fabricIds = config.fabrics.flatMap((name) => {
      const fabric = fabricByName.get(name)
      return fabric ? [fabric.id] : []
    })
    const relId = (value: unknown) => (typeof value === 'object' && value !== null ? (value as { id: number }).id : value)
    const linkVariant = (variants: NonNullable<typeof product.variants>) =>
      variants.map((variant, index) =>
        index === 0 && photoFabric && (relId(variant.fabricLink) == null || legacyIds.has(relId(variant.fabricLink) as number))
          ? { ...variant, name: config.photo.color, fabric: photoFabric.name, fabricLink: photoFabric.id }
          : variant,
      )

    const configured = (product.fabrics?.length ?? 0) > 0
    if (configured) {
      // Produkt skonfigurowany wcześniej na tkaninach przykładowych — podmieniamy je na tkaniny Toptextil.
      const current = (product.fabrics ?? []).map((fabric) => relId(fabric) as number)
      if (legacyIds.size === 0 || current.length === 0 || !current.every((id) => legacyIds.has(id))) continue
      await payload.update({
        collection: 'products',
        id: product.id,
        data: { fabrics: fabricIds, variants: linkVariant(product.variants ?? []), _status: 'published' },
        context: { ...context },
      })
      done.push(`tkaniny Toptextil: ${slug}`)
      continue
    }

    const variants = linkVariant(product.variants ?? [])
    // Stronę szezlonga klient wybiera w konfiguratorze — w danych technicznych byłaby sprzeczna.
    const specs = (product.specs ?? []).map((spec) =>
      config.sideChoice && spec.label === 'Szezlong' ? { ...spec, value: 'po lewej lub po prawej stronie — do wyboru' } : spec,
    )

    await payload.update({
      collection: 'products',
      id: product.id,
      data: {
        dimensions: { ...product.dimensions, ...config.dimensions },
        fabrics: fabricIds,
        sideChoice: config.sideChoice ?? false,
        defaultSide: config.defaultSide ?? 'right',
        variants,
        specs,
        ...(config.category === CORNER_CATEGORY.slug && cornerCategoryId ? { category: cornerCategoryId } : {}),
        _status: 'published',
      },
      context: { ...context },
    })
    done.push(`konfigurator: ${slug}`)
  }

  // Tkaniny przykładowe, których nie używa już żaden produkt, znikają z próbnika.
  for (const id of legacyIds) {
    const inUse = await payload.count({ collection: 'products', where: { fabrics: { in: [id] } } })
    if (inUse.totalDocs > 0) continue
    await payload.delete({ collection: 'fabrics', id, context: { ...context } })
    done.push(`usunięto przykładową tkaninę ${id}`)
  }

  // --- Sklep wolumenowy: ceny rynkowe i przykładowe promocje -------------------
  // Produkty przykładowe z cenami z okresu edycji limitowanych wracają do cen sklepu.
  // Historia cen zaczyna się od nowa: tamte ceny obowiązywały tylko w trybie testowym.
  for (const seedProduct of PRODUCTS) {
    const found = await payload.find({ collection: 'products', where: { slug: { equals: seedProduct.slug } }, limit: 1, depth: 0 })
    const product = found.docs[0]
    if (!product || !product.sampleData || product.price !== PRESTIGE_PRICES[seedProduct.slug]) continue

    // Najpierw cena regularna (pierwszy wpis historii), potem ewentualna promocja.
    await payload.update({
      collection: 'products',
      id: product.id,
      data: {
        price: seedProduct.price,
        salePrice: null,
        saleStartsAt: null,
        saleEndsAt: null,
        badge: null,
        leadTime: seedProduct.leadTime,
        _status: 'published',
      },
      context: { ...context, resetPriceHistory: true },
    })
    const promotion = samplePromotion(seedProduct.slug)
    if (promotion.salePrice) {
      await payload.update({
        collection: 'products',
        id: product.id,
        data: { ...promotion, _status: 'published' },
        context: { ...context },
      })
    }
    done.push(`ceny sklepu: ${seedProduct.slug}`)
  }

  // --- Dostawa: darmowa kurierska i wniesienie, obie z płatnością przy odbiorze ------
  const shipping = await payload.find({ collection: 'shipping-methods', depth: 0, limit: 50, pagination: false })
  const courier = SHIPPING.find((method) => method.name === 'Dostawa kurierska')
  const carryIn = SHIPPING.find((method) => method.name === 'Dostawa z wniesieniem')
  for (const method of shipping.docs) {
    if (!method.sampleData) continue
    if (carryIn && method.name === PRESTIGE_SETTINGS.whiteGlove.name && method.price === PRESTIGE_SETTINGS.whiteGlove.price) {
      await payload.update({
        collection: 'shipping-methods',
        id: method.id,
        data: { name: carryIn.name, description: carryIn.description, price: carryIn.price, deliveryTime: carryIn.deliveryTime, allowCod: true },
        context: { ...context },
      })
      done.push('dostawa: z wniesieniem')
    }
    if (courier && method.name === courier.name && (method.active === false || method.price !== courier.price) && [199, courier.price].includes(method.price)) {
      await payload.update({
        collection: 'shipping-methods',
        id: method.id,
        data: { active: true, price: courier.price, allowCod: true },
        context: { ...context },
      })
      done.push('dostawa: darmowa kurierska')
    }
  }

  // --- Strona główna -----------------------------------------------------------
  const homepage = await payload.findGlobal({ slug: 'homepage', depth: 0 })
  if (homepage.needsReview && !homepage.steps?.title) {
    await payload.updateGlobal({
      slug: 'homepage',
      data: {
        hero: { ...homepage.hero, ...HOMEPAGE_V2.hero },
        usps: HOMEPAGE_V2.usps,
        collection: HOMEPAGE_V2.collection,
        steps: HOMEPAGE_V2.steps,
        fabrics: HOMEPAGE_V2.fabrics,
      },
      context: { ...context },
    })
    done.push('strona główna: nowe sekcje')
  }

  const homepageNow = await payload.findGlobal({ slug: 'homepage', depth: 0 })
  if (homepageNow.needsReview && !homepageNow.newsletter?.title) {
    const bergen = await payload.find({ collection: 'products', where: { slug: { equals: HOMEPAGE.functions.productSlug } }, limit: 1, depth: 0 })
    await payload.updateGlobal({
      slug: 'homepage',
      data: {
        hero: { ...homepageNow.hero, ...HOMEPAGE_V4.hero },
        usps: HOMEPAGE_V4.usps,
        promotions: HOMEPAGE_V4.promotions,
        categories: HOMEPAGE_V4.categories,
        collection: HOMEPAGE_V4.collection,
        steps: HOMEPAGE_V2.steps,
        fabrics: HOMEPAGE_V2.fabrics,
        functions: {
          eyebrow: HOMEPAGE.functions.eyebrow,
          title: HOMEPAGE.functions.title,
          text: HOMEPAGE.functions.text,
          product: bergen.docs[0]?.id ?? null,
        },
        story: HOMEPAGE.story,
        newsletter: HOMEPAGE_V4.newsletter,
        contact: HOMEPAGE_V4.contact,
      },
      context: { ...context },
    })
    done.push('strona główna: sklep z promocjami')
  }

  // --- Menu, pasek informacji i opis marki --------------------------------------
  // Zmieniamy tylko to, czego właściciel nie ruszał (wartości z poprzednich wersji danych startowych).
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  const navKey = (items: Array<{ label: string; url: string }> | null | undefined) =>
    (items ?? []).map((item) => `${item.label}>${item.url}`).join('|')
  const currentNav = navKey(settings.headerNav)
  const defaultNavs = [SETTINGS.headerNav, SETTINGS_V2.headerNav, PRESTIGE_SETTINGS.headerNav].map(navKey)
  const navIsDefault = currentNav === '' || defaultNavs.includes(currentNav)
  const defaultAnnouncements = [SETTINGS_V2.announcement, PRESTIGE_SETTINGS.announcement]
  const announcementIsDefault = !settings.announcement || defaultAnnouncements.includes(settings.announcement)
  const data = {
    ...(navIsDefault && currentNav !== navKey(SETTINGS_V4.headerNav) ? { headerNav: SETTINGS_V4.headerNav } : {}),
    ...(announcementIsDefault && settings.announcement !== SETTINGS_V4.announcement ? { announcement: SETTINGS_V4.announcement } : {}),
    ...(!settings.tagline || settings.tagline === PRESTIGE_SETTINGS.tagline ? { tagline: SETTINGS.tagline } : {}),
    ...(!settings.footerText || settings.footerText === PRESTIGE_SETTINGS.footerText ? { footerText: SETTINGS.footerText } : {}),
  }
  const changes = Object.entries(data).filter(([key, value]) => settings[key as keyof typeof settings] !== value)
  if (changes.length > 0) {
    await payload.updateGlobal({ slug: 'settings', data: Object.fromEntries(changes), context: { ...context } })
    done.push('menu, pasek informacji i opis marki')
  }

  done.push(...(await upgradeToFixedSizes(payload)))
  done.push(...(await upgradeToFullCatalog(payload)))
  done.push(...(await upgradeToRealFurniture(payload)))
  done.push(...(await upgradeToProduction(payload)))
  done.push(...(await upgradeToMattresses(payload)))
  done.push(...(await upgradeToOwnOffer(payload)))
  done.push(...(await upgradeToOwnModels(payload)))
  done.push(...(await upgradeToPartnerChairs(payload)))
  done.push(...(await restylePhotos(payload)))
  done.push(...(await upgradeToWholeViews(payload)))
  done.push(...(await upgradeToSecondSurvey(payload)))
  done.push(...(await upgradeToCompleteData(payload)))
  done.push(...(await syncPlans(payload)))

  // --- Dokumenty i strony informacyjne ------------------------------------------
  // Podmieniamy tylko szkice, których nikt nie zmieniał w panelu.
  // „Treść przykładowa” zostaje zaznaczona: właściciel nadal musi je przeczytać przed startem.
  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  for (const page of PAGES) {
    const found = await payload.find({ collection: 'pages', where: { slug: { equals: page.slug } }, limit: 1, depth: 0 })
    const doc = found.docs[0]
    if (!doc || !doc.needsReview) continue
    const markdown = await fs.readFile(path.join(SEED_DIR, 'content', page.file), 'utf8')
    const content = convertMarkdownToLexical({ editorConfig, markdown })
    const current = richTextToPlainText(doc.content)
    if (current === richTextToPlainText(content)) continue
    // Nietknięta strona ma treść jednej z poprzednich wersji (skrót na liście) albo datę zmiany równą dacie utworzenia.
    const known = SHIPPED_PAGES[page.slug]?.includes(createHash('sha256').update(current).digest('hex'))
    const untouched = known || Math.abs(new Date(doc.updatedAt).getTime() - new Date(doc.createdAt).getTime()) < 5000
    if (!untouched) continue
    await payload.update({ collection: 'pages', id: doc.id, data: { content, _status: 'published' }, context: { ...context } })
    done.push(`strona: ${page.slug}`)
  }

  return done
}

/**
 * Jednorazowa aktualizacja nr 5: stałe wymiary, wybór ograniczony do tkaniny, kolekcja łóżek.
 * Zapisany numer wersji sprawia, że kolejne wdrożenia nie przywrócą usuniętych łóżek ani tekstów.
 */
async function upgradeToFixedSizes(payload: Payload): Promise<string[]> {
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  if ((settings.seedVersion ?? 0) >= 5) return []
  const done: string[] = []

  // Najprostsza oferta: nóżki takie jak na zdjęciach (wybór można przywrócić w panelu).
  for (const slug of Object.keys(CONFIGURATORS)) {
    const found = await payload.find({ collection: 'products', where: { slug: { equals: slug } }, limit: 1, depth: 0 })
    const product = found.docs[0]
    if (!product?.sampleData || !product.legs?.length) continue
    // Skoro klient nie wybiera nóżek, ich kolor wraca do danych technicznych.
    const legSpec = PRODUCTS.find((item) => item.slug === slug)?.specs.find((spec) => spec.label === 'Kolor nóżek')
    const specs = product.specs ?? []
    await payload.update({
      collection: 'products',
      id: product.id,
      data: {
        legs: [],
        specs: legSpec && !specs.some((spec) => spec.label === legSpec.label) ? [...specs, legSpec] : specs,
        _status: 'published',
      },
      context: { ...context },
    })
    done.push(`bez wyboru nóżek: ${slug}`)
  }

  const corner = await payload.find({ collection: 'categories', where: { slug: { equals: CORNER_CATEGORY.slug } }, limit: 1, depth: 0 })
  const cornerDoc = corner.docs[0]
  if (cornerDoc?.description?.includes('Stronę szezlonga, wymiar i tkaninę')) {
    await payload.update({
      collection: 'categories',
      id: cornerDoc.id,
      data: { description: CORNER_CATEGORY.description },
      context: { ...context },
    })
  }

  // --- Łóżka ---
  const beds = await payload.find({ collection: 'categories', where: { slug: { equals: BED_CATEGORY.slug } }, limit: 1, depth: 0 })
  const category =
    beds.docs[0] ?? (await payload.create({ collection: 'categories', data: { ...BED_CATEGORY, sortOrder: 30 }, context: { ...context } }))
  const fabrics = await payload.find({ collection: 'fabrics', depth: 0, limit: 200, pagination: false })
  const fabricByName = new Map(fabrics.docs.map((fabric) => [fabric.name, fabric]))
  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  for (const bed of BEDS) {
    const existing = await payload.count({ collection: 'products', where: { slug: { equals: bed.slug } } })
    const config = CONFIGURATORS[bed.slug]
    if (existing.totalDocs > 0 || !config) continue

    const imageIds = new Map<string, number>()
    for (const image of bed.variant.images) imageIds.set(image.file, await ensureMedia(payload, image.file, image.alt))
    const photoFabric = fabricByName.get(config.photo.fabric)
    await payload.create({
      collection: 'products',
      data: {
        title: bed.title,
        slug: bed.slug,
        generateSlug: false,
        category: category.id,
        shortDescription: bed.shortDescription,
        price: bed.price,
        availability: 'made_to_order',
        leadTime: bed.leadTime,
        variants: [
          {
            name: photoFabric ? config.photo.color : bed.variant.name,
            fabric: photoFabric?.name,
            fabricLink: photoFabric?.id,
            swatchColor: bed.variant.swatchColor,
            images: [...imageIds.values()],
            available: true,
          },
        ],
        functionViews: bed.functionViews.flatMap((view) => {
          const image = imageIds.get(view.file)
          return image ? [{ label: view.label, caption: view.caption, image }] : []
        }),
        features: bed.features,
        description: convertMarkdownToLexical({ editorConfig, markdown: bed.description }),
        dimensions: config.dimensions,
        fabrics: config.fabrics.flatMap((name) => fabricByName.get(name)?.id ?? []),
        specs: bed.specs,
        care: bed.care,
        featured: true,
        sortOrder: bed.sortOrder,
        sampleData: true,
        _status: 'published',
      },
      context: { ...context },
    })
    done.push(`łóżko: ${bed.slug}`)
  }

  // --- Teksty: podmieniamy tylko te, które są takie jak w poprzedniej wersji ---
  const homepage = await payload.findGlobal({ slug: 'homepage', depth: 0 })
  if (homepage.needsReview) {
    const texts = (value: unknown): string => JSON.stringify(value, (key, item) => (key === 'id' || key === 'image' ? undefined : item))
    const { hero, usps, collection, steps, contact } = homepage
    const data = {
      ...(hero?.title === HOMEPAGE_V4.hero.title && hero.text === HOMEPAGE_V4.hero.text ? { hero: { ...hero, ...HOMEPAGE_V5.hero } } : {}),
      ...(texts(usps) === texts(HOMEPAGE_V4.usps) ? { usps: HOMEPAGE_V5.usps } : {}),
      ...(collection?.text === HOMEPAGE_V4.collection.text ? { collection: HOMEPAGE_V5.collection } : {}),
      ...(steps?.items?.[0]?.text === HOMEPAGE_V2.steps.items[0]?.text ? { steps: HOMEPAGE_V5.steps } : {}),
      ...(contact?.text === HOMEPAGE_V4.contact.text ? { contact: HOMEPAGE_V5.contact } : {}),
    }
    if (Object.keys(data).length > 0) {
      await payload.updateGlobal({ slug: 'homepage', data, context: { ...context } })
      done.push(`strona główna: ${Object.keys(data).join(', ')}`)
    }
  }

  const nav = (items: typeof settings.headerNav) => (items ?? []).map((item) => `${item.label}>${item.url}`).join('|')
  await payload.updateGlobal({
    slug: 'settings',
    data: {
      ...(nav(settings.headerNav) === nav(SETTINGS_V4.headerNav) ? { headerNav: SETTINGS_V5.headerNav } : {}),
      ...(settings.announcement === SETTINGS_V4.announcement ? { announcement: SETTINGS_V5.announcement } : {}),
      ...(settings.seo?.description === SETTINGS.seo.description ? { seo: { ...settings.seo, ...SETTINGS_V5.seo } } : {}),
      seedVersion: 5,
    },
    context: { ...context },
  })
  done.push('menu i ustawienia')
  return done
}

/**
 * Jednorazowa aktualizacja nr 6: pełna oferta do całego domu, zakupy według pomieszczeń, „Dobierz do kompletu”,
 * rabat na kolejne produkty i próg darmowej dostawy. Teksty i ceny właściciela zostają nietknięte.
 */
async function upgradeToFullCatalog(payload: Payload): Promise<string[]> {
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  if ((settings.seedVersion ?? 0) >= 6) return []
  const done: string[] = []

  // --- Kategorie i pomieszczenia ---
  const shippedDescriptions = new Set([CATEGORY.description, CORNER_CATEGORY.description, BED_CATEGORY.description])
  const categoryIds = new Map<string, number>()
  for (const category of CATALOG_CATEGORIES) {
    const found = await payload.find({ collection: 'categories', where: { slug: { equals: category.slug } }, limit: 1, depth: 0 })
    const existing = found.docs[0]
    if (!existing) {
      const created = await payload.create({ collection: 'categories', data: category, context: { ...context } })
      categoryIds.set(category.slug, created.id)
      done.push(`kategoria: ${category.slug}`)
      continue
    }
    categoryIds.set(category.slug, existing.id)
    const data = {
      ...(existing.rooms?.length ? {} : { rooms: category.rooms }),
      ...(shippedDescriptions.has(existing.description ?? '') ? { description: category.description } : {}),
    }
    if (Object.keys(data).length > 0) await payload.update({ collection: 'categories', id: existing.id, data, context: { ...context } })
  }

  // --- Produkty ---
  const fabrics = await payload.find({ collection: 'fabrics', depth: 0, limit: 200, pagination: false })
  const fabricByName = new Map(fabrics.docs.map((fabric) => [fabric.name, fabric]))
  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  for (const entry of CATALOG) {
    const { product } = entry
    const existing = await payload.count({ collection: 'products', where: { slug: { equals: entry.slug } } })
    const category = categoryIds.get(entry.category)
    if (existing.totalDocs > 0 || !category) continue

    const imageIds = new Map<string, number>()
    for (const image of product.variant.images) imageIds.set(image.file, await ensureMedia(payload, image.file, image.alt))
    const photoFabric = entry.photo ? fabricByName.get(entry.photo.fabric) : undefined
    await payload.create({
      collection: 'products',
      data: {
        title: product.title,
        slug: entry.slug,
        generateSlug: false,
        category,
        shortDescription: product.shortDescription,
        price: product.price,
        availability: 'made_to_order',
        leadTime: product.leadTime,
        variants: [
          {
            name: product.variant.name,
            fabric: photoFabric?.name,
            fabricLink: photoFabric?.id,
            swatchColor: product.variant.swatchColor,
            images: [...imageIds.values()],
            available: true,
          },
        ],
        functionViews: product.functionViews.flatMap((view) => {
          const image = imageIds.get(view.file)
          return image ? [{ label: view.label, caption: view.caption, image }] : []
        }),
        features: product.features,
        description: convertMarkdownToLexical({ editorConfig, markdown: product.description }),
        dimensions: entry.dimensions,
        fabrics: entry.fabrics.flatMap((name) => fabricByName.get(name)?.id ?? []),
        sideChoice: Boolean(entry.sideChoice),
        ...(entry.sideChoice ? { defaultSide: entry.sideChoice } : {}),
        specs: product.specs,
        care: product.care,
        featured: Boolean(entry.featured),
        sortOrder: product.sortOrder,
        sampleData: true,
        _status: 'published',
      },
      context: { ...context },
    })
    done.push(`produkt: ${entry.slug}`)
  }

  // --- „Dobierz do kompletu” — dopiero teraz, gdy wszystkie produkty już istnieją ---
  const products = await payload.find({
    collection: 'products',
    depth: 0,
    limit: 500,
    pagination: false,
    select: { slug: true, matches: true, sampleData: true, featured: true },
  })
  const bySlug = new Map(products.docs.map((doc) => [doc.slug, doc]))
  const matchLists = [...CATALOG.map((entry) => [entry.slug, entry.matches] as const), ...Object.entries(EXISTING_MATCHES)]
  for (const [slug, matches] of matchLists) {
    const doc = bySlug.get(slug)
    if (!doc?.sampleData) continue
    const ids = matches.flatMap((item) => bySlug.get(item)?.id ?? [])
    const data = {
      ...(doc.matches?.length || ids.length === 0 ? {} : { matches: ids }),
      ...(NO_LONGER_FEATURED.includes(slug) && doc.featured ? { featured: false } : {}),
    }
    if (Object.keys(data).length > 0) {
      await payload.update({ collection: 'products', id: doc.id, data: { ...data, _status: 'published' }, context: { ...context } })
    }
  }

  // --- Dostawa: koniec darmowej dostawy na każde zamówienie ---
  const shipping = await payload.find({ collection: 'shipping-methods', where: { name: { equals: SHIPPING_V6.name } }, limit: 1, depth: 0 })
  const courier = shipping.docs[0]
  const freeForAll = Boolean(courier?.sampleData && courier.price === 0)
  if (courier && freeForAll) {
    await payload.update({
      collection: 'shipping-methods',
      id: courier.id,
      data: { price: SHIPPING_V6.price },
      context: { ...context },
    })
    done.push('dostawa: płatna')
  }

  // --- Strona główna: podmieniamy tylko teksty takie jak w poprzedniej wersji ---
  const homepage = await payload.findGlobal({ slug: 'homepage', depth: 0 })
  if (homepage.needsReview) {
    const texts = (value: unknown): string => JSON.stringify(value, (key, item) => (key === 'id' || key === 'image' ? undefined : item))
    const { hero, usps, categories, rooms, story } = homepage
    const items = []
    for (const room of ROOM_IMAGES) items.push({ room: room.room, image: await ensureMedia(payload, room.file, room.alt) })
    const data = {
      ...(hero?.text === HOMEPAGE_V5.hero.text ? { hero: { ...hero, ...HOMEPAGE_V6.hero } } : {}),
      ...(texts(usps) === texts(HOMEPAGE_V5.usps) ? { usps: HOMEPAGE_V6.usps } : {}),
      ...(categories?.title === HOMEPAGE_V4.categories.title && !categories.text ? { categories: HOMEPAGE_V6.categories } : {}),
      ...(story?.text === HOMEPAGE.story.text ? { story: { ...story, text: HOMEPAGE_V6.storyText } } : {}),
      ...(rooms?.title || rooms?.items?.length ? {} : { rooms: { ...HOMEPAGE_V6.rooms, items } }),
    }
    if (Object.keys(data).length > 0) {
      await payload.updateGlobal({ slug: 'homepage', data, context: { ...context } })
      done.push(`strona główna: ${Object.keys(data).join(', ')}`)
    }
  }

  // --- Ustawienia ---
  const nav = (items: typeof settings.headerNav) => (items ?? []).map((item) => `${item.label}>${item.url}`).join('|')
  await payload.updateGlobal({
    slug: 'settings',
    data: {
      ...(nav(settings.headerNav) === nav(SETTINGS_V5.headerNav) ? { headerNav: SETTINGS_V6.headerNav } : {}),
      ...(nav(settings.footerNav) === nav(SETTINGS.footerNav) ? { footerNav: [SETTINGS_V6.footerNavFirst, ...SETTINGS.footerNav] } : {}),
      ...(settings.announcement === SETTINGS_V5.announcement ? { announcement: SETTINGS_V6.announcement } : {}),
      ...(settings.tagline === SETTINGS.tagline ? { tagline: SETTINGS_V6.tagline } : {}),
      ...(settings.seo?.description === SETTINGS_V5.seo.description ? { seo: { ...settings.seo, ...SETTINGS_V6.seo } } : {}),
      // W działającym sklepie nie włączamy rabatów bez wiedzy właściciela.
      ...(settings.storeStatus !== 'live' && !settings.discounts?.extraItemEnabled ? { discounts: DISCOUNTS_V6 } : {}),
      seedVersion: 6,
    },
    context: { ...context },
  })
  done.push('menu i ustawienia')
  return done
}

type EditorConfig = Awaited<ReturnType<typeof editorConfigFactory.default>>
type FurnitureContext = { category: number; images: Map<string, number>; fabrics: number[]; productIds: Map<string, number>; editorConfig: EditorConfig }

/** Mebel z danych startowych jako produkt sklepu. Każdy kolor ma własne zdjęcia. */
function furnitureData(item: Furniture, { category, images, fabrics, productIds, editorConfig }: FurnitureContext) {
  const ids = (photos: Array<{ file: string }>) => photos.flatMap(({ file }) => images.get(file) ?? [])
  const colors = item.colors ?? (item.color ? [{ ...item.color, photos: item.photos }] : [])
  return {
    title: item.title,
    slug: item.slug,
    generateSlug: false,
    category,
    shortDescription: item.shortDescription,
    price: item.price as number,
    badge: item.badge,
    availability: 'made_to_order' as const,
    leadTime: item.leadTime ?? 'Realizacja zamówienia: 3–5 tygodni',
    ...(item.maker ? { resale: true, supplierCode: item.supplierCode, manufacturer: item.maker } : {}),
    variants: colors.map(({ name, swatch, photos }) => ({ name, swatchColor: swatch, images: ids(photos), available: true })),
    functionViews: (item.views ?? []).flatMap((view) => {
      const image = images.get(view.file)
      return image ? [{ label: view.label, caption: view.caption, image }] : []
    }),
    features: item.features,
    description: convertMarkdownToLexical({ editorConfig, markdown: item.description }),
    dimensions: item.dimensions,
    fabrics,
    sideChoice: Boolean(item.side),
    ...(item.side ? { defaultSide: item.side } : {}),
    specs: item.specs,
    fillings: item.fillings,
    materials: item.materials,
    care: CARE_UPHOLSTERY,
    usage: item.usage,
    safetyInfo: item.safety,
    matches: (item.matches ?? []).flatMap((slug) => productIds.get(slug) ?? []),
    sortOrder: item.sortOrder,
    sampleData: true,
  }
}

/**
 * Jednorazowa aktualizacja nr 7: prawdziwe meble właściciela zamiast przykładowych narożników.
 * Kompletne modele trafiają od razu do sprzedaży, a te bez ceny, wymiarów lub zdjęć — do panelu jako szkice.
 */
async function upgradeToRealFurniture(payload: Payload): Promise<string[]> {
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  if ((settings.seedVersion ?? 0) >= 7) return []
  const done: string[] = []

  const [categories, fabrics, existing] = await Promise.all([
    payload.find({ collection: 'categories', depth: 0, limit: 200, pagination: false }),
    payload.find({ collection: 'fabrics', depth: 0, limit: 200, pagination: false }),
    payload.find({
      collection: 'products',
      depth: 0,
      limit: 500,
      pagination: false,
      select: { slug: true, sampleData: true, category: true, care: true, usage: true, _status: true },
    }),
  ])
  const categoryBySlug = new Map(categories.docs.map((category) => [category.slug, category]))
  const categorySlugs = new Map(categories.docs.map((category) => [category.id, category.slug]))
  const fabricIds = ALL_FABRICS.flatMap((name) => fabrics.docs.find((fabric) => fabric.name === name && fabric.active !== false)?.id ?? [])
  const productIds = new Map(existing.docs.map((doc) => [doc.slug, doc.id]))
  const editorConfig = await editorConfigFactory.default({ config: payload.config })

  // --- Nowe meble ---
  for (const item of FURNITURE) {
    const category = categoryBySlug.get(item.category)
    if (productIds.has(item.slug) || !category) continue

    const images = new Map<string, number>()
    for (const photo of item.photos) images.set(photo.file, await ensureMedia(payload, photo.file, photo.alt))
    const complete = isComplete(item)
    const created = await payload.create({
      collection: 'products',
      // Szkic może mieć luki — Payload sprawdza wymagane pola dopiero przy publikacji.
      draft: !complete as true,
      data: { ...furnitureData(item, { category: category.id, images, fabrics: fabricIds, productIds, editorConfig }), featured: complete, _status: complete ? 'published' : 'draft' },
      context: { ...context },
    })
    productIds.set(item.slug, created.id)
    done.push(`${complete ? 'produkt' : 'szkic'}: ${item.slug}`)
  }

  // --- Przykładowe narożniki schodzą ze sklepu, ale zostają w panelu ---
  for (const doc of existing.docs) {
    if (!doc.sampleData) continue
    if (REPLACED_SAMPLES.includes(doc.slug)) {
      if (doc._status !== 'published') continue
      await payload.update({ collection: 'products', id: doc.id, data: { _status: 'draft' }, context: { ...context } })
      done.push(`ukryty przykład: ${doc.slug}`)
      continue
    }
    // Pozostałe przykłady dostają informacje o czyszczeniu i użytkowaniu.
    const slug = categorySlugs.get(typeof doc.category === 'object' ? (doc.category?.id ?? 0) : (doc.category ?? 0)) ?? ''
    const usage = USAGE_BY_CATEGORY[slug]
    const data = {
      ...(usage && !doc.usage ? { usage } : {}),
      ...(doc.care && SHIPPED_CARE.has(doc.care) ? { care: CARE_UPHOLSTERY } : {}),
    }
    if (doc._status === 'published' && Object.keys(data).length > 0) {
      await payload.update({ collection: 'products', id: doc.id, data, context: { ...context } })
    }
  }

  // --- Opis kategorii narożników ---
  const corners = categoryBySlug.get('narozniki')
  if (corners && corners.description === CATALOG_CATEGORIES.find((category) => category.slug === 'narozniki')?.description) {
    await payload.update({ collection: 'categories', id: corners.id, data: { description: CORNERS_V7 }, context: { ...context } })
  }

  // --- Strona główna: zdjęcie i pokaz funkcji z prawdziwym meblem ---
  const homepage = await payload.findGlobal({ slug: 'homepage', depth: 1 })
  if (homepage.needsReview) {
    const { hero, functions } = homepage
    const relId = (value: unknown) => (typeof value === 'object' && value !== null ? (value as { id: number }).id : (value as number | null | undefined))
    const heroFile = typeof hero?.image === 'object' ? hero.image?.filename : null
    const showcase = productIds.get(HOMEPAGE_V7.functions.productSlug)
    const heroPhoto = FURNITURE.flatMap((item) => item.photos).find((photo) => photo.file === HOMEPAGE_V7.heroImage)
    const data = {
      ...(heroPhoto && heroFile === `${HOMEPAGE.hero.imageFile}.jpg`
        ? { hero: { ...hero, image: await ensureMedia(payload, heroPhoto.file, heroPhoto.alt) } }
        : {}),
      ...(showcase && functions?.text === HOMEPAGE.functions.text && relId(functions.product) === productIds.get(HOMEPAGE.functions.productSlug)
        ? { functions: { ...functions, title: HOMEPAGE_V7.functions.title, text: HOMEPAGE_V7.functions.text, product: showcase } }
        : {}),
    }
    if (Object.keys(data).length > 0) {
      await payload.updateGlobal({ slug: 'homepage', data, context: { ...context } })
      done.push(`strona główna: ${Object.keys(data).join(', ')}`)
    }
  }

  await payload.updateGlobal({ slug: 'settings', data: { seedVersion: 7 }, context: { ...context } })
  return done
}

/**
 * Jednorazowa aktualizacja nr 8: panel produkcji. Karty warsztatowe dla wszystkich mebli i ogólne zasady działów.
 * Stawek nie wpisujemy — ustala je wyłącznie właściciel.
 */
async function upgradeToProduction(payload: Payload): Promise<string[]> {
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  if ((settings.seedVersion ?? 0) >= 8) return []
  const done: string[] = []
  const req = await createLocalReq({ context: { ...context } }, payload)

  const products = await payload.find({
    collection: 'products',
    depth: 1,
    limit: 500,
    pagination: false,
    select: { title: true, category: true, dimensions: true, sideChoice: true },
  })
  let created = 0
  for (const product of products.docs) if (await ensureWorkshopCard(req, product)) created += 1
  if (created > 0) done.push(`karty warsztatowe: ${created}`)

  const production = await payload.findGlobal({ slug: 'production', depth: 0 })
  if (!Object.values(production.rules ?? {}).some(Boolean)) {
    await payload.updateGlobal({ slug: 'production', data: { rules: WORKSHOP_RULES }, context: { ...context } })
    done.push('zasady działów')
  }

  await payload.updateGlobal({ slug: 'settings', data: { seedVersion: 8 }, context: { ...context } })
  return done
}

/** Wykonuje zadania po kilka naraz: przy 250 zdjęciach robienie wszystkiego po kolei trwałoby kilkanaście minut. */
async function inParallel<T>(items: T[], workers: number, run: (item: T) => Promise<unknown>): Promise<void> {
  const queue = [...items]
  await Promise.all(
    Array.from({ length: workers }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await run(item)
    }),
  )
}

/**
 * Jednorazowa aktualizacja nr 9: materace zamiast trzech przykładowych i tytuły kategorii w Google.
 * Zmiany wprowadzone wcześniej w panelu zostają.
 */
async function upgradeToMattresses(payload: Payload): Promise<string[]> {
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  if ((settings.seedVersion ?? 0) >= 9) return []
  const done: string[] = []

  // --- Kategorie ---
  const categories = await payload.find({ collection: 'categories', depth: 0, limit: 200, pagination: false })
  const sampleText = CATALOG_CATEGORIES.find((category) => category.slug === 'materace')?.description
  for (const category of categories.docs) {
    const metaTitle = category.metaTitle?.trim() ? undefined : CATEGORY_META_TITLES[category.slug]
    const description = category.slug === 'materace' && category.description === sampleText ? MATTRESS_CATEGORY_TEXT : undefined
    if (!metaTitle && !description) continue
    await payload.update({ collection: 'categories', id: category.id, data: { ...(metaTitle ? { metaTitle } : {}), ...(description ? { description } : {}) }, context: { ...context } })
  }

  // --- Produkty (przerwane wgrywanie można dokończyć: to, co już jest, pomijamy) ---
  const existing = await payload.find({
    collection: 'products',
    depth: 0,
    limit: 1000,
    pagination: false,
    select: { slug: true, sampleData: true, matches: true, _status: true },
  })
  const productIds = new Map(existing.docs.map((doc) => [doc.slug, doc.id]))
  const missing = MATTRESSES.filter((item) => !productIds.has(item.slug))
  const category = categories.docs.find((doc) => doc.slug === 'materace')
  if (category && missing.length > 0) {
    const toData = await mattressData(payload, missing, category.id, productIds)
    await inParallel(missing, 4, async (item) => {
      const created = await payload.create({ collection: 'products', data: { ...toData(item), slug: item.slug, generateSlug: false, featured: false }, context: { ...context } })
      productIds.set(item.slug, created.id)
    })
    done.push(`materace: ${missing.length}`)
  }

  // --- Przykładowe materace schodzą ze sklepu, a łóżka polecają prawdziwy ---
  const samples = existing.docs.filter((doc) => doc.sampleData && SAMPLE_MATTRESSES.includes(doc.slug))
  await swapMatches(payload, existing.docs, new Set(samples.map((doc) => doc.id)), productIds.get(BED_MATTRESS))
  for (const doc of samples) {
    if (doc._status !== 'published') continue
    await payload.update({ collection: 'products', id: doc.id, data: { _status: 'draft' }, context: { ...context } })
    done.push(`ukryty przykład: ${doc.slug}`)
  }

  await payload.updateGlobal({ slug: 'settings', data: { seedVersion: 9 }, context: { ...context } })
  return done
}

/** Wgrywa brakujące zdjęcia i zwraca funkcję, która z wpisu w `mattresses.json` robi dane produktu. */
async function mattressData(payload: Payload, items: Mattress[], category: number, productIds: Map<string, number>) {
  const alts = new Map(items.flatMap((item) => item.variants.flatMap((variant) => variant.images.map((file, index) => [file, variant.alt[index] ?? item.title] as const))))
  const images = new Map<string, number>()
  await inParallel([...alts], 5, async ([file, alt]) => images.set(file, await ensureMedia(payload, file, alt)))
  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  const matches = MATTRESS_MATCHES.flatMap((slug) => productIds.get(slug) ?? [])

  return (item: Mattress) => ({
    title: item.title,
    category,
    shortDescription: item.short,
    price: item.price,
    availability: item.availability,
    leadTime: item.lead,
    variants: item.variants.map((variant) => ({
      name: variant.name,
      swatchColor: variant.swatch,
      images: variant.images.flatMap((file) => images.get(file) ?? []),
      available: true,
    })),
    features: item.features,
    description: convertMarkdownToLexical({ editorConfig, markdown: item.description }),
    dimensions: item.heights[0] ? { height: item.heights[0] } : {},
    sizes: mattressSizes(item),
    specs: item.specs.map(([label = '', value = '']) => ({ label, value })),
    fillings: item.fillings,
    materials: mattressMaterials(item),
    care: MATTRESS_TEXTS.care,
    usage: MATTRESS_TEXTS.usage,
    safetyInfo: MATTRESS_TEXTS.safety,
    resale: true,
    manufacturer: { name: null, address: null, email: null },
    matches,
    sortOrder: item.order,
    sampleData: true,
    _status: 'published' as const,
  })
}

type WithMatches = Pick<Product, 'id' | 'matches'> & Partial<Pick<Product, '_status'>>

/** Zastępuje wycofane produkty w „Dobierz do kompletu” jednym innym. */
async function swapMatches(payload: Payload, docs: WithMatches[], removed: Set<number>, replacement: number | undefined): Promise<void> {
  if (!replacement || removed.size === 0) return
  for (const doc of docs) {
    const matches = (doc.matches ?? []).map((item) => (typeof item === 'object' ? item.id : item))
    if (doc._status !== 'published' || removed.has(doc.id) || !matches.some((id) => removed.has(id))) continue
    await payload.update({
      collection: 'products',
      id: doc.id,
      data: { matches: [...new Set(matches.map((id) => (removed.has(id) ? replacement : id)))] },
      context: { ...context },
    })
  }
}

/**
 * Jednorazowa aktualizacja nr 10: materace pod własnymi nazwami i tylko od 1200 zł, ceny mebli bez dostawy,
 * dostawa i wniesienie jako płatne opcje, ceny brakujących mebli, etapy pracy.
 * Zmieniamy wyłącznie dane startowe („do sprawdzenia”) i teksty takie jak w poprzedniej wersji.
 */
async function upgradeToOwnOffer(payload: Payload): Promise<string[]> {
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  if ((settings.seedVersion ?? 0) >= 10) return []
  const done: string[] = []

  // --- Kategorie: gabaryt dostawy i opis materacy ---
  const categories = await payload.find({ collection: 'categories', depth: 0, limit: 200, pagination: false })
  const bySlug = new Map(categories.docs.map((category) => [category.slug, category]))
  for (const category of categories.docs) {
    const deliverySize = DELIVERY_SIZE_BY_CATEGORY[category.slug]
    const description = category.description === MATTRESS_CATEGORY_TEXT_V9 ? MATTRESS_CATEGORY_TEXT : undefined
    if (!deliverySize && !description) continue
    await payload.update({ collection: 'categories', id: category.id, data: { ...(deliverySize ? { deliverySize } : {}), ...(description ? { description } : {}) }, context: { ...context } })
  }

  const existing = await payload.find({
    collection: 'products',
    depth: 0,
    limit: 1000,
    pagination: false,
    select: { slug: true, sampleData: true, matches: true, category: true, resale: true, price: true, salePrice: true, saleEndsAt: true, _status: true },
  })
  const productIds = new Map(existing.docs.map((doc) => [doc.slug, doc.id]))

  // --- Materace z wersji 9 dostają własne nazwy, ceny i opisy; reszta schodzi ze sklepu do szkiców ---
  const renamed = MATTRESSES.flatMap((item) => {
    const doc = existing.docs.find((product) => product.slug === item.was && product.sampleData)
    return doc && !productIds.has(item.slug) ? [{ item, id: doc.id }] : []
  })
  const category = bySlug.get('materace')
  if (category && renamed.length > 0) {
    const toData = await mattressData(payload, renamed.map(({ item }) => item), category.id, productIds)
    await inParallel(renamed, 4, async ({ item, id }) => {
      await payload.update({ collection: 'products', id, data: { ...toData(item), slug: item.slug, generateSlug: false }, context: { ...context, resetPriceHistory: true } })
      productIds.set(item.slug, id)
    })
    const alts = [...new Map(renamed.flatMap(({ item }) => item.variants.flatMap((variant) => variant.images.map((file, index) => [`${path.basename(file)}.jpg`, variant.alt[index] ?? item.title] as const))))]
    const media = await payload.find({ collection: 'media', depth: 0, pagination: false, where: { filename: { in: alts.map(([file]) => file) } }, select: { filename: true, alt: true } })
    await inParallel(media.docs, 5, async (doc) => {
      const alt = alts.find(([file]) => file === doc.filename)?.[1]
      if (alt && alt !== doc.alt) await payload.update({ collection: 'media', id: doc.id, data: { alt }, context: { ...context } })
    })
    done.push(`materace pod własnymi nazwami: ${renamed.length}`)
  }
  const kept = new Set(renamed.map(({ id }) => id))
  const mattressCategories = new Set(['materace', TOPPER_CATEGORY].flatMap((slug) => bySlug.get(slug)?.id ?? []))
  const own = new Set(MATTRESSES.map((item) => item.slug))
  const withdrawn = existing.docs.filter(
    (doc) => doc.resale && doc.sampleData && !kept.has(doc.id) && !own.has(doc.slug) && mattressCategories.has(typeof doc.category === 'object' ? (doc.category?.id ?? 0) : (doc.category ?? 0)),
  )
  await swapMatches(payload, existing.docs.filter((doc) => !kept.has(doc.id)), new Set(withdrawn.map((doc) => doc.id)), productIds.get(BED_MATTRESS))
  const hide = withdrawn.filter((doc) => doc._status === 'published')
  await inParallel(hide, 4, (doc) => payload.update({ collection: 'products', id: doc.id, data: { _status: 'draft' }, context: { ...context } }))
  if (hide.length > 0) done.push(`materace i nakładki poniżej 1200 zł w szkicach: ${hide.length}`)

  // --- Meble: brakujące ceny; komplet danych = mebel wchodzi do sklepu ---
  for (const item of FURNITURE) {
    const doc = existing.docs.find((product) => product.slug === item.slug)
    if (!doc?.sampleData || doc._status === 'published' || typeof doc.price === 'number' || !item.price) continue
    const complete = isComplete(item)
    await payload.update({
      collection: 'products',
      id: doc.id,
      draft: !complete,
      data: { price: item.price, ...(complete ? { featured: true, _status: 'published' as const } : {}) },
      context: { ...context },
    })
    done.push(`${complete ? 'w sklepie' : 'cena w szkicu'}: ${item.slug}`)
  }
  // Dawne promocje zdejmujemy — od teraz obniżki ustawia harmonogram kampanii.
  const oldSales = existing.docs.filter((doc) => doc.sampleData && doc._status === 'published' && typeof doc.salePrice === 'number')
  for (const doc of oldSales) {
    await payload.update({ collection: 'products', id: doc.id, data: { salePrice: null, saleStartsAt: null, saleEndsAt: null }, context: { ...context } })
    done.push(`koniec starej promocji: ${doc.slug}`)
  }

  // --- Dostawa ---
  const shipping = await payload.find({ collection: 'shipping-methods', depth: 0, limit: 50, pagination: false })
  for (const { was, ...method } of SHIPPING_V10) {
    const current = shipping.docs.find((doc) => doc.name === was || doc.name === method.name)
    if (current && !current.sampleData) continue
    const data = { ...method, allowCod: true, sampleData: true }
    if (current) await payload.update({ collection: 'shipping-methods', id: current.id, data, context: { ...context } })
    else await payload.create({ collection: 'shipping-methods', data, context: { ...context } })
    done.push(`dostawa: ${method.name}`)
  }

  // --- Teksty o darmowej dostawie ---
  const homepage = await payload.findGlobal({ slug: 'homepage', depth: 0 })
  const texts = (value: unknown): string => JSON.stringify(value, (key, item) => (key === 'id' ? undefined : item))
  const home = {
    ...(homepage.hero?.text === HOMEPAGE_V6.hero.text ? { hero: { ...homepage.hero, text: HOMEPAGE_V10.heroText } } : {}),
    ...(texts(homepage.usps) === texts(HOMEPAGE_V6.usps) ? { usps: HOMEPAGE_V10.usps } : {}),
  }
  if (Object.keys(home).length > 0) await payload.updateGlobal({ slug: 'homepage', data: home, context: { ...context } })

  // --- Etapy pracy ---
  const production = await payload.findGlobal({ slug: 'production', depth: 0 })
  if (!production.stages?.length) {
    await payload.updateGlobal({ slug: 'production', data: { stages: STAGES }, context: { ...context } })
    done.push('etapy pracy')
  }

  await payload.updateGlobal({
    slug: 'settings',
    data: {
      ...(settings.announcement === SETTINGS_V6.announcement ? { announcement: SETTINGS_V10.announcement } : {}),
      ...(settings.seo?.description === SETTINGS_V6.seo.description ? { seo: { ...settings.seo, description: SETTINGS_V10.seoDescription } } : {}),
      seedVersion: 10,
    },
    context: { ...context },
  })
  return done
}

/** Zdjęcia, które sklep podaje z własnych plików (src/lib/photoList.json). Do magazynu na hostingu nic nie wysyłamy. */
async function ensureOwnMedia(payload: Payload, files: Array<{ file: string; alt: string }>): Promise<Map<string, number>> {
  const names = files.map(({ file }) => `${path.basename(file)}.jpg`)
  const existing = await payload.find({ collection: 'media', depth: 0, pagination: false, where: { filename: { in: names } }, select: { filename: true } })
  const ids = new Map(existing.docs.map((doc) => [doc.filename, doc.id]))
  const images = new Map<string, number>()
  await inParallel(files, 6, async ({ file, alt }) => {
    const filename = `${path.basename(file)}.jpg`
    const source = path.join(SEED_DIR, 'media', `${file}.jpg`)
    let id = ids.get(filename)
    if (!id) {
      const [{ width, height }, { size }] = await Promise.all([sharp(source).metadata(), stat(source)])
      const now = new Date().toISOString()
      const doc = await payload.db.create({
        collection: 'media',
        data: { alt, filename, mimeType: 'image/jpeg', filesize: size, width, height, focalX: 50, focalY: 50, createdAt: now, updatedAt: now },
      })
      id = doc.id as number
    }
    images.set(file, id)
  })
  return images
}

/**
 * Jednorazowa aktualizacja nr 11: modele wybrane przez właściciela w ankiecie i prawdziwe zdjęcia łóżka Luna.
 * Wszystkie są widoczne w sklepie; te bez wymiarów czekają na nie z ceną i zdjęciami (`awaitsDimensions`).
 */
async function upgradeToOwnModels(payload: Payload): Promise<string[]> {
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  if ((settings.seedVersion ?? 0) >= 11) return []
  const done: string[] = []

  const [categories, fabrics, existing, editorConfig] = await Promise.all([
    payload.find({ collection: 'categories', depth: 0, limit: 200, pagination: false }),
    payload.find({ collection: 'fabrics', depth: 0, limit: 200, pagination: false }),
    // Bez `select`: przy szkicach Payload gubi wtedy zdjęcia zapisane w wariantach.
    payload.find({ collection: 'products', depth: 0, pagination: false, draft: true }),
    editorConfigFactory.default({ config: payload.config }),
  ])
  const categoryIds = new Map(categories.docs.map((category) => [category.slug, category.id]))
  const productIds = new Map(existing.docs.map((doc) => [doc.slug, doc.id]))
  const fabricIds = ALL_FABRICS.flatMap((name) => fabrics.docs.find((fabric) => fabric.name === name && fabric.active !== false)?.id ?? [])

  // Przykładowe sofy ustępują miejsca prawdziwym — zostają w sklepie, ale dalej na liście.
  for (const doc of existing.docs) {
    const sortOrder = SAMPLE_SOFAS[doc.slug]
    if (!sortOrder || !doc.sampleData || doc._status !== 'published') continue
    await payload.update({ collection: 'products', id: doc.id, data: { sortOrder }, context: { ...context } })
  }

  // --- Nowe modele ---
  const fresh = OWN_MODELS.filter((item) => !productIds.has(item.slug) && categoryIds.has(item.category))
  const earlier = FURNITURE.flatMap((item) => {
    const stem = STUDIO_LIVE ? STUDIO_EARLIER[item.slug] : undefined
    return stem && item.color ? [{ item, photos: studioPhotos(stem, item.title, item.color.name, true), views: studioViews(stem) ?? [] }] : []
  })
  const files = [
    ...new Map(
      [...fresh.flatMap((item) => (item.colors ?? []).flatMap((color) => color.photos)), ...LUNA_COLOR.photos, ...earlier.flatMap(({ photos }) => photos)].map((photo) => [photo.file, photo]),
    ).values(),
  ]
  const images = await ensureOwnMedia(payload, files)
  for (const item of fresh) {
    const created = await payload.create({
      collection: 'products',
      data: {
        ...furnitureData(item, { category: categoryIds.get(item.category) as number, images, fabrics: fabricIds, productIds, editorConfig }),
        featured: isComplete(item),
        _status: 'published',
      },
      context: { ...context },
    })
    productIds.set(item.slug, created.id)
  }
  if (fresh.length > 0) done.push(`nowe modele: ${fresh.length}`)

  // --- Zdjęcia studyjne w meblach, które już były w sklepie. Galerii zmienionej w panelu nie ruszamy. ---
  const studio = new Map<string, { variants: NonNullable<Product['variants']>; functionViews: NonNullable<Product['functionViews']> }>()
  const originals = await payload.find({ collection: 'media', depth: 0, pagination: false, where: { filename: { in: earlier.flatMap(({ item }) => item.photos.map(({ file }) => `${file}.jpg`)) } }, select: { filename: true } })
  const originalIds = new Map(originals.docs.map((doc) => [doc.filename, doc.id]))
  for (const { item, photos, views } of earlier) {
    const doc = existing.docs.find((product) => product.slug === item.slug)
    const [variant, ...others] = doc?.variants ?? []
    const shipped = item.photos.map(({ file }) => originalIds.get(`${file}.jpg`))
    const current = (variant?.images ?? []).map(relationId)
    if (!doc?.sampleData || !variant || others.length > 0 || current.join() !== shipped.join()) continue
    const functionViews = views.flatMap((view) => {
      const image = images.get(view.file)
      return image ? [{ label: view.label, caption: view.caption, image }] : []
    })
    studio.set(item.slug, { variants: [{ ...variant, images: [...photos.flatMap(({ file }) => images.get(file) ?? []), ...current] }], functionViews: functionViews.length > 0 ? functionViews : (doc.functionViews ?? []) })
    if (doc._status !== 'published') continue
    await payload.update({ collection: 'products', id: doc.id, data: studio.get(item.slug)!, context: { ...context } })
    done.push(`zdjęcia studyjne: ${item.slug}`)
  }

  // --- Meble, które czekały w szkicach na zdjęcia albo wymiary ---
  for (const item of FURNITURE) {
    const doc = existing.docs.find((product) => product.slug === item.slug)
    if (!doc?.sampleData || doc._status === 'published') continue
    const luna = item.slug === LUNA_SLUG && !doc.variants?.length
    if (!luna && !doc.variants?.some((variant) => variant.images?.length)) continue
    const price = doc.price ?? item.price
    if (!price) continue
    await payload.update({
      collection: 'products',
      id: doc.id,
      data: {
        price,
        ...studio.get(item.slug),
        ...(luna ? { featured: true, variants: [{ name: LUNA_COLOR.name, swatchColor: LUNA_COLOR.swatch, images: LUNA_COLOR.photos.flatMap(({ file }) => images.get(file) ?? []), available: true }] } : {}),
        _status: 'published',
      },
      context: { ...context },
    })
    done.push(`w sklepie: ${item.slug}`)
  }

  // --- Strona główna: ten sam narożnik na zdjęciu studyjnym, o ile nikt nie zmienił zdjęcia w panelu ---
  const homepage = await payload.findGlobal({ slug: 'homepage', depth: 1 })
  const heroImage = images.get(STUDIO_HERO.to)
  if (heroImage && typeof homepage.hero?.image === 'object' && homepage.hero.image?.filename === `${STUDIO_HERO.from}.jpg`) {
    await payload.updateGlobal({ slug: 'homepage', data: { hero: { ...homepage.hero, image: heroImage } }, context: { ...context } })
    done.push('zdjęcie główne strony startowej')
  }

  await payload.updateGlobal({ slug: 'settings', data: { seedVersion: 11 }, context: { ...context } })
  return done
}

/** Jednorazowa aktualizacja nr 12: krzesła od Moskała Meble i hasło na pasku (jeśli nikt go nie zmienił). Innych produktów nie rusza. */
async function upgradeToPartnerChairs(payload: Payload): Promise<string[]> {
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  if ((settings.seedVersion ?? 0) >= 12) return []

  const [categories, fabrics, existing, editorConfig] = await Promise.all([
    payload.find({ collection: 'categories', depth: 0, limit: 200, pagination: false }),
    payload.find({ collection: 'fabrics', depth: 0, limit: 200, pagination: false }),
    payload.find({ collection: 'products', depth: 0, pagination: false, draft: true, select: { slug: true } }),
    editorConfigFactory.default({ config: payload.config }),
  ])
  const category = categories.docs.find(({ slug }) => slug === 'krzesla')
  const productIds = new Map(existing.docs.map((doc) => [doc.slug, doc.id]))
  const fabricIds = ALL_FABRICS.flatMap((name) => fabrics.docs.find((fabric) => fabric.name === name && fabric.active !== false)?.id ?? [])
  const fresh = category ? PARTNER_CHAIRS.filter((item) => !productIds.has(item.slug)) : []
  const images = await ensureOwnMedia(payload, fresh.flatMap((item) => (item.colors ?? []).flatMap((color) => color.photos)))
  for (const item of fresh) {
    await payload.create({
      collection: 'products',
      data: { ...furnitureData(item, { category: category!.id, images, fabrics: fabricIds, productIds, editorConfig }), featured: false, _status: 'published' },
      context: { ...context },
    })
  }

  const announcement = settings.announcement === SETTINGS_V10.announcement ? { announcement: ANNOUNCEMENT_V12 } : {}
  await payload.updateGlobal({ slug: 'settings', data: { ...announcement, seedVersion: 12 }, context: { ...context } })
  return fresh.length > 0 ? [`krzesła od producenta: ${fresh.length}`] : []
}

/** Ujęcia obrobione na nowo (równe światło, miękki cień, ten sam kadr): początek nazwy pliku i numery. Nowy plik ma numer większy o 10. */
const RESTYLED: Record<string, number[]> = {
  'auris-max': [1, 2, 3, 4, 5, 6],
  'velaro-grand': [1, 2],
  'torino-max': [1, 2, 3],
  'monza-xl': [1, 2, 3, 5, 6],
  'modena-lux': [1, 2, 3, 4],
  plasa: [8],
  modulo: [4, 5],
  varsovia: [1, 2, 3, 4],
  contessa: [1],
  trapani: [1, 2],
  conca: [1],
  regina: [1],
  mezza: [1],
}

/**
 * Podmienia plik w rekordzie zdjęcia, więc galerie, poradnik i strona główna od razu pokazują nowe ujęcie.
 * Zdjęć wgranych w panelu pod innymi nazwami nie dotyczy, a powtórne uruchomienie niczego nie zmienia.
 */
async function restylePhotos(payload: Payload): Promise<string[]> {
  const name = (stem: string, number: number) => `${stem}-${String(number).padStart(2, '0')}.jpg`
  const renamed = new Map(Object.entries(RESTYLED).flatMap(([stem, numbers]) => numbers.map((number): [string, string] => [name(stem, number), name(stem, number + 10)])).concat(BOARDS_REDONE.map((stem) => [`${stem}-plansza.jpg`, `${boardFile(stem)}.jpg`])))
  const { docs } = await payload.find({ collection: 'media', depth: 0, pagination: false, where: { filename: { in: [...renamed.keys(), ...renamed.values()] } }, select: { filename: true } })
  const taken = new Set(docs.map((doc) => doc.filename))
  const old = docs.flatMap((doc) => {
    const filename = renamed.get(doc.filename ?? '')
    return filename && !taken.has(filename) ? [{ id: doc.id, filename }] : []
  })
  await inParallel(old, 6, async ({ id, filename }) => {
    const source = path.join(SEED_DIR, 'media', filename)
    const [{ width, height }, { size }] = await Promise.all([sharp(source).metadata(), stat(source)])
    await payload.db.updateOne({ collection: 'media', id, data: { filename, filesize: size, width, height, updatedAt: new Date().toISOString() } })
  })
  return old.length > 0 ? [`zdjęcia w nowej obróbce: ${old.length}`] : []
}

/** Zdjęcia zrobione na nowo: ten sam mebel, wycięty z szarego tła na białe. */
const RETAKEN: Record<string, string> = { 'bergamo-xl-01': 'bergamo-xl-04', 'bergamo-xl-02': 'bergamo-xl-05', 'bergamo-xl-03': 'bergamo-xl-06', 'lunaro-01': 'lunaro-02' }
/** Meble, które dostały dodatkowe całe ujęcia. */
const MORE_VIEWS = ['naroznik-modulo-soft', 'naroznik-plasa', 'naroznik-monza-xl']
const MODELS_V13 = ['naroznik-ambra', 'lozko-duetto']
/** Modele, którym druga ankieta dodała kolor. */
const COLORS_V14 = ['naroznik-marco-xl', 'naroznik-luxor', 'sofa-cubo']
/** Tu zbliżenie pokazuje tkaninę albo warstwy, a nie ucięty mebel. */
const TEXTURES = ['materace', 'nakladki-na-materac']

/**
 * Jednorazowa aktualizacja nr 13: w galerii mebel jest zawsze cały, a zbliżenia zostają na podpisanej planszy.
 * Do tego nowe ujęcia kilku narożników oraz dwa modele dodane przez właściciela. Zdjęć dodanych w panelu nie ruszamy.
 */
async function upgradeToWholeViews(payload: Payload): Promise<string[]> {
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  if ((settings.seedVersion ?? 0) >= 13) return []
  const done: string[] = []

  const [categories, fabrics, existing, library, editorConfig] = await Promise.all([
    payload.find({ collection: 'categories', depth: 0, limit: 200, pagination: false }),
    payload.find({ collection: 'fabrics', depth: 0, limit: 200, pagination: false }),
    // Bez `select`: przy szkicach Payload gubi wtedy zdjęcia zapisane w wariantach.
    payload.find({ collection: 'products', depth: 0, pagination: false, draft: true }),
    payload.find({ collection: 'media', depth: 0, pagination: false, select: { filename: true, alt: true } }),
    editorConfigFactory.default({ config: payload.config }),
  ])
  const categoryIds = new Map(categories.docs.map((category) => [category.slug, category.id]))
  const productIds = new Map(existing.docs.map((doc) => [doc.slug, doc.id]))
  const fabricIds = ALL_FABRICS.flatMap((name) => fabrics.docs.find((fabric) => fabric.name === name && fabric.active !== false)?.id ?? [])
  const textures = TEXTURES.map((slug) => categoryIds.get(slug))

  const items = new Map([...FURNITURE, ...OWN_MODELS].map((item) => [item.slug, item]))
  const galleries = (slug: string) => {
    const item = items.get(slug)
    return item?.colors ?? (item?.color ? [{ ...item.color, photos: item.photos }] : [])
  }
  const fresh = MODELS_V13.flatMap((slug) => (productIds.has(slug) ? [] : (items.get(slug) ?? [])))
  const retaken = new Set(Object.values(RETAKEN))
  const images = await ensureOwnMedia(payload, [
    ...MORE_VIEWS.flatMap((slug) => galleries(slug).flatMap((color) => color.photos)),
    ...[...items.values()].flatMap((item) => item.photos.filter(({ file }) => retaken.has(file))),
    ...fresh.flatMap((item) => (item.colors ?? []).flatMap((color) => color.photos)),
  ])

  const photos = new Map(library.docs.map((doc) => [doc.id, { file: (doc.filename ?? '').replace(/\.jpg$/, ''), alt: doc.alt ?? '' }]))
  const retake = (id: number) => images.get(RETAKEN[photos.get(id)?.file ?? ''] ?? '') ?? id
  let changed = 0
  for (const doc of existing.docs) {
    if (!doc.sampleData || textures.includes(relationId(doc.category))) continue
    const more = MORE_VIEWS.includes(doc.slug)
    const variants = (doc.variants ?? []).map((variant) => {
      const before = (variant.images ?? []).map(relationId)
      const whole = before.filter((id) => !isCloseUp(photos.get(id)?.alt ?? '')).map(retake)
      const kept = whole.length > 0 ? whole : before
      // Dodatkowe ujęcia tylko wtedy, gdy nikt nie przestawił galerii w panelu.
      const shipped = more ? (galleries(doc.slug).find(({ name }) => name === variant.name)?.photos ?? []).flatMap(({ file }) => images.get(file) ?? []) : []
      return { ...variant, images: shipped.length > kept.length && shipped.filter((id) => kept.includes(id)).join() === kept.join() ? shipped : kept }
    })
    const views = (doc.functionViews ?? []).map((view) => ({ ...view, image: retake(relationId(view.image)) }))
    const shippedViews = more ? (items.get(doc.slug)?.views ?? []) : []
    const functionViews =
      shippedViews.length > views.length && views.every((view, index) => view.label === shippedViews[index]?.label)
        ? shippedViews.flatMap((view) => { const image = images.get(view.file); return image ? [{ label: view.label, caption: view.caption, image }] : [] })
        : views
    const sleeps = functionViews.length > views.length && !doc.specs?.some(({ label }) => label === 'Funkcja spania')
    const key = (list: Array<{ images?: unknown[] | null }>, shown: Array<{ image: unknown }>) => JSON.stringify([list.map((variant) => (variant.images ?? []).map(relationId)), shown.map((view) => relationId(view.image))])
    if (key(variants, functionViews) === key(doc.variants ?? [], doc.functionViews ?? [])) continue
    await payload.update({
      collection: 'products',
      id: doc.id,
      data: { variants, functionViews, ...(sleeps ? { specs: [{ label: 'Funkcja spania', value: 'tak' }, ...(doc.specs ?? [])] } : {}) },
      draft: doc._status !== 'published',
      context: { ...context },
    })
    changed += 1
  }
  if (changed > 0) done.push(`galerie bez uciętych kadrów: ${changed}`)

  for (const item of fresh) {
    const category = categoryIds.get(item.category)
    if (!category) continue
    await payload.create({
      collection: 'products',
      data: { ...furnitureData(item, { category, images, fabrics: fabricIds, productIds, editorConfig }), featured: false, _status: 'published' },
      context: { ...context },
    })
    done.push(`nowy model: ${item.slug}`)
  }

  await payload.updateGlobal({ slug: 'settings', data: { seedVersion: 13 }, context: { ...context } })
  return done
}

/** Przykładowe meble schodzą na koniec listy, za prawdziwe. */
const SAMPLES_LAST = ['naroznik-rozkladany-oslo', 'naroznik-stavanger', 'naroznik-modulowy-kalmar', ...Object.keys(SAMPLE_SOFAS), ...BEDS.map(({ slug }) => slug)]

/**
 * Jednorazowa aktualizacja nr 14: modele z drugiej ankiety, nowe kolory trzech mebli i wymiary z dokumentów właściciela.
 * Mebli i kolorów, które ktoś zmienił w panelu, nie ruszamy.
 */
async function upgradeToSecondSurvey(payload: Payload): Promise<string[]> {
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  if ((settings.seedVersion ?? 0) >= 14) return []
  const done: string[] = []

  const [categories, fabrics, existing, editorConfig] = await Promise.all([
    payload.find({ collection: 'categories', depth: 0, limit: 200, pagination: false }),
    payload.find({ collection: 'fabrics', depth: 0, limit: 200, pagination: false }),
    // Bez `select`: przy szkicach Payload gubi wtedy zdjęcia zapisane w wariantach.
    payload.find({ collection: 'products', depth: 0, pagination: false, draft: true }),
    editorConfigFactory.default({ config: payload.config }),
  ])
  const categoryIds = new Map(categories.docs.map((category) => [category.slug, category.id]))
  const productIds = new Map(existing.docs.map((doc) => [doc.slug, doc.id]))
  const fabricIds = ALL_FABRICS.flatMap((name) => fabrics.docs.find((fabric) => fabric.name === name && fabric.active !== false)?.id ?? [])
  const fresh = NEW_MODELS.filter((item) => !productIds.has(item.slug) && categoryIds.has(item.category))

  // --- Meble, które już są w sklepie: brakujące kolory, wymiary z dokumentów i miejsce na liście ---
  const earlier = existing.docs.flatMap((doc) => {
    if (!doc.sampleData) return []
    const item = OWN_MODELS.find(({ slug }) => slug === doc.slug)
    const names = new Set((doc.variants ?? []).map(({ name }) => name))
    const colors = COLORS_V14.includes(doc.slug) ? (item?.colors ?? []).filter(({ name }) => !names.has(name)) : []
    const dimensions = item?.dimensions && !doc.dimensions?.width && !doc.dimensions?.depth ? item.dimensions : undefined
    const last = SAMPLES_LAST.includes(doc.slug) && (doc.sortOrder ?? 0) < 200
    return colors.length > 0 || dimensions || last ? [{ doc, colors, dimensions, last }] : []
  })
  const images = await ensureOwnMedia(payload, [
    ...fresh.flatMap((item) => (item.colors ?? []).flatMap((color) => color.photos)),
    ...earlier.flatMap(({ colors }) => colors.flatMap((color) => color.photos)),
  ])
  for (const { doc, colors, dimensions, last } of earlier) {
    const added = colors.map(({ name, swatch, photos }) => ({ name, swatchColor: swatch, images: photos.flatMap(({ file }) => images.get(file) ?? []), available: true }))
    await payload.update({
      collection: 'products',
      id: doc.id,
      data: {
        ...(added.length > 0 ? { variants: [...(doc.variants ?? []), ...added] } : {}),
        ...(dimensions ? { dimensions: { ...doc.dimensions, ...dimensions } } : {}),
        ...(last ? { sortOrder: (doc.sortOrder ?? 0) + 200 } : {}),
      },
      draft: doc._status !== 'published',
      context: { ...context },
    })
    if (added.length > 0) done.push(`nowy kolor: ${doc.slug}`)
    if (dimensions) done.push(`wymiary: ${doc.slug}`)
  }

  for (const item of fresh) {
    const created = await payload.create({
      collection: 'products',
      data: {
        ...furnitureData(item, { category: categoryIds.get(item.category) as number, images, fabrics: fabricIds, productIds, editorConfig }),
        featured: false,
        _status: 'published',
      },
      context: { ...context },
    })
    productIds.set(item.slug, created.id)
  }
  if (fresh.length > 0) done.push(`modele z drugiej ankiety: ${fresh.length}`)

  await payload.updateGlobal({ slug: 'settings', data: { seedVersion: 14 }, context: { ...context } })
  return done
}

/** Przykładowe meble z pierwszych wersji sklepu. Nie są z oferty właściciela i znikają przy uruchomieniu (patrz /praca/uruchomienie). */
const EXAMPLES = new Set([...SAMPLES_LAST, ...CATALOG.map(({ slug }) => slug)])

/** Bezpieczeństwo przykładowych mebli, gdyby właściciel jednak je robił. */
const EXAMPLE_SAFETY: Record<string, string> = {
  sofy: SAFETY_SLEEPER,
  lozka: SAFETY_BED,
  'panele-scienne': 'Przykręć panele do nośnej ściany kołkami dobranymi do jej rodzaju.\nNie zbliżaj do paneli otwartego ognia ani żarzących się papierosów.',
  poduszki: 'Nie zbliżaj do poduszek otwartego ognia ani żarzących się papierosów.',
  'stoliki-i-stoly': 'Nie stawaj ani nie siadaj na blacie.\nGorące naczynia stawiaj na podkładce.',
}

/**
 * Jednorazowa aktualizacja nr 15: szef kazał uzupełnić wszystkie dane. Meble bez wymiarów dostają orientacyjne („ok.”)
 * i wchodzą do sprzedaży, a znak „dane przykładowe” zostaje tylko przy meblach spoza oferty właściciela.
 */
async function upgradeToCompleteData(payload: Payload): Promise<string[]> {
  const settings = await payload.findGlobal({ slug: 'settings', depth: 0 })
  if ((settings.seedVersion ?? 0) >= SEED_VERSION) return []
  const done: string[] = []
  const [products, categories, fabrics, shipping, pages, homepage, roomPhotos] = await Promise.all([
    // Bez `select`: przy szkicach Payload gubi wtedy zdjęcia zapisane w wariantach.
    payload.find({ collection: 'products', depth: 0, pagination: false, draft: true }),
    payload.find({ collection: 'categories', depth: 0, pagination: false, select: { slug: true } }),
    payload.find({ collection: 'fabrics', depth: 0, pagination: false, where: { sampleData: { equals: true } }, select: { name: true } }),
    payload.find({ collection: 'shipping-methods', depth: 0, pagination: false, where: { sampleData: { equals: true } }, select: { name: true } }),
    payload.find({ collection: 'pages', depth: 0, pagination: false, where: { and: [{ slug: { in: ['o-nas', 'dostawa-i-platnosci'] } }, { needsReview: { equals: true } }] }, select: { slug: true } }),
    payload.findGlobal({ slug: 'homepage', depth: 0 }),
    payload.find({ collection: 'media', depth: 0, pagination: false, where: { filename: { like: 'pokoj-' } }, select: { filename: true } }),
  ])
  const categoryOf = new Map(categories.docs.map((category) => [category.id, category.slug]))

  let measured = 0
  // Po kolei: meble wskazują na siebie nawzajem („Dobierz do kompletu”), więc równoległe zapisy zablokowałyby się w bazie.
  for (const doc of products.docs) {
    const example = EXAMPLES.has(doc.slug)
    const proposed = doc.dimensions?.width || doc.dimensions?.depth || doc.sizes?.length ? undefined : proposedMeasures(doc.slug)
    const safetyInfo = example && !doc.safetyInfo?.trim() ? (EXAMPLE_SAFETY[categoryOf.get(relationId(doc.category)) ?? ''] ?? SAFETY_SEAT) : undefined
    const checked = doc.sampleData && !example
    if (!proposed && !safetyInfo && !checked) continue
    const { width, depth, height, seatHeight, sleepWidth, sleepLength } = proposed ?? {}
    if (proposed) measured += 1
    await payload.update({
      collection: 'products',
      id: doc.id,
      data: {
        ...(proposed ? { dimensions: { ...doc.dimensions, width, depth, height, ...(seatHeight ? { seatHeight } : {}), ...(sleepWidth && sleepLength ? { sleepWidth, sleepLength } : {}), estimated: true } } : {}),
        ...(safetyInfo ? { safetyInfo } : {}),
        ...(checked ? { sampleData: false } : {}),
      },
      draft: doc._status !== 'published',
      context: { ...context },
    })
  }
  if (measured > 0) done.push(`wymiary orientacyjne: ${measured}`)

  for (const { id } of fabrics.docs) await payload.update({ collection: 'fabrics', id, data: { sampleData: false }, context: { ...context } })
  for (const { id } of shipping.docs) await payload.update({ collection: 'shipping-methods', id, data: { sampleData: false }, context: { ...context } })
  // Regulamin, politykę prywatności i zasady zwrotów właściciel czyta i akceptuje sam, na stronie „Uruchomienie”.
  for (const { id } of pages.docs) await payload.update({ collection: 'pages', id, data: { needsReview: false }, context: { ...context } })
  // Na startowych zdjęciach pomieszczeń stoją meble przykładowe. Bez nich kafelki same pokazują meble z bieżącej oferty.
  const starter = new Set(roomPhotos.docs.map(({ id }) => id))
  const items = (homepage.rooms?.items ?? []).filter((item) => !starter.has(relationId(item.image) ?? 0))
  await payload.updateGlobal({ slug: 'homepage', data: { needsReview: false, rooms: { ...homepage.rooms, items } }, context: { ...context } })

  await payload.updateGlobal({
    slug: 'settings',
    data: {
      // Meble robi właściciel, a materace sprzedaje pod marką sklepu, więc to on jest w ofercie producentem (GPSR, art. 3 pkt 8).
      ...(settings.manufacturer?.name ? {} : { manufacturer: { ...settings.manufacturer, sameAsSeller: true } }),
      seedVersion: SEED_VERSION,
    },
    context: { ...context },
  })
  return done
}

/**
 * Zakłada pierwsze konto administratora z danych podanych w ustawieniach hostingu
 * (ADMIN_EMAIL i ADMIN_PASSWORD). Robi to tylko wtedy, gdy w panelu nie ma jeszcze żadnego konta —
 * dzięki temu nikt obcy nie zdąży zająć panelu przed właścicielem, a istniejące konta są nietykalne.
 */
export async function ensureAdmin(payload: Payload): Promise<'created' | 'exists' | 'not-configured'> {
  const email = process.env.ADMIN_EMAIL?.trim()
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password) return 'not-configured'

  const users = await payload.count({ collection: 'users' })
  if (users.totalDocs > 0) return 'exists'

  await payload.create({ collection: 'users', data: { email, password, name: 'Administrator' }, context: { ...context } })
  return 'created'
}
