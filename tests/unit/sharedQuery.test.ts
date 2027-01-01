import { describe, expect, it } from 'vitest'

import { pack, unpack } from '@/lib/sharedQuery'

describe('zapamiętane listy', () => {
  it('oddają dokładnie te same dane, z polskimi znakami', () => {
    const products = [{ id: 1, title: 'Łóżko Żółć', price: 419900, salePrice: null, tags: ['ćma', '„ok.”'] }]
    expect(unpack(pack(products))).toEqual(products)
  })

  it('cały katalog z powtarzającymi się tkaninami mieści się w limicie 2 MB', () => {
    const fabrics = Array.from({ length: 12 }, (_, id) => ({ id, name: `Tkanina ${id}`, description: 'Miękki welur odporny na ścieranie. '.repeat(20) }))
    const products = Array.from({ length: 500 }, (_, id) => ({ id, title: `Mebel ${id}`, fabrics }))
    expect(JSON.stringify(products).length).toBeGreaterThan(2 * 1024 * 1024)
    expect(pack(products).length).toBeLessThan(2 * 1024 * 1024)
  })
})
