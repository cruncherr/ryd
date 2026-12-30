import { describe, expect, it } from 'vitest'

import { findTopic, TOPICS, topicLinks, topicPath, topicProducts } from '@/lib/topics'
import type { Product } from '@/payload-types'

const mattress = (id: number, kind: string, widths: number[], filling = 'pianka'): Product =>
  ({
    id,
    specs: [{ label: 'Rodzaj', value: kind }],
    fillings: [{ part: 'Środek', material: filling }],
    sizes: widths.map((width) => ({ width, length: 200, priceDelta: 0, available: true })),
  }) as Product

const list = [mattress(1, 'kieszeniowy', [90, 160]), mattress(2, 'kieszeniowy', [160], 'mata kokosowa'), mattress(3, 'piankowy', [80, 90])]

describe('strony pod wyszukiwania', () => {
  it('pokazuje tylko strony, które zawężają ofertę i mają co najmniej dwa produkty', () => {
    expect(topicLinks('materace', list).map((link) => link.href)).toEqual(['/sklep/materace/90x200', '/sklep/materace/160x200', '/sklep/materace/kieszeniowe'])
    // Wszystkie produkty kategorii to ta sama lista pod innym adresem.
    expect(topicLinks('materace', list.slice(0, 2)).map((link) => link.href)).toEqual([])
  })

  it('rozpoznaje rodzaj materaca i jego wypełnienie', () => {
    const ids = (slug: string) => topicProducts(findTopic('materace', slug)!, [...list, mattress(4, 'piankowy', [90], 'mata kokosowa')])?.map((item) => item.id)
    expect(ids('kieszeniowe')).toEqual([1, 2])
    expect(ids('z-kokosem')).toEqual([2, 4])
  })

  it('każdy adres jest jeden, a tytuł mieści się w wynikach Google', () => {
    expect(new Set(TOPICS.map(topicPath)).size).toBe(TOPICS.length)
    for (const topic of TOPICS) {
      expect(topic.title.length).toBeLessThanOrEqual(55)
      expect(topic.description.length).toBeGreaterThan(50)
      expect(topic.description.length).toBeLessThanOrEqual(165)
    }
    expect(findTopic('materace', 'nieznany')).toBeNull()
  })
})
