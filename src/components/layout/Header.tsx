import Link from 'next/link'

import { BRAND_NAME, Logo } from '@/components/brand/Logo'
import { FavoritesLink } from '@/components/favorites/FavoritesLink'
import { SearchDialog } from '@/components/search/SearchDialog'
import type { Setting } from '@/payload-types'

import { CartButton } from './CartButton'
import { HeaderShell } from './HeaderShell'
import { MainNav, type MenuCategory, type MenuRoom } from './MainNav'
import { MobileMenu } from './MobileMenu'

type Props = { settings: Setting; categories: MenuCategory[]; rooms: MenuRoom[]; hasPromotions: boolean }

export function Header({ settings, categories, rooms, hasPromotions }: Props) {
  const storeName = settings.storeName || BRAND_NAME
  const items = (settings.headerNav ?? []).map((item) => ({ label: item.label, url: item.url }))

  return (
    <HeaderShell>
      <div className="shell grid h-16 grid-cols-[1fr_auto] items-center gap-6 md:h-[4.5rem] lg:grid-cols-[1fr_auto_1fr]">
        <Link
          aria-label={`${storeName} — strona główna`}
          className="-my-3 justify-self-start py-3 text-[1.3125rem] leading-none font-semibold tracking-[0.2em] uppercase"
          href="/"
        >
          <Logo className="block h-[0.9rem] w-auto text-brand md:h-4" name={storeName} />
        </Link>

        <MainNav categories={categories} hasPromotions={hasPromotions} items={items} rooms={rooms} />

        <div className="-mr-2 flex items-center justify-self-end">
          <SearchDialog rooms={rooms} />
          <FavoritesLink />
          <CartButton />
          <MobileMenu categories={categories} email={settings.contact?.email} items={items} phone={settings.contact?.phone} rooms={rooms} />
        </div>
      </div>
    </HeaderShell>
  )
}
