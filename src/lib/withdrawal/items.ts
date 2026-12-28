import { WHOLE_ORDER } from '@/lib/validation'

type Item = { title: string; variantName?: string | null; quantity: number; customMade?: boolean | null }

/** Czy od umowy na tę pozycję można odstąpić bez podania przyczyny (mebel szyty na zamówienie — nie). */
export const isReturnable = (item: Pick<Item, 'customMade'>): boolean => !item.customMade

/** Jedna pozycja zamówienia słowami — tak samo na formularzu, w potwierdzeniu i w panelu. */
export function itemLabel(item: Item): string {
  return `${[item.title, item.variantName].filter(Boolean).join(' — ')} (${item.quantity} szt.)`
}

/** Wybrane pozycje zamówienia; gdy klient wskazał wszystkie, dopisujemy, że chodzi o całe zamówienie. */
export function describeItems(items: Item[], indexes: number[]): string {
  const chosen = items.filter((_, index) => indexes.includes(index))
  if (chosen.length === 0) return ''
  const lines = chosen.map((item) => `• ${itemLabel(item)}`).join('\n')
  return chosen.length === items.length ? `${WHOLE_ORDER}:\n${lines}` : lines
}
