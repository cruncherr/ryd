'use client'

import { NavigationMenu } from '@base-ui/react/navigation-menu'
import { ArrowRight, ChevronDown } from 'lucide-react'
import Link from 'next/link'

import { Photo } from '@/components/ui/Photo'
import { cn } from '@/lib/cn'
import { plural } from '@/lib/typography'

import { NavLink } from './NavLink'

export type MenuCategory = { title: string; href: string; count: number; imageUrl: string | null }
export type MenuRoom = { label: string; href: string }

type Props = {
  items: Array<{ label: string; url: string }>
  categories: MenuCategory[]
  rooms: MenuRoom[]
  hasPromotions: boolean
}

/** Pozycja menu prowadząca do całego sklepu rozwija się w panel z kategoriami i pomieszczeniami. */
export const isShopItem = (url: string): boolean => url === '/sklep'

function PanelLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <NavigationMenu.Link className={className} closeOnClick render={<Link href={href} />}>
      {children}
    </NavigationMenu.Link>
  )
}

export function MainNav({ items, categories, rooms, hasPromotions }: Props) {
  return (
    <NavigationMenu.Root aria-label="Główna" className="hidden lg:block" delay={80}>
      <NavigationMenu.List className="flex items-center gap-7 xl:gap-9">
        {items.map((item) => (
          <NavigationMenu.Item key={`${item.label}-${item.url}`}>
            {isShopItem(item.url) && categories.length > 1 ? (
              <>
                <NavigationMenu.Trigger className="group flex cursor-pointer items-center gap-1 py-2 text-[0.9375rem] font-medium">
                  {item.label}
                  <NavigationMenu.Icon className="transition-transform duration-200 ease-out group-data-popup-open:rotate-180">
                    <ChevronDown aria-hidden="true" size={15} strokeWidth={1.75} />
                  </NavigationMenu.Icon>
                </NavigationMenu.Trigger>
                <NavigationMenu.Content className="grid w-[min(66rem,calc(100vw-3rem))] grid-cols-[1fr_15rem] gap-8 p-6">
                  <div>
                    <p className="eyebrow px-2">Kategorie</p>
                    <ul className="mt-3 grid grid-cols-4 gap-1">
                      {categories.map((category) => (
                        <li key={category.href}>
                          <PanelLink className="block rounded-xl p-2 outline-none transition-colors duration-150 hover:bg-stage/60 focus-visible:bg-stage" href={category.href}>
                            <span className="relative block aspect-[3/2] overflow-hidden rounded-lg bg-stage">
                              {category.imageUrl && <Photo alt="" className="packshot p-1.5" fill sizes="180px" src={category.imageUrl} />}
                            </span>
                            <span className="mt-2 block text-[0.9375rem] leading-snug font-medium">{category.title}</span>
                            <span className="tabular text-[0.8125rem] text-ink-soft">
                              {category.count} {plural(category.count, 'produkt', 'produkty', 'produktów')}
                            </span>
                          </PanelLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex flex-col border-l border-line pl-8">
                    {rooms.length > 0 && (
                      <>
                        <p className="eyebrow">Pomieszczenia</p>
                        <ul className="mt-2">
                          {rooms.map((room) => (
                            <li key={room.href}>
                              <PanelLink className="display-4 block py-2" href={room.href}>
                                <span className="link-line">{room.label}</span>
                              </PanelLink>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    <div className="mt-auto grid gap-3 border-t border-line pt-5 text-[0.9375rem] font-medium">
                      {hasPromotions && (
                        <PanelLink className="w-fit text-accent" href="/sklep?filtr=promocje">
                          <span className="link-line">Promocje</span>
                        </PanelLink>
                      )}
                      <PanelLink className="group inline-flex w-fit items-center gap-2" href="/sklep">
                        <span className="link-line">Wszystkie produkty</span>
                        <ArrowRight aria-hidden="true" className="transition-transform duration-200 ease-out group-hover:translate-x-1" size={16} strokeWidth={1.75} />
                      </PanelLink>
                    </div>
                  </div>
                </NavigationMenu.Content>
              </>
            ) : (
              <NavLink className={cn('link-line text-[0.9375rem] font-medium whitespace-nowrap')} href={item.url}>
                {item.label}
              </NavLink>
            )}
          </NavigationMenu.Item>
        ))}
      </NavigationMenu.List>

      <NavigationMenu.Portal>
        <NavigationMenu.Positioner
          className="z-50 before:absolute before:-top-4 before:right-0 before:left-0 before:h-4 before:content-['']"
          collisionAvoidance={{ side: 'none' }}
          collisionPadding={24}
          sideOffset={14}
        >
          <NavigationMenu.Popup className="menu-popup">
            <NavigationMenu.Viewport />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  )
}
