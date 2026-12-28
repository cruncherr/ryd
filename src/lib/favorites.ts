'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Ulubione żyją w przeglądarce klienta — bez konta i bez wysyłania czegokolwiek do sklepu. */
type FavoritesState = {
  ids: number[]
  hydrated: boolean
  toggle: (id: number) => void
}

const LIMIT = 100

export const useFavorites = create<FavoritesState>()(
  persist(
    (set) => ({
      ids: [],
      hydrated: false,
      toggle: (id) =>
        set((state) => ({ ids: state.ids.includes(id) ? state.ids.filter((item) => item !== id) : [id, ...state.ids].slice(0, LIMIT) })),
    }),
    {
      name: 'veluro-ulubione',
      version: 1,
      partialize: (state) => ({ ids: state.ids }),
      // Jak przy koszyku: serwer i przeglądarka zaczynają od pustej listy, a zapis wczytujemy zaraz potem.
      skipHydration: true,
      onRehydrateStorage: () => () => {
        useFavorites.setState({ hydrated: true })
      },
    },
  ),
)
