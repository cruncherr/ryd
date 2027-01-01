'use client'

import { Drawer } from '@base-ui/react/drawer'
import { Menu, X } from 'lucide-react'
import { useState } from 'react'

import { Photo } from '@/components/ui/Photo'
import { formatPhone } from '@/lib/validation'
import { isShopItem, type MenuCategory, type MenuRoom } from './MainNav'
import { NavLink } from './NavLink'

type Props = {
  items: Array<{ label: string; url: string }>
  categories: MenuCategory[]
  rooms: MenuRoom[]
  phone?: string | null
  email?: string | null
}

/** Menu na telefonie: arkusz wysuwany od dołu, zamykany także przeciągnięciem w dół. */
export function MobileMenu({ items, categories, rooms, phone, email }: Props) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const hasCategories = categories.length > 1
  const roomLinks = new Set(rooms.map((room) => room.href))
  // Kategorie i pomieszczenia mają w tym menu własne miejsca — nie powtarzamy ich w liście pod spodem.
  const links = items.filter((item) => !(hasCategories && isShopItem(item.url)) && !roomLinks.has(item.url))

  return (
    <Drawer.Root onOpenChange={setOpen} open={open}>
      <Drawer.Trigger aria-label="Otwórz menu" className="icon-btn lg:hidden">
        <Menu aria-hidden="true" size={22} strokeWidth={1.5} />
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className="drawer-backdrop" />
        <Drawer.Viewport className="drawer-viewport items-end justify-center">
          <Drawer.Popup className="drawer-sheet">
            <div aria-hidden="true" className="drawer-handle" />
            <Drawer.Content className="px-6 pt-2 pb-8">
              <div className="flex items-center justify-between">
                <Drawer.Title className="eyebrow">Menu</Drawer.Title>
                <Drawer.Close aria-label="Zamknij menu" className="icon-btn -mr-2">
                  <X aria-hidden="true" size={22} strokeWidth={1.5} />
                </Drawer.Close>
              </div>
              <nav aria-label="Główna" className="mt-4">
                {hasCategories && (
                  <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {categories.map((category) => (
                      <li key={category.href}>
                        <NavLink className="flex items-center gap-2 rounded-xl bg-stage/70 p-1.5 pr-2 active:bg-stage" href={category.href} onNavigate={close}>
                          <span className="relative aspect-square w-11 shrink-0 overflow-hidden rounded-lg bg-stage">
                            {category.imageUrl && <Photo alt="" className="packshot" fill sizes="48px" src={category.imageUrl} />}
                          </span>
                          <span className="min-w-0 text-[0.8125rem] leading-tight font-medium hyphens-auto">{category.title}</span>
                        </NavLink>
                      </li>
                    ))}
                    <li>
                      <NavLink className="flex h-full min-h-14 items-center rounded-xl border border-line-strong px-4 text-[0.8125rem] font-medium" href="/sklep" onNavigate={close}>
                        Wszystkie produkty
                      </NavLink>
                    </li>
                  </ul>
                )}
                {rooms.length > 0 && (
                  <>
                    <p className="eyebrow mt-7">Pomieszczenia</p>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {rooms.map((room) => (
                        <li key={room.href}>
                          <NavLink className="btn h-10 border border-line-strong px-4 text-sm" href={room.href} onNavigate={close}>
                            {room.label}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <ul className="mt-5">
                  {links.map((item) => (
                    <li className="border-b border-line" key={`${item.label}-${item.url}`}>
                      <NavLink className="display-4 block py-3.5" href={item.url} onNavigate={close}>
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </nav>
              {(phone || email) && (
                <div className="mt-8 grid gap-2 text-[0.9375rem]">
                  <p className="eyebrow">Kontakt</p>
                  {phone && (
                    <a className="font-medium" href={`tel:${phone.replace(/[^+\d]/g, '')}`}>
                      {formatPhone(phone) || phone}
                    </a>
                  )}
                  {email && (
                    <a className="font-medium" href={`mailto:${email}`}>
                      {email}
                    </a>
                  )}
                </div>
              )}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
